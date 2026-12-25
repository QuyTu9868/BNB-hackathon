// Real proofs for the Solidity tests, made with a throwaway secret and a fixed block hash.
import { writeFileSync } from "node:fs";
import { CELLS, commitOf, isTreasure, proveDig, seedFromBlockhash } from "../prover/treasure.mjs";
const secret = 123456789n; // public test value, never use it for a real launch
const blockhash = "0x" + "11".repeat(32);
const seed = seedFromBlockhash(blockhash);
const map = [];
for (let c = 0; c < CELLS; c++) map.push(await isTreasure(secret, seed, c));
const pick = async (cell) => {
  const { a, b, c } = await proveDig({ secret, seed, cell });
  return { cell, proof: [...a, ...b.flat(), ...c] };
};
const out = { blockhash, commit: "0x" + (await commitOf(secret)).toString(16).padStart(64, "0"), hit: await pick(map.indexOf(true)), miss: await pick(map.indexOf(false)) };
writeFileSync(new URL("../contracts/test/fixtures/dig.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log("treasure cells:", map.flatMap((x, i) => (x ? [i] : [])).join(","));
process.exit(0);
