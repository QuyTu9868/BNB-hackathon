import { createPublicClient, createWalletClient, http, isAddress, parseEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chain, RPC_URL } from "@/lib/config";

const AMOUNT = parseEther("0.008"); // one launch (0.005 fee) and the gas to play it
// shortcut: limits live in one server instance, so the faucet wallet's balance is the real cap. Keep it small.
const seen = new Map<string, number[]>();

/** POST /api/faucet {address} tops up a throwaway wallet with testnet gas. */
export async function POST(request: Request) {
  const key = process.env.FAUCET_KEY as Hex | undefined;
  const { address } = (await request.json().catch(() => null)) ?? {};
  if (!isAddress(address ?? "")) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!key) return Response.json({ error: "off" }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const recent = (seen.get(ip) ?? []).filter((t) => t > Date.now() - 3_600_000);
  const transport = http(process.env.RPC_URL || RPC_URL);
  try {
    const client = createPublicClient({ chain, transport });
    if ((await client.getBalance({ address })) >= parseEther("0.006")) return Response.json({ sent: false });
    if (recent.length >= 3) return Response.json({ error: "too_many" }, { status: 429 });
    seen.set(ip, [...recent, Date.now()]);
    const wallet = createWalletClient({ chain, transport, account: privateKeyToAccount(key) });
    const hash = await wallet.sendTransaction({ to: address, value: AMOUNT });
    await client.waitForTransactionReceipt({ hash });
    return Response.json({ sent: true });
  } catch (e) {
    console.error("faucet failed:", (e as Error).message);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
