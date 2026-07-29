# Self-Adaptive Microservice Orchestration Using Kafka, AI, and Blockchain-Enforced Smart Contract SLAs

MSc Software Engineering Dissertation — University of Limerick, 2026

---

## Overview

This repository contains the source code for a self-adaptive microservice orchestration architecture that integrates Apache Kafka event streaming, AI-driven anomaly detection, and blockchain-enforced smart contract SLAs within a closed-loop MAPE-K (Monitor, Analyse, Plan, Execute, Knowledge) feedback loop.

The system detects service degradation in real time, records SLA violations immutably on the blockchain, and autonomously remediates issues without human intervention. It is demonstrated within an e-commerce microservice ecosystem.

---

## Architecture

The system implements a continuous MAPE-K feedback loop:

- **Monitor** — Apache Kafka streams health telemetry (latency, error rate, CPU, memory, throughput) from five microservices every 5 seconds.
- **Analyse** — A Python AI engine runs Isolation Forest (point anomaly detection) and LSTM Autoencoder (temporal pattern detection) models on the telemetry stream.
- **Enforce** — An Oracle Bridge submits CRITICAL violations to Solidity smart contracts on a local Ethereum network, creating an immutable audit trail.
- **Plan and Execute** — An Adaptation Controller selects and executes remediation strategies: horizontal scaling, traffic rerouting, circuit breaking, or proactive warming.
- **Knowledge** — The blockchain maintains the complete, tamper-proof history of all violations and adaptation decisions.

---

## Project Structure

```
adaptive-sla-system/
|-- docker-compose.yml              # Kafka and Zookeeper infrastructure
|-- order-service/                  # Spring Boot - Order management (port 8081)
|-- payment-service/                # Spring Boot - Payment processing (port 8082)
|-- inventory-service/              # Spring Boot - Stock management (port 8083)
|-- shipping-service/               # Spring Boot - Delivery logistics (port 8084)
|-- notification-service/           # Spring Boot - Customer notifications (port 8085)
|-- ai-engine/                      # Python FastAPI - Anomaly detection (port 8086)
|   |-- main.py                     # Kafka consumer loop and REST endpoints
|   |-- detector.py                 # Isolation Forest and LSTM Autoencoder models
|   |-- models.py                   # Pydantic data schemas
|   |-- requirements.txt            # Python dependencies
|-- smart-contracts/                # Solidity smart contracts
|   |-- contracts/
|   |   |-- SLARegistry.sol         # SLA definition storage
|   |   |-- SLAEnforcement.sol      # Violation recording and penalty enforcement
|   |-- scripts/
|   |   |-- deploy.js               # Contract deployment with SLA registration
|   |-- hardhat.config.js           # Hardhat network configuration
|-- oracle-bridge/                  # Node.js - Kafka to blockchain bridge
|   |-- index.js                    # Consumes anomaly events, submits to smart contracts
|-- adaptation-controller/          # Node.js - Self-healing controller
|   |-- index.js                    # Strategy selection and execution
|-- dashboard/                      # React + Vite + Tailwind CSS + Recharts
|   |-- src/
|   |   |-- App.jsx                 # Dashboard with four views
|   |   |-- main.jsx                # Application entry point
|   |   |-- index.css               # Tailwind CSS import
|   |-- vite.config.js              # Vite configuration with proxy
```

---

## Technology Stack

| Component             | Technology                          | Version           |
| --------------------- | ----------------------------------- | ----------------- |
| Microservices         | Spring Boot (Java)                  | 3.2.4 / JDK 17    |
| Event Streaming       | Apache Kafka                        | 7.5.0 (Confluent) |
| Anomaly Detection     | Python, scikit-learn, TensorFlow    | 3.11+             |
| AI API Framework      | FastAPI                             | 0.110+            |
| Smart Contracts       | Solidity                            | 0.8.24            |
| Blockchain Network    | Hardhat (Local Ethereum)            | 2.22+             |
| Blockchain Client     | ethers.js                           | 6.11+             |
| Oracle Bridge         | Node.js, KafkaJS                    | 18+               |
| Adaptation Controller | Node.js, KafkaJS                    | 18+               |
| Dashboard             | React, Vite, Tailwind CSS, Recharts | 18.2 / 5.1        |
| Containerisation      | Docker, Docker Compose              | 24+               |

