"""
Anomaly Detection Models
- Isolation Forest: point-in-time anomaly detection
- LSTM Autoencoder: temporal pattern anomaly detection
"""
import logging
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger("ai-engine.detector")


class AnomalyDetector:
    def __init__(self):
        self.isolation_forest = None
        self.lstm_autoencoder = None
        self.scaler = StandardScaler()
        self.lstm_threshold = None
        self.is_trained = False

    def train(self, training_data: np.ndarray):
        """Train both models on normal operation data."""
        logger.info("Training on %d samples with %d features", training_data.shape[0], training_data.shape[1])

        # Scale data
        scaled_data = self.scaler.fit_transform(training_data)

        # Train Isolation Forest
        self._train_isolation_forest(scaled_data)

        # Train LSTM Autoencoder
        self._train_lstm_autoencoder(scaled_data)

        self.is_trained = True
        logger.info("Both models trained successfully")

    def _train_isolation_forest(self, scaled_data: np.ndarray):
        """Train Isolation Forest for point anomaly detection."""
        self.isolation_forest = IsolationForest(
            n_estimators=100,
            contamination=0.05,  # Expect ~5% anomalies
            random_state=42,
            max_features=1.0,
        )
        self.isolation_forest.fit(scaled_data)
        logger.info("Isolation Forest trained: n_estimators=100, contamination=0.05")

    def _train_lstm_autoencoder(self, scaled_data: np.ndarray):
        """Train LSTM Autoencoder for temporal anomaly detection."""
        try:
            import tensorflow as tf
            from tensorflow import keras

            # Create sequences of 12 time steps
            sequences = []
            for i in range(len(scaled_data) - 12):
                sequences.append(scaled_data[i:i + 12])

            if len(sequences) < 10:
                logger.warning("Not enough sequences for LSTM training (%d). Skipping.", len(sequences))
                return

            X_train = np.array(sequences)
            n_features = X_train.shape[2]

            # Build LSTM Autoencoder
            model = keras.Sequential([
                keras.layers.LSTM(32, input_shape=(12, n_features), return_sequences=True),
                keras.layers.LSTM(16, return_sequences=False),
                keras.layers.RepeatVector(12),
                keras.layers.LSTM(16, return_sequences=True),
                keras.layers.LSTM(32, return_sequences=True),
                keras.layers.TimeDistributed(keras.layers.Dense(n_features)),
            ])

            model.compile(optimizer="adam", loss="mse")

            # Suppress TF logging during training
            tf.get_logger().setLevel("ERROR")

            model.fit(X_train, X_train, epochs=30, batch_size=16, verbose=0, validation_split=0.1)

            # Calculate threshold from training reconstruction errors
            reconstructions = model.predict(X_train, verbose=0)
            errors = np.mean(np.abs(X_train - reconstructions), axis=(1, 2))
            self.lstm_threshold = np.mean(errors) + 2 * np.std(errors)

            self.lstm_autoencoder = model
            logger.info("LSTM Autoencoder trained: threshold=%.4f", self.lstm_threshold)

        except ImportError:
            logger.warning("TensorFlow not available. LSTM Autoencoder disabled. Using Isolation Forest only.")
        except Exception as e:
            logger.warning("LSTM training failed: %s. Using Isolation Forest only.", e)

    def detect_point_anomaly(self, features: np.ndarray) -> tuple:
        """Run Isolation Forest on a single data point.
        Returns (anomaly_score, is_anomaly)"""
        if self.isolation_forest is None:
            return 0.0, False

        scaled = self.scaler.transform(features.reshape(1, -1))
        score = self.isolation_forest.score_samples(scaled)[0]
        prediction = self.isolation_forest.predict(scaled)[0]

        # prediction: 1 = normal, -1 = anomaly
        is_anomaly = prediction == -1
        return score, is_anomaly

    def detect_temporal_anomaly(self, window: np.ndarray) -> tuple:
        """Run LSTM Autoencoder on a time window.
        Args: window shape (12, n_features)
        Returns (reconstruction_error, is_anomaly)"""
        if self.lstm_autoencoder is None or self.lstm_threshold is None:
            return 0.0, False

        scaled_window = self.scaler.transform(window)
        input_seq = scaled_window.reshape(1, 12, -1)
        reconstruction = self.lstm_autoencoder.predict(input_seq, verbose=0)
        error = np.mean(np.abs(input_seq - reconstruction))

        is_anomaly = error > self.lstm_threshold
        return error, is_anomaly
