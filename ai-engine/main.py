"""
AI Anomaly Detection Engine
Consumes telemetry from Kafka, runs Isolation Forest + LSTM Autoencoder,
publishes anomaly events back to Kafka.
"""
import json
import logging
import threading
import time
from datetime import datetime

import numpy as np
from fastapi import FastAPI
from kafka import KafkaConsumer, KafkaProducer

from detector import AnomalyDetector
from models import HealthMetrics, AnomalyEvent

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(name)s] %(levelname)s: %(message)s')
logger = logging.getLogger("ai-engine")

app = FastAPI(title="AI Anomaly Detection Engine", version="1.0.0")

# Configuration
KAFKA_BOOTSTRAP = "localhost:9092"
INPUT_TOPIC = "service-health-metrics"
OUTPUT_TOPIC = "anomaly-events"
TRAINING_WINDOW = 60  # Collect 60 data points before training (~5 mins at 5s intervals)

# Global state
detector = AnomalyDetector()
data_buffer = {}  # service_id -> list of feature vectors
is_trained = False
metrics_received = 0
anomalies_detected = 0


def create_consumer():
    """Create Kafka consumer with retry logic."""
    while True:
        try:
            consumer = KafkaConsumer(
                INPUT_TOPIC,
                bootstrap_servers=KAFKA_BOOTSTRAP,
                value_deserializer=lambda m: json.loads(m.decode("utf-8")),
                group_id="ai-engine-group",
                auto_offset_reset="latest",
                enable_auto_commit=True,
            )
            logger.info("Connected to Kafka consumer on topic: %s", INPUT_TOPIC)
            return consumer
        except Exception as e:
            logger.warning("Kafka not ready, retrying in 5s: %s", e)
            time.sleep(5)


def create_producer():
    """Create Kafka producer with retry logic."""
    while True:
        try:
            producer = KafkaProducer(
                bootstrap_servers=KAFKA_BOOTSTRAP,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            )
            logger.info("Connected to Kafka producer")
            return producer
        except Exception as e:
            logger.warning("Kafka producer not ready, retrying in 5s: %s", e)
            time.sleep(5)


def extract_features(metrics_data: dict) -> np.ndarray:
    """Extract feature vector from raw telemetry JSON."""
    m = metrics_data.get("metrics", {})
    return np.array([
        m.get("latencyP99Ms", 0),
        m.get("latencyP95Ms", 0),
        m.get("latencyP50Ms", 0),
        m.get("errorRatePct", 0),
        m.get("throughputRps", 0),
        m.get("cpuUsagePct", 0),
        m.get("memoryUsagePct", 0),
        m.get("activeThreads", 0),
    ])


def run_detection_loop():
    """Main detection loop - runs in background thread."""
    global is_trained, metrics_received, anomalies_detected

    consumer = create_consumer()
    producer = create_producer()

    logger.info("Starting detection loop...")
    logger.info("Collecting %d data points for training before detection begins", TRAINING_WINDOW)

    for message in consumer:
        try:
            data = message.value
            service_id = data.get("serviceId", "unknown")
            features = extract_features(data)
            metrics_received += 1

            # Buffer data for training
            if service_id not in data_buffer:
                data_buffer[service_id] = []
            data_buffer[service_id].append(features)

            # Keep buffer at max 200 points per service
            if len(data_buffer[service_id]) > 200:
                data_buffer[service_id] = data_buffer[service_id][-200:]

            # Train models once we have enough data
            total_points = sum(len(v) for v in data_buffer.values())
            if not is_trained and total_points >= TRAINING_WINDOW:
                logger.info("Training models with %d data points...", total_points)
                all_data = np.vstack([np.array(v) for v in data_buffer.values()])
                detector.train(all_data)
                is_trained = True
                logger.info("Models trained successfully! Detection is now ACTIVE.")

            # Run detection if trained
            if is_trained:
                # Isolation Forest - point anomaly
                if_score, if_anomaly = detector.detect_point_anomaly(features)

                # LSTM Autoencoder - temporal anomaly (needs 12 time steps)
                lstm_anomaly = False
                lstm_error = 0.0
                service_buffer = data_buffer.get(service_id, [])
                if len(service_buffer) >= 12:
                    window = np.array(service_buffer[-12:])
                    lstm_error, lstm_anomaly = detector.detect_temporal_anomaly(window)

                # Determine severity
                if if_anomaly or lstm_anomaly:
                    anomalies_detected += 1

                    # Check against SLA thresholds
                    severity = assess_severity(data)
                    model_triggered = []
                    if if_anomaly:
                        model_triggered.append("IsolationForest")
                    if lstm_anomaly:
                        model_triggered.append("LSTM-Autoencoder")

                    anomaly_event = {
                        "serviceId": service_id,
                        "timestamp": datetime.utcnow().isoformat() + "Z",
                        "severity": severity,
                        "modelsTriggered": model_triggered,
                        "isolationForestScore": round(float(if_score), 4),
                        "lstmReconstructionError": round(float(lstm_error), 4),
                        "metrics": data.get("metrics", {}),
                        "contributingFeatures": get_contributing_features(features, detector),
                        "modelVersion": "1.0.0",
                    }

                    producer.send(OUTPUT_TOPIC, value=anomaly_event)
                    logger.warning(
                        "ANOMALY DETECTED [%s] service=%s severity=%s models=%s if_score=%.4f lstm_err=%.4f",
                        severity, service_id, severity, model_triggered, if_score, lstm_error
                    )

        except Exception as e:
            logger.error("Error processing message: %s", e)


