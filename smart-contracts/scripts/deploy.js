const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  // Deploy SLARegistry
  const SLARegistry = await hre.ethers.getContractFactory("SLARegistry");
  const registry = await SLARegistry.deploy();
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  console.log("SLARegistry deployed to:", registryAddress);

  // Deploy SLAEnforcement (pass registry address and deployer as oracle)
  const SLAEnforcement = await hre.ethers.getContractFactory("SLAEnforcement");
  const enforcement = await SLAEnforcement.deploy(registryAddress, deployer.address);
  await enforcement.waitForDeployment();
  const enforcementAddress = await enforcement.getAddress();
  console.log("SLAEnforcement deployed to:", enforcementAddress);

  // Register SLAs from Chapter 3 Table
  console.log("\nRegistering SLAs...");

  // Order -> Payment: 200ms latency, 0.5% error, 99.5% availability
  await registry.createSLA("order-service", "payment-service", 200, 50, 9950);
  console.log("  SLA: order -> payment (200ms, 0.5%, 99.5%)");

  // Order -> Inventory: 150ms latency, 0.1% error, 99.9% availability
  await registry.createSLA("order-service", "inventory-service", 150, 10, 9990);
  console.log("  SLA: order -> inventory (150ms, 0.1%, 99.9%)");

  // Order -> Shipping: 300ms latency, 1.0% error, 99.0% availability
  await registry.createSLA("order-service", "shipping-service", 300, 100, 9900);
  console.log("  SLA: order -> shipping (300ms, 1.0%, 99.0%)");

  // All -> Notification: 1000ms latency, 5.0% error, 95.0% availability
  await registry.createSLA("all-services", "notification-service", 1000, 500, 9500);
  console.log("  SLA: all -> notification (1000ms, 5.0%, 95.0%)");

  const slaCount = await registry.getSLACount();
  console.log("\nTotal SLAs registered:", slaCount.toString());

  // Save addresses for the oracle bridge
  const fs = require("fs");
  const config = {
    registryAddress: registryAddress,
    enforcementAddress: enforcementAddress,
    deployerAddress: deployer.address,
    network: "localhost",
    chainId: 31337
  };
  fs.writeFileSync("deployment.json", JSON.stringify(config, null, 2));
  console.log("\nAddresses saved to deployment.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
