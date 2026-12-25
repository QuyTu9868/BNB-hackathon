// Map secret, map lookup and proofs. Runs on the server only: `secret` must never reach a browser or a log.
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { buildPoseidon } from "circomlibjs";
import * as snarkjs from "snarkjs";

export const FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
export const CELLS = 64;

// Run from the project root: the web server bundles this file, so paths cannot be relative to it.
const WASM = join(process.cwd(), "circuits/build/dig.wasm");
const ZKEY = join(process.cwd(), "circuits/build/dig.zkey");

let poseidonPromise;
async function hash(inputs) {
  // BN254 is the curve the EVM precompiles support, so it is chosen on purpose.
  poseidonPromise ??= buildPoseidon("bn128");
  const p = await poseidonPromise;
  return p.F.toObject(p(inputs));
}

/** A fresh map secret with 248 random bits. */
export const newSecret = () => BigInt("0x" + randomBytes(31).toString("hex"));

/** The value published before the raise starts. */
export const commitOf = (secret) => hash([secret]);

/** Same rule as TreasureVault.openIsland. */
export function seedFromBlockhash(blockhash) {
  const s = BigInt(blockhash) % FIELD;
  return s === 0n ? 1n : s;
}

/** Same rule as circuits/dig.circom: treasure when the low 3 bits are zero. */
export async function isTreasure(secret, seed, cell) {
  return ((await hash([secret, seed, BigInt(cell)])) & 7n) === 0n;
}

/** Proof for one cell, in the argument order of TreasureVault.settle. */
export async function proveDig({ secret, seed, cell }) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) throw new Error("cell must be 0 to 63");
  const commit = await commitOf(secret);
  const { proof, publicSignals } = await snarkjs.groth16.fullProve({ secret, commit, seed, cell }, WASM, ZKEY);
  const [a, b, c] = JSON.parse("[" + (await snarkjs.groth16.exportSolidityCallData(proof, publicSignals)) + "]");
  return { cell, hit: publicSignals[0] === "1", a, b, c, proof, publicSignals };
}