# SLA thresholds from Chapter 3
SLA_THRESHOLDS = {
    "order-service": {"latencyP99Ms": 200, "errorRatePct": 0.5, "availability": 99.5},
    "payment-service": {"latencyP99Ms": 200, "errorRatePct": 0.5, "availability": 99.5},
    "inventory-service": {"latencyP99Ms": 150, "errorRatePct": 0.1, "availability": 99.9},
    "shipping-service": {"latencyP99Ms": 300, "errorRatePct": 1.0, "availability": 99.0},
    "notification-service": {"latencyP99Ms": 1000, "errorRatePct": 5.0, "availability": 95.0},
}


def assess_severity(data: dict) -> str:
    """Assess whether anomaly is WARNING (trending) or CRITICAL (SLA breached)."""
    service_id = data.get("serviceId", "unknown")
    metrics = data.get("metrics", {})
    thresholds = SLA_THRESHOLDS.get(service_id, SLA_THRESHOLDS["order-service"])

    latency = metrics.get("latencyP99Ms", 0)
    error_rate = metrics.get("errorRatePct", 0)

    # CRITICAL if SLA threshold actually exceeded
    if latency > thresholds["latencyP99Ms"] or error_rate > thresholds["errorRatePct"]:
        return "CRITICAL"

    # WARNING if trending toward threshold (>80% of limit)
    if latency > thresholds["latencyP99Ms"] * 0.8 or error_rate > thresholds["errorRatePct"] * 0.8:
        return "WARNING"

    return "WARNING"


def get_contributing_features(features: np.ndarray, det: AnomalyDetector) -> list:
    """Identify which features contributed most to the anomaly."""
    feature_names = [
        "latencyP99Ms", "latencyP95Ms", "latencyP50Ms", "errorRatePct",
        "throughputRps", "cpuUsagePct", "memoryUsagePct", "activeThreads"
    ]
    if det.scaler is not None:
        scaled = det.scaler.transform(features.reshape(1, -1))[0]
        abs_scaled = np.abs(scaled)
        top_indices = np.argsort(abs_scaled)[-3:][::-1]
        return [feature_names[i] for i in top_indices]
    return feature_names[:3]


# Start detection loop in background thread
@app.on_event("startup")
async def startup():
    thread = threading.Thread(target=run_detection_loop, daemon=True)
    thread.start()
    logger.info("AI Engine started. Detection loop running in background.")


# API endpoints for monitoring
@app.get("/health")
def health():
    return {"status": "running", "trained": is_trained, "metrics_received": metrics_received, "anomalies_detected": anomalies_detected}


@app.get("/status")
def status():
    return {
        "trained": is_trained,
        "metrics_received": metrics_received,
        "anomalies_detected": anomalies_detected,
        "services_monitored": list(data_buffer.keys()),
        "buffer_sizes": {k: len(v) for k, v in data_buffer.items()},
        "sla_thresholds": SLA_THRESHOLDS,
    }
