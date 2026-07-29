/**
 * Oracle Bridge
 * Reads CRITICAL anomaly events from Kafka and records them on the blockchain.
 * Publishes confirmed violations to the sla-violations Kafka topic.
 */
const { Kafka } = require("kafkajs");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

// ==================== CONFIGURATION ====================
const KAFKA_BROKER = process.env.KAFKA_BROKER || "localhost:9092";
const BLOCKCHAIN_RPC = process.env.BLOCKCHAIN_RPC || "http://127.0.0.1:8545";
const INPUT_TOPIC = "anomaly-events";
const OUTPUT_TOPIC = "sla-violations";

// ==================== LOAD CONTRACT CONFIG ====================
let deploymentConfig;
try {
  deploymentConfig = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "smart-contracts", "deployment.json"), "utf-8")
  );
  console.log("Loaded deployment config:", deploymentConfig);
} catch (e) {
  console.error("ERROR: deployment.json not found. Deploy smart contracts first!");
  console.error("Run: cd smart-contracts && npx hardhat run scripts/deploy.js --network localhost");
  process.exit(1);
}

// ABI for SLAEnforcement contract (only the functions we need)
const ENFORCEMENT_ABI = [
  "function reportViolation(string _serviceId, string _severity, uint256 _latencyMs, uint256 _errorRateBps, string _aiModelVersion, uint256 _aiConfidenceScore, string[] _modelsTriggered) external returns (uint256)",
  "function getViolationCount() external view returns (uint256)",
  "function getServiceViolationCount(string _serviceId) external view returns (uint256)",
  "event ViolationRecorded(uint256 indexed violationId, string serviceId, string severity, uint256 latencyMs, uint256 errorRateBps, uint256 timestamp)",
  "event PenaltyTriggered(string serviceId, uint256 criticalCount, string action, uint256 timestamp)"
];

// ==================== SETUP ====================
const kafka = new Kafka({
  clientId: "oracle-bridge",
  brokers: [KAFKA_BROKER],
});

const consumer = kafka.consumer({ groupId: "oracle-bridge-group" });
const producer = kafka.producer();

const provider = new ethers.JsonRpcProvider(BLOCKCHAIN_RPC);
const signer = new ethers.Wallet(
  // Hardhat default account #0 private key
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  provider
);

const enforcementContract = new ethers.Contract(
  deploymentConfig.enforcementAddress,
  ENFORCEMENT_ABI,
  signer
);

// Stats
let processedCount = 0;
let recordedCount = 0;
let errorCount = 0;

// ==================== MAIN ====================
async function main() {
  console.log("=== Oracle Bridge Starting ===");
  console.log("Kafka broker:", KAFKA_BROKER);
  console.log("Blockchain RPC:", BLOCKCHAIN_RPC);
  console.log("Enforcement contract:", deploymentConfig.enforcementAddress);

  // Connect Kafka
  await consumer.connect();
  await producer.connect();
  await consumer.subscribe({ topic: INPUT_TOPIC, fromBeginning: false });
  console.log("Connected to Kafka. Listening on topic:", INPUT_TOPIC);

  // Listen for blockchain events
  enforcementContract.on("ViolationRecorded", (violationId, serviceId, severity, latencyMs, errorRateBps, timestamp) => {
    console.log(`  [BLOCKCHAIN] Violation #${violationId} recorded: ${serviceId} (${severity})`);
  });

  enforcementContract.on("PenaltyTriggered", (serviceId, criticalCount, action, timestamp) => {
    console.log(`  [PENALTY] ${serviceId}: ${action} (${criticalCount} critical violations)`);
  });

  // Process anomaly events
  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const event = JSON.parse(message.value.toString());
        processedCount++;

        // Only record CRITICAL violations on blockchain
        if (event.severity !== "CRITICAL") {
          console.log(`  [SKIP] ${event.serviceId} - ${event.severity} (not CRITICAL)`);
          return;
        }

        console.log(`\n[ANOMALY] ${event.serviceId} - CRITICAL`);
        console.log(`  Models: ${event.modelsTriggered?.join(", ")}`);
        console.log(`  IF Score: ${event.isolationForestScore}`);
        console.log(`  LSTM Error: ${event.lstmReconstructionError}`);

        // Convert metrics for blockchain
        const latencyMs = Math.round(event.metrics?.latencyP99Ms || 0);
        const errorRateBps = Math.round((event.metrics?.errorRatePct || 0) * 100);
        const confidenceBps = Math.round(Math.abs(event.isolationForestScore || 0) * 10000);
        const modelsTriggered = event.modelsTriggered || ["IsolationForest"];

        // Submit to blockchain
        console.log("  Submitting to blockchain...");
        const tx = await enforcementContract.reportViolation(
          event.serviceId,
          event.severity,
          latencyMs,
          errorRateBps,
          event.modelVersion || "1.0.0",
          confidenceBps,
          modelsTriggered
        );

        const receipt = await tx.wait();
        recordedCount++;

        console.log(`  [OK] TX Hash: ${receipt.hash}`);
        console.log(`  [OK] Block: ${receipt.blockNumber}, Gas: ${receipt.gasUsed.toString()}`);

        // Publish confirmed violation to sla-violations topic
        const slaViolation = {
          serviceId: event.serviceId,
          severity: event.severity,
          txHash: receipt.hash,
          blockNumber: receipt.blockNumber,
          gasUsed: receipt.gasUsed.toString(),
          metrics: event.metrics,
          modelsTriggered: modelsTriggered,
          aiModelVersion: event.modelVersion || "1.0.0",
          timestamp: new Date().toISOString(),
        };

        await producer.send({
          topic: OUTPUT_TOPIC,
          messages: [{ key: event.serviceId, value: JSON.stringify(slaViolation) }],
        });

        console.log(`  [OK] Published to ${OUTPUT_TOPIC}`);

      } catch (err) {
        errorCount++;
        console.error("  [ERROR] Failed to process:", err.message);
      }
    },
  });

  console.log("\n=== Oracle Bridge Running ===");
  console.log("Waiting for CRITICAL anomaly events...\n");
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\nShutting down...");
  console.log(`Stats: processed=${processedCount}, recorded=${recordedCount}, errors=${errorCount}`);
  await consumer.disconnect();
  await producer.disconnect();
  process.exit(0);
});

main().catch(console.error);
