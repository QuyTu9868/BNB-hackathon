// A throwaway testnet wallet kept in this browser. It signs without pop-ups, so never put real money in it.
import type { Wallet } from "@rainbow-me/rainbowkit";
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createConnector } from "wagmi";
import { injected } from "wagmi/connectors";
import { chain, RPC_URL } from "./config";

function account() {
  let key = localStorage.getItem("burner") as Hex | null;
  if (!key) localStorage.setItem("burner", (key = generatePrivateKey()));
  return privateKeyToAccount(key);
}

const provider = {
  on() {},
  removeListener() {},
  async request({ method, params }: { method: string; params?: any[] }): Promise<unknown> {
    if (method === "eth_chainId") return "0x" + chain.id.toString(16);
    // Only after it was picked: otherwise every visitor would be connected to it on page load.
    if (method === "eth_accounts") return localStorage.getItem("burnerOn") ? [account().address] : [];
    if (method === "eth_requestAccounts") {
      const { address } = account();
      localStorage.setItem("burnerOn", "1");
      // If the faucet is off or empty, the wallet still connects and a transaction will say it lacks gas.
      await fetch("/api/faucet", { method: "POST", body: JSON.stringify({ address }) }).catch(() => null);
      return [address];
    }
    if (method === "wallet_revokePermissions") localStorage.removeItem("burnerOn");
    if (method.startsWith("wallet_")) return null;
    if (method === "eth_sendTransaction") {
      const { to, data, value, gas } = params![0];
      const wallet = createWalletClient({ chain, transport: http(RPC_URL), account: account() });
      return wallet.sendTransaction({ to, data, value: value && BigInt(value), gas: gas && BigInt(gas) });
    }
    return createPublicClient({ chain, transport: http(RPC_URL) }).request({ method, params } as never);
  },
};

export const burnerWallet = (): Wallet => ({
  id: "burner",
  name: "Throwaway wallet (no install)",
  iconUrl: "/icon.svg",
  iconBackground: "#fff",
  createConnector: (details) =>
    createConnector((config) => ({
      ...injected({ target: { id: "burner", name: "Throwaway wallet", provider: provider as never } })(config),
      ...details,
    })),
});
