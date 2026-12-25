// Copies what the deploy page needs from the Foundry build into lib/. Run after changing a contract.
import { readFileSync, writeFileSync } from "node:fs";
const out = {};
for (const name of ["DigVerifier", "TreasureVaultFactory", "TreasureLauncherFactory"]) {
  const { abi, bytecode } = JSON.parse(readFileSync(`contracts/out/${name}.sol/${name}.json`, "utf8"));
  out[name] = { abi: abi.filter((x) => x.type === "constructor"), bytecode: bytecode.object };
}
writeFileSync("lib/deploy-artifacts.json", JSON.stringify(out, null, 1) + "\n");
