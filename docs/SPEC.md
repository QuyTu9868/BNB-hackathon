# Hidden Treasure: spec

Entry for the BNB Privacy Hackathon, Flap track. Vietnamese version: [SPEC.vi.md](SPEC.vi.md).

**In one sentence:** a token launches on Flap, its trade tax fills a treasure chest, and backers dig a map that nobody can read on-chain.

## Demo, one wallet

1. Mint free test USD.
2. Back the launch. The token launches when the target is met.
3. Trade a little, so tax flows into the chest.
4. Open the island. An 8x8 map appears.
5. Dig a cell: miss. Dig another: hit. 10% of the chest lands in the wallet.

## How it works

- Before the raise, the creator publishes `commit = Poseidon(secret)`.
- After the launch, a later block hash becomes `seed`.
- A cell holds treasure when the low 3 bits of `Poseidon(secret, seed, cell)` are zero, 1 in 8 on average.
- Digging takes two transactions. `dig` claims the cell, then `settle` brings a zero-knowledge proof of what is in it.
- The map server proves a cell only after the chain shows a paid dig for it, a few blocks deep. It holds one secret, and each launch's map secret is derived from it.
- Each round has 32 digs, shared in proportion to contributions. A new round draws a new map.

## What is private

| | On-chain observers | Map server |
|---|---|---|
| Cells nobody has dug | hidden | known |
| Result of a dug cell | public | known |
| Who dug, and what they won | public | known |

## Known limits

- **The map server knows the map.** Whoever holds the secret could tell a friend where to dig. The commitment and the seed stop them from choosing the map, not from reading it.
- **The seed is a block hash.** The block's validator has a little influence over it. The hash can be read for 256 blocks. If nobody opens the island in that time, a new block is picked.
- **One-person trusted setup.** Good enough for a testnet demo. Real money needs a multi-party setup.
- **Not audited.** Prizes depend on chance, so real-money use needs legal advice.
- If no answer arrives within 10 minutes, anyone can close the dig. It pays nothing and the turn is not returned, so withholding a miss earns nothing. The server can withhold an answer from a digger.

## Status

- [x] Circuit and prover
- [x] Contracts, tested with one wallet against Flap's real Portal on a fork of BNB testnet
- [x] Map server and web app, tested in a browser on a local copy of BNB testnet
- [ ] BNB testnet deployment
- [x] Video, X post and project description
- [ ] Submission
