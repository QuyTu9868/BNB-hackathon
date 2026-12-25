# Implementation notes

- **Test USD instead of tBNB.** Flap testnet needs about 2.5 tBNB to launch, more than faucets give. Its test USD (`0x190C989D5665a0e404B444b53CAE9AbCfb600157`) has an open `mint(address,uint256)`. The minimum raise is 1,500; the demo uses 3,000.
- **No upgrades.** Flap's examples use upgradeable proxies. Ours are plain clones, so nobody can change the rules after people contribute.
- **All tax goes to the chest.** No creator share and no protocol fee.
- **Refused payouts stay in the chest.** Otherwise one blocked wallet could freeze a round.
- **Token salts.** The Portal deploys standard ERC-1167 clones. solady's `LibClone` predicts different addresses, so salts are mined with the standard bytecode.
- **Licenses.** `contracts/src/flap` comes from flap-sh/FlapPoolLaunchVaultExample (MIT). `DigVerifier.sol` and the circuit use snarkjs and circomlib code, which is GPL-3.0.
- **Slither.** No finding that loses funds. It flags the block-hash seed (see the limits in the spec) and `locked-ether` on the vault, whose `receive()` refuses any BNB.
- **AI use.** The code and docs were written with Claude Code. The project owner chose the track and the idea.

## Web app and map server

- **Nothing to store.** Each launch's map secret is an HMAC of `MAP_SECRET` with the factory, creator and salt. If `MAP_SECRET` is lost, open digs time out and pay as hits.
- **No peeking.** `/api/proof` checks that the launch comes from our factory, that the vault comes from ours, and that the cell was dug at least `CONFIRMATIONS` blocks ago.
- **Two signatures per dig.** The second one posts the proof. The server could post it, but then it would need a funded key.
- **Opening the island often takes two signatures.** Block hashes can be read for 256 blocks, which is a few minutes on BNB testnet. If that has passed, the first call picks a new block.
- **Browser wallets only.** WalletConnect needs an account, so it is left out.
- **5% slippage** on trades, after tax.
- **Launch gas** is about 5 million.
- **No rate limit** on the API yet. Each proof takes a fraction of a second of CPU.
