import { expect, test } from "@playwright/test";
import { parseEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainClient, createLaunch, done, raiseAll, trade } from "./helpers";

test("a visitor without a wallet can play with a throwaway one", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /throwaway/i }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Connect wallet" })).toHaveCount(0, { timeout: 60_000 });
  const { address } = privateKeyToAccount((await page.evaluate(() => localStorage.getItem("burner"))) as Hex);
  expect(await chainClient.getBalance({ address })).toBe(parseEther("0.008")); // the faucet paid
  // The local chain charges ten times the testnet gas price, so top up for the rest.
  await chainClient.setBalance({ address, value: parseEther("0.1") });
  await createLaunch(page, "1500");
  await raiseAll(page);
  await page.getByTestId("claim").click();
  await done(page, "Collect tokens");
  // A big buy leaves tax in the token, which it sells inside the next sell: more than 5% under the quote.
  await trade(page, "2000");
  await page.getByTestId("sell-tab").click();
  await trade(page, "50000");
});
