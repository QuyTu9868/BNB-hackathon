# Implementation notes

- **Test USD instead of tBNB.** Flap testnet needs about 2.5 tBNB to launch, more than faucets give. Its test USD (`0x190C989D5665a0e404B444b53CAE9AbCfb600157`) has an open `mint(address,uint256)`. The minimum raise is 1,500; the demo uses 3,000.
- **No upgrades.** Flap's examples use upgradeable proxies. Ours are plain clones, so nobody can change the rules after people contribute.
- **All tax goes to the chest.** No creator share and no protocol fee.
- **Refused payouts stay in the chest.** Otherwise one blocked wallet could freeze a round.
- **Token salts.** The Portal deploys standard ERC-1167 clones. solady's `LibClone` predicts different addresses, so salts are mined with the standard bytecode.
- **Licenses.** `contracts/src/flap` comes from flap-sh/FlapPoolLaunchVaultExample (MIT). `DigVerifier.sol` and the circuit use snarkjs and circomlib code, which is GPL-3.0.
- **Slither.** No finding that loses funds. It flags the block-hash seed (see the limits in the spec) and `locked-ether` on the vault, whose `receive()` refuses any BNB.
- **AI use.** The code and docs were written with Claude Code. The project owner chose the track and the idea.
