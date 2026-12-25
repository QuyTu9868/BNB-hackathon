import { expect, type Page } from "@playwright/test";
import { createHmac, randomBytes } from "node:crypto";
import { createTestClient, http, numberToHex, publicActions, type Address } from "viem";
import { bscTestnet } from "viem/chains";
import { launcherAbi, portalAbi, vaultAbi } from "../lib/abi";
import { PORTAL } from "../lib/config";
import { isTreasure } from "../prover/treasure.mjs";

const RPC = "http://127.0.0.1:8545";
export const chainClient = createTestClient({ chain: bscTestnet, mode: "anvil", transport: http(RPC) }).extend(publicActions);

/** A new wallet holding only a faucet-sized balance. The local chain signs for it, so there is no key. */
export async function newWallet(): Promise<Address> {
  const address = `0x${randomBytes(20).toString("hex")}` as Address;
  await chainClient.setBalance({ address, value: 10n ** 17n });
  return address;
}

/** Puts a stand-in browser wallet in the page. `window.testWallet` lets a test reject or change network. */
export async function injectWallet(page: Page, address: Address) {
  await page.addInitScript(
    ({ address, RPC }) => {
      const listeners: Record<string, ((x: unknown) => void)[]> = {};
      const setChain = (id: number) => {
        state.chainId = id;
        listeners.chainChanged?.forEach((f) => f("0x" + id.toString(16)));
      };
      const state = { chainId: 97, reject: false, setChain };
      (window as any).testWallet = state;
      (window as any).ethereum = {
        isMetaMask: true,
        on: (e: string, f: (x: unknown) => void) => (listeners[e] ??= []).push(f),
        removeListener: (e: string, f: unknown) => (listeners[e] = (listeners[e] ?? []).filter((x) => x !== f)),
        request: async ({ method, params }: { method: string; params?: any[] }) => {
          if (method === "eth_requestAccounts" || method === "wallet_requestPermissions") sessionStorage.setItem("allowed", "1");
          if (method === "eth_requestAccounts") return [address];
          if (method === "eth_accounts") return sessionStorage.getItem("allowed") ? [address] : [];
          if (method === "eth_chainId") return "0x" + state.chainId.toString(16);
          if (method === "wallet_requestPermissions" || method === "wallet_revokePermissions") return [];
          if (method === "wallet_switchEthereumChain") {
            setChain(Number(params![0].chainId));
            return null;
          }
          if (method === "eth_sendTransaction" && state.reject) {
            throw Object.assign(new Error("User rejected the request."), { code: 4001 });
          }
          const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ?? [] });
          const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body })).json();
          if (r.error) throw Object.assign(new Error(r.error.message), r.error);
          return r.result;
        },
      };
    },
    { address, RPC },
  );
}

export async function connect(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /browser wallet|metamask/i }).first().click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Connect wallet" })).toHaveCount(0);
}

export const done = async (page: Page, text?: string | RegExp) => {
  const status = page.getByTestId("tx-status");
  await expect(status).toHaveAttribute("data-phase", /success|error/, { timeout: 60_000 });
  await expect(status, await status.innerText()).toHaveAttribute("data-phase", "success");
  if (text) await expect(status).toContainText(text);
  await status.getByRole("button", { name: "Dismiss" }).click();
};

export async function createLaunch(page: Page, target = "3000"): Promise<Address> {
  await page.getByLabel("Raise target").fill(target);
  await page.getByTestId("create").click();
  await page.waitForURL(/\/launch\/0x/, { timeout: 60_000 });
  await done(page);
  return page.url().split("/").pop() as Address;
}

export async function raiseAll(page: Page) {
  await page.getByTestId("mint").click();
  await done(page);
  await expect(page.getByTestId("usd")).toHaveText("10,000");
  await page.getByRole("button", { name: "Fill the rest" }).click();
  await page.getByTestId("back").click();
  await done(page, "Back the launch");
}

export async function trade(page: Page, amount: string) {
  await page.getByTestId("trade-amount").fill(amount);
  await page.getByTestId("swap").click();
  await done(page, "Trade");
}

export async function openIsland(page: Page) {
  await page.getByTestId("open-island").click();
  await done(page, "Open the island");
}

/** Makes the vault's seed block 300 blocks old, past the 256 whose hash can be read. Mining them is slow on a fork. */
export async function ageSeedBlock(launcher: Address) {
  const token = await chainClient.readContract({ address: launcher, abi: launcherAbi, functionName: "token" });
  const [vault] = await chainClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "getLaunchVault", args: [token] });
  const old = (await chainClient.getBlockNumber()) - 300n;
  await chainClient.setStorageAt({ address: vault, index: 6, value: numberToHex(old, { size: 32 }) }); // seedBlock
  expect(await chainClient.readContract({ address: vault, abi: vaultAbi, functionName: "seedBlock" })).toBe(old);
}

/** Works out the map the way the server does, with the secret used by scripts/local.mjs. */
export async function readMap(launcher: Address) {
  const l = { address: launcher, abi: launcherAbi } as const;
  const [creator, salt, token] = await Promise.all([
    chainClient.readContract({ ...l, functionName: "creator" }),
    chainClient.readContract({ ...l, functionName: "launchSalt" }),
    chainClient.readContract({ ...l, functionName: "token" }),
  ]);
  const { launcherFactory } = await chainClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "getLauncher", args: [launcher] });
  const [vault] = await chainClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "getLaunchVault", args: [token] });
  const seed = await chainClient.readContract({ address: vault, abi: vaultAbi, functionName: "seed" });
  const id = [97, launcherFactory, creator, salt].join("|").toLowerCase();
  const secret = BigInt("0x" + createHmac("sha256", "local-only-secret-do-not-use-anywhere-else").update(id).digest("hex").slice(0, 62));
  const map = await Promise.all(Array.from({ length: 64 }, (_, c) => isTreasure(secret, seed, c)));
  return { vault, hit: map.indexOf(true), miss: map.indexOf(false) };
}
