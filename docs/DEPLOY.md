# Going live on BNB testnet

Vietnamese version: [DEPLOY.vi.md](DEPLOY.vi.md).

1. Make a new wallet for this project. Get 0.05 tBNB from the [BNB Chain faucet](https://www.bnbchain.org/en/testnet-faucet).
2. On [Vercel](https://vercel.com/new), import this GitHub repository and press Deploy. No settings are needed yet.
3. Open `/deploy` on the new site, connect the wallet and sign three times.
4. Press "Copy the settings". In Vercel, open Settings, Environment Variables, and paste all three lines into the first field.
5. In Deployments, redeploy the latest one. The home page now shows the launch form.
6. Create a launch, then add its address as `NEXT_PUBLIC_DEMO_LAUNCHER` and redeploy once more. Judges get a link to it on the home page.

Keep `MAP_SECRET` private. Anyone who has it can read every map. If you change it, digs on older launches can no longer be proved.
