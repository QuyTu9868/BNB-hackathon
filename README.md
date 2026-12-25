# Hidden Treasure

A token launches on [Flap](https://flap.sh), its trade tax fills a treasure chest, and backers dig a map that nobody can read on-chain. Built for the BNB Privacy Hackathon, Flap track.

Work in progress: contracts and circuit are done, the web app is next. See the [spec](docs/SPEC.md) ([Tiếng Việt](docs/SPEC.vi.md)).

## Run the tests

Needs Node 22 and [Foundry](https://getfoundry.sh).

```bash
npm install
npm run test:prover
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com npm run test:contracts
```

Without the RPC URL, the tests against Flap's testnet contracts are skipped.

Unaudited testnet prototype. Do not use it with real money.
