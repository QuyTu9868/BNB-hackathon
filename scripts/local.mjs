// Runs the whole app on this machine: a private copy of BNB testnet (anvil fork), our contracts, and the web app.
// No key is needed: anvil signs for any address.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { createTestClient, encodeDeployData, getContractAddress, http, publicActions, walletActions } from "viem";
import { bscTestnet } from "viem/chains";
import { mapSigner } from "../lib/signer.mjs";

const require = createRequire(import.meta.url);
const root = join(import.meta.dirname, "..");
const RPC = "http://127.0.0.1:8545";
const MAP_SECRET = "local-only-secret-do-not-use-anywhere-else";
const FORK = process.env.BSC_TESTNET_RPC_URL || "https://bsc-testnet-rpc.publicnode.com";
const children = [];
const stop = (code = 0) => (children.forEach((c) => c.kill()), process.exit(code));
process.on("SIGINT", () => stop()).on("SIGTERM", () => stop());
process.on("uncaughtException", (e) => (console.error(e), stop(1)));
const start = (cmd, args, env) => {
  const child = spawn(cmd, args, { cwd: root, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, ...env } });
  child.on("exit", () => stop(1)); // if one part dies, stop the rest
  children.push(child);
};

const pkg = `@foundry-rs/anvil-${process.platform}-${process.arch === "x64" ? "amd64" : process.arch}`;
const anvil = join(dirname(require.resolve(`${pkg}/package.json`)), "bin", process.platform === "win32" ? "anvil.exe" : "anvil");
start(anvil, ["--fork-url", FORK, "--chain-id", "97", "--block-time", "1", "--auto-impersonate", "--silent"]);

const client = createTestClient({ chain: bscTestnet, mode: "anvil", transport: http(RPC) }).extend(publicActions).extend(walletActions);
for (let i = 0; ; i++) {
  if (await client.getBlockNumber().catch(() => null)) break;
  if (i > 60) throw new Error("the local chain did not start");
  await new Promise((r) => setTimeout(r, 500));
}

const account = "0x00000000000000000000000000000000de9107e5"; // made-up local deployer
await client.setBalance({ address: account, value: 10n ** 18n });
const artifacts = JSON.parse(readFileSync(join(root, "lib/deploy-artifacts.json"), "utf8"));
async function deploy(name, args = []) {
  const { abi, bytecode } = artifacts[name]; // the same files the deploy page uses
  const hash = await client.sendTransaction({ account, data: encodeDeployData({ abi, bytecode, args }) });
  const receipt = await client.waitForTransactionReceipt({ hash, pollingInterval: 300 });
  if (receipt.status !== "success") throw new Error(`${name} failed to deploy`);
  console.log(`${name}: ${receipt.contractAddress} (gas ${receipt.gasUsed})`);
  return receipt.contractAddress;
}
const verifier = await deploy("DigVerifier");
// The two factories point at each other, so the second address is computed before it exists.
const nonce = BigInt(await client.getTransactionCount({ address: account }));
const predicted = getContractAddress({ from: account, nonce: nonce + 1n });
const vaultFactory = await deploy("TreasureVaultFactory", [predicted, verifier]);
const launcherFactory = await deploy("TreasureLauncherFactory", [vaultFactory, mapSigner(MAP_SECRET).address]);
if (launcherFactory.toLowerCase() !== predicted.toLowerCase()) throw new Error("factory address mismatch");

start(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "-p", "3000"], {
  NEXT_PUBLIC_RPC_URL: RPC,
  NEXT_PUBLIC_LAUNCHER_FACTORY: launcherFactory,
  NEXT_PUBLIC_VAULT_FACTORY: vaultFactory,
  NEXT_PUBLIC_DEMO_LAUNCHER: "",
  MAP_SECRET,
  // anvil's public dev account, funded on the local chain only
  FAUCET_KEY: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  CONFIRMATIONS: "3",
});
