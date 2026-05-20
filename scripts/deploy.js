import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log("Deploying CharityPlatform smart contract...");
  const contract = await hre.ethers.deployContract("CharityPlatform");
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`CharityPlatform deployed to: ${address}`);

  // Create src/contracts directory if it doesn't exist
  const outputDir = path.join(__dirname, "../src/contracts");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Get the ABI of the deployed contract
  const contractArtifact = await hre.artifacts.readArtifact("CharityPlatform");

  // Save the address and ABI
  const contractData = {
    address: address,
    abi: contractArtifact.abi
  };

  fs.writeFileSync(
    path.join(outputDir, "contractData.json"),
    JSON.stringify(contractData, null, 2)
  );

  console.log(`Saved contract data to src/contracts/contractData.json`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
