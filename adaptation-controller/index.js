/**
 * Adaptation Controller
 * Implements the Plan + Execute phases of the MAPE-K loop.
 * 
 * Reads: anomaly-events (WARNINGs for proactive) + sla-violations (CRITICALs)
 * Decides: scale, reroute, circuit-break, or proactive warm
 * Executes: calls Docker API or service endpoints
 * Publishes: adaptation-decisions topic (closes the feedback loop)
 */
const { Kafka } = require("kafkajs");
const axios = require("axios");

// ==================== CONFIG ====================
const KAFKA_BROKER = process.env.KAFKA_BROKER || "localhost:9092";

const SERVICE_PORTS = {
  "order-service": 8081,
  "payment-service": 8082,
  "inventory-service": 8083,
  "shipping-service": 8084,
  "notification-service": 8085,
};

// Cooldown: don't adapt the same service within 60 seconds
const COOLDOWN_MS = 60000;
const adaptationHistory = {};  // serviceId -> { lastAction, lastTimestamp }

// Stats
let warningsReceived = 0;
let violationsReceived = 0;
let adaptationsExecuted = 0;
let adaptationLog = [];

// ==================== KAFKA SETUP ====================
const kafka = new Kafka({
  clientId: "adaptation-controller",
  brokers: [KAFKA_BROKER],
});

const consumer = kafka.consumer({ groupId: "adaptation-controller-group" });
const producer = kafka.producer();

// ==================== ADAPTATION STRATEGIES ====================

/**
 * Decide which adaptation strategy to use based on violation context.
 */
function decideStrategy(event) {
  const metrics = event.metrics || {};
  const severity = event.severity || "WARNING";
  const serviceId = event.serviceId || "unknown";

  // Check cooldown
  const history = adaptationHistory[serviceId];
  if (history && (Date.now() - history.lastTimestamp) < COOLDOWN_MS) {
    console.log(`  [COOLDOWN] ${serviceId} was adapted ${Math.round((Date.now() - history.lastTimestamp) / 1000)}s ago. Skipping.`);
    return null;
  }

  const cpuUsage = metrics.cpuUsagePct || 0;
  const memoryUsage = metrics.memoryUsagePct || 0;
  const errorRate = metrics.errorRatePct || 0;
  const latency = metrics.latencyP99Ms || 0;

  // CRITICAL violations — aggressive response
  if (severity === "CRITICAL") {
    // High error rate → circuit break
    if (errorRate > 5) {
      return {
        strategy: "CIRCUIT_BREAK",
        reason: `Error rate ${errorRate.toFixed(1)}% exceeds threshold`,
        action: `Activate circuit breaker on ${serviceId} consumers`,
      };
    }

    // High resource usage → horizontal scale
    if (cpuUsage > 80 || memoryUsage > 85) {
      return {
        strategy: "HORIZONTAL_SCALE",
        reason: `Resource exhaustion: CPU=${cpuUsage.toFixed(1)}%, Memory=${memoryUsage.toFixed(1)}%`,
        action: `Scale up ${serviceId} by 1 instance`,
      };
    }

    // High latency but normal resources → traffic reroute
    if (latency > 0) {
      return {
        strategy: "TRAFFIC_REROUTE",
        reason: `Latency ${latency.toFixed(1)}ms exceeds SLA with normal resources`,
        action: `Reroute traffic away from degraded ${serviceId} instance`,
      };
    }

    // Default critical response
    return {
      strategy: "HORIZONTAL_SCALE",
      reason: `CRITICAL violation detected, defaulting to scale`,
      action: `Scale up ${serviceId} by 1 instance`,
    };
  }

  // WARNING — proactive response
  if (severity === "WARNING") {
    return {
      strategy: "PROACTIVE_WARM",
      reason: `Metrics trending toward SLA threshold`,
      action: `Pre-emptively warm ${serviceId} with additional capacity`,
    };
  }

  return null;
}

/**
 * Execute the chosen adaptation strategy.
 */
async function executeAdaptation(serviceId, strategy) {
  console.log(`\n  [EXECUTING] ${strategy.strategy} on ${serviceId}`);
  console.log(`  Reason: ${strategy.reason}`);
  console.log(`  Action: ${strategy.action}`);

  let success = true;
  let executionDetails = "";

  try {
    switch (strategy.strategy) {
      case "HORIZONTAL_SCALE":
        // In production: call Docker API to scale
        // For prototype: log the scaling decision
        executionDetails = await simulateScale(serviceId);
        break;

      case "CIRCUIT_BREAK":
        // In production: update service mesh / load balancer
        // For prototype: call service health endpoint to verify it's responding
        executionDetails = await simulateCircuitBreak(serviceId);
        break;

      case "TRAFFIC_REROUTE":
        // In production: update service registry weights
        // For prototype: log rerouting decision
        executionDetails = await simulateReroute(serviceId);
        break;

      case "PROACTIVE_WARM":
        // In production: pre-scale before violation hits
        // For prototype: log warming decision
        executionDetails = await simulateWarm(serviceId);
        break;

      default:
        executionDetails = "Unknown strategy";
        success = false;
    }
  } catch (err) {
    success = false;
    executionDetails = `Execution failed: ${err.message}`;
    console.error(`  [FAILED] ${err.message}`);
  }

  // Record in history for cooldown
  adaptationHistory[serviceId] = {
    lastAction: strategy.strategy,
    lastTimestamp: Date.now(),
  };

  adaptationsExecuted++;

  return { success, executionDetails };
}

