# Hidden Treasure

A token launches on [Flap](https://flap.sh), its trade tax fills a treasure chest, and backers dig a map that nobody can read on-chain. Built for the BNB Privacy Hackathon, Flap track.

Work in progress: it runs end to end on a local copy of BNB testnet. The testnet deployment is next. See the [spec](docs/SPEC.md) ([Tiếng Việt](docs/SPEC.vi.md)).

## Run it locally

Needs Node 22 and [Foundry](https://getfoundry.sh).

```bash
npm install
(cd contracts && forge build)
npm run local
```

This copies BNB testnet to your machine, deploys the contracts there and opens the app at http://localhost:3000. Nothing is sent to the real testnet. A normal wallet will not see the local chain unless you point its BNB testnet RPC to `http://127.0.0.1:8545`.

## Run the tests

```bash
npm run test:prover
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com npm run test:contracts
npm run test:e2e
```

Without the RPC URL, the contract tests against Flap's testnet contracts are skipped. The browser tests start the local app themselves.

Unaudited testnet prototype. Do not use it with real money.