---

## Prerequisites

- Java 17 JDK
- Apache Maven 3.9+
- Docker Desktop
- Node.js 18+
- Python 3.10+
- Git

---

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/adaptive-sla-system.git
cd adaptive-sla-system
```

### 2. Start Kafka infrastructure

```bash
docker-compose up zookeeper kafka kafka-ui -d
```

Wait 30 seconds. Verify Kafka UI is running at http://localhost:8090.

### 3. Start the blockchain network

Open a dedicated terminal:

```bash
cd smart-contracts
npm install
npx hardhat node
```

In a separate terminal, deploy the contracts:

```bash
cd smart-contracts
npx hardhat run scripts/deploy.js --network localhost
```

### 4. Start the microservices

Open the project in IntelliJ IDEA. Import each service's `pom.xml` as a Maven module. Run each application class:

- `OrderServiceApplication` (port 8081)
- `PaymentServiceApplication` (port 8082)
- `InventoryServiceApplication` (port 8083)
- `ShippingServiceApplication` (port 8084)
- `NotificationServiceApplication` (port 8085)

### 5. Start the AI engine

```bash
cd ai-engine
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8086
```

Wait approximately 5 minutes for the models to train. Verify at http://localhost:8086/health.

### 6. Start the Oracle Bridge

```bash
cd oracle-bridge
npm install
node index.js
```

### 7. Start the Adaptation Controller

```bash
cd adaptation-controller
npm install
node index.js
```

### 8. Start the dashboard

```bash
cd dashboard
npm install
npm run dev
```

Open http://localhost:3000 to view the monitoring dashboard.

---

## Port Reference

| Service              | Port |
| -------------------- | ---- |
| Order Service        | 8081 |
| Payment Service      | 8082 |
| Inventory Service    | 8083 |
| Shipping Service     | 8084 |
| Notification Service | 8085 |
| AI Engine            | 8086 |
| Kafka Broker         | 9092 |
| Kafka UI             | 8090 |
| Hardhat Network      | 8545 |
| Dashboard            | 3000 |

---

## Kafka Topics

| Topic                  | Description                               |
| ---------------------- | ----------------------------------------- |
| service-health-metrics | Raw telemetry from all microservices      |
| anomaly-events         | AI detection results (WARNING / CRITICAL) |
| sla-violations         | Blockchain-confirmed violation records    |
| adaptation-decisions   | Controller remediation actions            |

---

## SLA Definitions

| Consumer     | Provider     | Max Latency (p99) | Max Error Rate | Min Availability |
| ------------ | ------------ | ----------------- | -------------- | ---------------- |
| Order        | Payment      | 200ms             | 0.5%           | 99.5%            |
| Order        | Inventory    | 150ms             | 0.1%           | 99.9%            |
| Order        | Shipping     | 300ms             | 1.0%           | 99.0%            |
| All Services | Notification | 1000ms            | 5.0%           | 95.0%            |

---

## Running Chaos Engineering Tests

To simulate a load spike (Black Friday scenario):

```bash
for i in $(seq 1 1000); do
  curl -s -X POST http://localhost:8081/api/orders \
    -H "Content-Type: application/json" \
    -d '{"customerId":"CUST-'$i'","productId":"PROD-001","quantity":1}' > /dev/null &
done
wait
```

To simulate a service failure during load, run the load test above and then stop the Payment Service in IntelliJ while requests are being processed.

Monitor the system response through:

- Dashboard: http://localhost:3000
- AI Engine status: http://localhost:8086/status
- Kafka UI: http://localhost:8090
- Oracle Bridge terminal output
- Adaptation Controller terminal output

---

## Research Context

This system was developed as part of an MSc Software Engineering dissertation at the University of Limerick under the supervision of Dr. Salim Saay.

The research addresses the gap identified in existing literature where self-adaptive microservice frameworks lack immutable accountability, blockchain SLA systems lack predictive intelligence, and AI anomaly detection systems lack enforcement mechanisms. This architecture is the first to integrate all four capabilities (real-time streaming, AI detection, blockchain enforcement, and autonomous adaptation) within a single MAPE-K feedback loop.

---

## Licence

This project is submitted as academic work for the degree of Master of Science in Software Engineering at the University of Limerick.
