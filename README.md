# Hidden Treasure

A token launches on [Flap](https://flap.sh), its trade tax fills a treasure chest, and backers dig a map that nobody can read on-chain. Built for the BNB Privacy Hackathon, Flap track.

![A miss and a hit on the island map](docs/media/app.png)

The full flow works with one wallet: launch, back, trade, dig, win. [Watch the 70-second video](docs/media/hidden-treasure-pitch.mp4), read how it works and what it does not hide in the [spec](docs/SPEC.md) ([Tiếng Việt](docs/SPEC.vi.md)), or [put it on BNB testnet](docs/DEPLOY.md).

## Run it locally

Needs Node 22.

```bash
npm install
npm run local
```

This copies BNB testnet to your machine, deploys the contracts there and opens the app at http://localhost:3000. Nothing is sent to the real testnet. A normal wallet will not see the local chain unless you point its BNB testnet RPC to `http://127.0.0.1:8545`.

## Run the tests

The contract tests also need [Foundry](https://getfoundry.sh).

```bash
npm run test:prover
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com npm run test:contracts
npm run test:e2e
```

Without the RPC URL, the contract tests against Flap's testnet contracts are skipped. The browser tests start the local app themselves.

Unaudited testnet prototype. Do not use it with real money.
