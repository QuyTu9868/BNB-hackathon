# Going live on BNB testnet

Vietnamese version: [DEPLOY.vi.md](DEPLOY.vi.md).

1. Make a new wallet for this project. Get 0.05 tBNB from the [BNB Chain faucet](https://www.bnbchain.org/en/testnet-faucet).
2. On [Vercel](https://vercel.com/new), import this GitHub repository and press Deploy. No settings are needed yet.
3. Open `/deploy` on the new site, connect the wallet and sign three times.
4. Press "Copy the settings". In Vercel, open Settings, Environment Variables, and paste all three lines into the first field.
5. In Deployments, redeploy the latest one. The home page now shows the launch form.
6. Create a launch, then add its address as `NEXT_PUBLIC_DEMO_LAUNCHER` and redeploy once more. Judges get a link to it on the home page.

Keep `MAP_SECRET` private. Anyone who has it can read every map. If you change it, digs on older launches can no longer be proved.

## Deployed on BNB testnet (chain 97)

Source verified on Sourcify (exact match).

- TreasureLauncherFactory: [`0x146211243f6381565b6c57dA9dD03a547295BA3A`](https://testnet.bscscan.com/address/0x146211243f6381565b6c57dA9dD03a547295BA3A)
- TreasureVaultFactory: [`0x57a847adb9ea784678f7582cbf54252952ef9efe`](https://testnet.bscscan.com/address/0x57a847adb9ea784678f7582cbf54252952ef9efe)
- DigVerifier: [`0x20c623ae1da4c32d096443097a6d523c1b2caf60`](https://testnet.bscscan.com/address/0x20c623ae1da4c32d096443097a6d523c1b2caf60)

Live site: https://hidden-treasure-eight.vercel.app, demo launch `0xE6ab61BbF85F0Ab63Fe7d73B2c16dBFa8Da1C4b3`.