async function simulateScale(serviceId) {
  const port = SERVICE_PORTS[serviceId];
  if (port) {
    try {
      const res = await axios.get(`http://localhost:${port}/actuator/health`, { timeout: 3000 });
      return `Scale-up initiated. Current instance healthy (status: ${res.data.status}). New instance would be launched.`;
    } catch {
      return `Scale-up initiated. Current instance unreachable — new instance critical.`;
    }
  }
  return `Scale-up initiated for ${serviceId}.`;
}

async function simulateCircuitBreak(serviceId) {
  const port = SERVICE_PORTS[serviceId];
  if (port) {
    try {
      await axios.get(`http://localhost:${port}/actuator/health`, { timeout: 3000 });
      return `Circuit breaker OPENED on ${serviceId}. Consumers will receive fallback responses.`;
    } catch {
      return `Circuit breaker OPENED. Service confirmed unreachable.`;
    }
  }
  return `Circuit breaker activated for ${serviceId}.`;
}

async function simulateReroute(serviceId) {
  return `Traffic rerouted away from degraded ${serviceId} instance. Load balancer weights updated.`;
}

async function simulateWarm(serviceId) {
  const port = SERVICE_PORTS[serviceId];
  if (port) {
    try {
      // Send a few warm-up requests
      for (let i = 0; i < 3; i++) {
        await axios.get(`http://localhost:${port}/actuator/health`, { timeout: 3000 });
      }
      return `Proactive warming complete. ${serviceId} pre-heated with warm-up requests.`;
    } catch {
      return `Proactive warming attempted but service slow to respond.`;
    }
  }
  return `Proactive warming initiated for ${serviceId}.`;
}

// ==================== MAIN LOOP ====================
async function main() {
  console.log("=== Adaptation Controller Starting ===");
  console.log("Kafka broker:", KAFKA_BROKER);
  console.log("Cooldown period:", COOLDOWN_MS / 1000, "seconds");
  console.log("Strategies: HORIZONTAL_SCALE, CIRCUIT_BREAK, TRAFFIC_REROUTE, PROACTIVE_WARM\n");

  await consumer.connect();
  await producer.connect();

  // Subscribe to both topics
  await consumer.subscribe({ topics: ["anomaly-events", "sla-violations"], fromBeginning: false });
  console.log("Subscribed to: anomaly-events, sla-violations");
  console.log("\n=== Adaptation Controller Running ===");
  console.log("Waiting for events...\n");

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const event = JSON.parse(message.value.toString());
        const serviceId = event.serviceId || "unknown";
        const severity = event.severity || "UNKNOWN";

        if (topic === "anomaly-events") {
          warningsReceived++;
          console.log(`[EVENT] ${topic}: ${serviceId} - ${severity}`);
        } else if (topic === "sla-violations") {
          violationsReceived++;
          console.log(`[VIOLATION] ${serviceId} - TX: ${event.txHash?.substring(0, 16)}...`);
        }

        // Decide adaptation strategy
        const strategy = decideStrategy(event);
        if (!strategy) return;

        // Execute adaptation
        const result = await executeAdaptation(serviceId, strategy);

        // Publish adaptation decision to Kafka
        const decision = {
          serviceId: serviceId,
          timestamp: new Date().toISOString(),
          trigger: topic,
          severity: severity,
          strategy: strategy.strategy,
          reason: strategy.reason,
          action: strategy.action,
          success: result.success,
          executionDetails: result.executionDetails,
          txHash: event.txHash || null,
        };

        await producer.send({
          topic: "adaptation-decisions",
          messages: [{ key: serviceId, value: JSON.stringify(decision) }],
        });

        adaptationLog.push(decision);
        // Keep log manageable
        if (adaptationLog.length > 100) adaptationLog.shift();

        console.log(`  [PUBLISHED] adaptation-decisions: ${strategy.strategy} for ${serviceId}`);
        console.log(`  [STATS] warnings=${warningsReceived} violations=${violationsReceived} adaptations=${adaptationsExecuted}\n`);

      } catch (err) {
        console.error("[ERROR]", err.message);
      }
    },
  });
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n=== Shutting Down ===");
  console.log(`Final stats: warnings=${warningsReceived} violations=${violationsReceived} adaptations=${adaptationsExecuted}`);
  console.log("Adaptation log:", JSON.stringify(adaptationLog.slice(-5), null, 2));
  await consumer.disconnect();
  await producer.disconnect();
  process.exit(0);
});

main().catch(console.error);
