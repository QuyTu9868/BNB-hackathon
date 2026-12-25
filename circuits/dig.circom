// SPDX-License-Identifier: GPL-3.0-only
pragma circom 2.1.6;
include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
// Treasure sits at a cell when the low 3 bits of Poseidon(secret, seed, cell) are zero (1 in 8).
template Dig() {
  signal input secret;
  signal input commit;
  signal input seed;
  signal input cell;
  signal output hit;
  component c = Poseidon(1);
  c.inputs[0] <== secret;
  c.out === commit;
  component h = Poseidon(3);
  h.inputs[0] <== secret; h.inputs[1] <== seed; h.inputs[2] <== cell;
  component b = Num2Bits_strict();
  b.in <== h.out;
  component z = IsZero();
  z.in <== b.out[0] + b.out[1] + b.out[2];
  hit <== z.out;
}
component main {public [commit, seed, cell]} = Dig();
