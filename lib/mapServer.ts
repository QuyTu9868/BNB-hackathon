import "server-only";
import { createHmac } from "node:crypto";
import { createPublicClient, http, isAddressEqual, zeroAddress, type Address, type Hex } from "viem";
import { launcherAbi, portalAbi, vaultAbi } from "./abi";
import { CELLS, chain, LAUNCHER_FACTORY, PORTAL, RPC_URL, VAULT_FACTORY } from "./config";
import { commitOf, proveDig } from "../prover/treasure.mjs";
import { signMap } from "./signer.mjs";

const client = createPublicClient({ chain, transport: http(process.env.RPC_URL || RPC_URL) });

export type ProofRefusal = "bad_request" | "unknown_launch" | "not_dug" | "already_settled";
export class Refused extends Error {
  constructor(public reason: ProofRefusal) {
    super(reason);
  }
}

/**
 * One secret per launch, derived from MAP_SECRET, so there is nothing to store. The factory allows each
 * (creator, salt) pair once, so no two launches share a map.
 */
function masterSecret(): string {
  const master = process.env.MAP_SECRET;
  if (!master || master.length < 32) throw new Error("MAP_SECRET must be set to at least 32 characters");
  return master;
}

function secretFor(creator: Address, salt: Hex): bigint {
  const master = masterSecret();
  const id = [chain.id, LAUNCHER_FACTORY, creator, salt].join("|").toLowerCase();
  return BigInt("0x" + createHmac("sha256", master).update(id).digest("hex").slice(0, 62)); // 248 bits
}

export async function commitFor(creator: Address, salt: Hex): Promise<{ commit: string; sig: Hex }> {
  const commit: bigint = await commitOf(secretFor(creator, salt));
  const sig = await signMap(masterSecret(), { chainId: chain.id, factory: LAUNCHER_FACTORY, creator, salt, commit });
  return { commit: String(commit), sig };
}

// A cell's answer never changes, so repeated requests reuse one proof instead of costing CPU each time.
type Proof = Awaited<ReturnType<typeof proveDig>>;
const proofs = new Map<string, Promise<Proof>>();
function proveOnce(key: string, input: { secret: bigint; seed: bigint; cell: number }): Promise<Proof> {
  let proof = proofs.get(key);
  if (!proof) {
    if (proofs.size >= 1000) proofs.delete(proofs.keys().next().value!);
    proof = proveDig(input);
    proof.catch(() => proofs.delete(key));
    proofs.set(key, proof);
  }
  return proof;
}

/** Proves one cell, only after the chain shows that somebody paid a dig for it. */
export async function proofFor(launcher: Address, cell: number) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) throw new Refused("bad_request");

  // Only launches from our own factory: a look-alike contract could claim that every cell is dug.
  const record = await client.readContract({ address: PORTAL, abi: portalAbi, functionName: "getLauncher", args: [launcher] });
  if (LAUNCHER_FACTORY === zeroAddress || !isAddressEqual(record.launcherFactory, LAUNCHER_FACTORY)) {
    throw new Refused("unknown_launch");
  }

  // Read a slightly older block, so a dig that a reorg removes does not reveal its cell for free.
  const head = await client.getBlockNumber({ cacheTime: 0 });
  const blockNumber = head - BigInt(process.env.CONFIRMATIONS || 3);
  const l = { address: launcher, abi: launcherAbi, blockNumber } as const;
  const [token, creator, salt, mapCommit] = await Promise.all([
    client.readContract({ ...l, functionName: "token" }),
    client.readContract({ ...l, functionName: "creator" }),
    client.readContract({ ...l, functionName: "launchSalt" }),
    client.readContract({ ...l, functionName: "mapCommit" }),
  ]).catch(() => {
    throw new Refused("not_dug"); // the launch is newer than that block
  });
  if (token === zeroAddress) throw new Refused("not_dug");

  const [vault, vaultFactory] = await client.readContract({
    address: PORTAL, abi: portalAbi, functionName: "getLaunchVault", args: [token], blockNumber,
  });
  if (!isAddressEqual(vaultFactory, VAULT_FACTORY)) throw new Refused("unknown_launch");

  const v = { address: vault, abi: vaultAbi, blockNumber } as const;
  const [round, seed] = await Promise.all([
    client.readContract({ ...v, functionName: "round" }),
    client.readContract({ ...v, functionName: "seed" }),
  ]);
  const [digger, , settled] = await client.readContract({ ...v, functionName: "digs", args: [round, BigInt(cell)] });
  if (digger === zeroAddress || seed === 0n) throw new Refused("not_dug");
  if (settled) throw new Refused("already_settled");

  const secret = secretFor(creator, salt);
  if ((await commitOf(secret)) !== mapCommit) throw new Refused("unknown_launch");
  const { hit, a, b, c } = await proveOnce(`${vault}|${seed}|${cell}`, { secret, seed, cell });
  return { cell, hit, a, b, c };
}
