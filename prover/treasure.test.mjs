import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as snarkjs from "snarkjs";
import { CELLS, commitOf, isTreasure, newSecret, proveDig, seedFromBlockhash, FIELD } from "./treasure.mjs";

const vkey = JSON.parse(readFileSync(new URL("../circuits/build/dig.vkey.json", import.meta.url)));
const secret = newSecret();
const seed = seedFromBlockhash("0x" + "ab".repeat(32));
after(() => globalThis.curve_bn128?.terminate()); // snarkjs keeps worker threads alive

test("the proof agrees with the map on every cell", async () => {
  for (let cell = 0; cell < CELLS; cell++) {
    const p = await proveDig({ secret, seed, cell });
    assert.equal(p.hit, await isTreasure(secret, seed, cell));
    assert.ok(await snarkjs.groth16.verify(vkey, p.publicSignals, p.proof));
  }
});

test("changing any public value breaks the proof", async () => {
  const p = await proveDig({ secret, seed, cell: 5 });
  for (let i = 0; i < 4; i++) {
    const s = [...p.publicSignals];
    s[i] = i === 0 ? (s[0] === "1" ? "0" : "1") : String((BigInt(s[i]) + 1n) % FIELD);
    assert.equal(await snarkjs.groth16.verify(vkey, s, p.proof), false);
  }
});

test("about 1 cell in 8 holds treasure", async () => {
  let hits = 0;
  for (let s = 1n; s <= 100n; s++) for (let c = 0; c < CELLS; c++) hits += await isTreasure(secret, s, c);
  assert.ok(hits > 680 && hits < 920, `got ${hits}, expected near 800`); // about 4.5 standard deviations
});

test("cells off the map are refused, commitments differ", async () => {
  await assert.rejects(proveDig({ secret, seed, cell: 64 }));
  assert.notEqual(await commitOf(1n), await commitOf(2n));
});
