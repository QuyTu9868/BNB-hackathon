#!/usr/bin/env bash
# Compiles the circuit and runs a ONE-PERSON trusted setup. Fine for a testnet demo, not for real money:
# whoever ran it could forge proofs. Running it again changes the keys, so redeploy the verifier afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=circuits/tmp; out=circuits/build
rm -rf "$tmp"; mkdir -p "$tmp" "$out"
rand() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
npx circom2 circuits/dig.circom --r1cs --wasm -o "$tmp" -l node_modules
npx snarkjs powersoftau new bn128 11 "$tmp/p0.ptau"
npx snarkjs powersoftau contribute "$tmp/p0.ptau" "$tmp/p1.ptau" -e="$(rand)"
npx snarkjs powersoftau prepare phase2 "$tmp/p1.ptau" "$tmp/p.ptau"
npx snarkjs groth16 setup "$tmp/dig.r1cs" "$tmp/p.ptau" "$tmp/k0.zkey"
npx snarkjs zkey contribute "$tmp/k0.zkey" "$out/dig.zkey" -e="$(rand)"
npx snarkjs zkey export verificationkey "$out/dig.zkey" "$out/dig.vkey.json"
npx snarkjs zkey export solidityverifier "$out/dig.zkey" contracts/src/DigVerifier.sol
sed -i 's/contract Groth16Verifier/contract DigVerifier/' contracts/src/DigVerifier.sol
cp "$tmp/dig_js/dig.wasm" "$out/dig.wasm"
rm -rf "$tmp"
