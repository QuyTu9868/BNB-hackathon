import { expect, test } from "@playwright/test";
import { ageSeedBlock, chainClient, connect, createLaunch, done, injectWallet, newWallet, openIsland, raiseAll, trade } from "./helpers";

test("a silent server means the dig expires, then a new round starts", async ({ page }) => {
  await injectWallet(page, await newWallet());
  await page.goto("/");
  await connect(page);
  const launcher = await createLaunch(page);
  await raiseAll(page);
  await trade(page, "2000"); // the chest must hold something before anyone can dig
  await page.getByTestId("sell-tab").click();
  await trade(page, "50000");
  await page.getByTestId("sweep").click();
  await done(page);
  await ageSeedBlock(launcher); // opening now takes two signatures
  await openIsland(page);

  await page.route("**/api/proof", (r) => r.fulfill({ status: 500, json: { error: "server" } }));
  await page.getByTestId("cell-9").click();
  await expect(page.getByTestId("tx-status")).toContainText("The map server did not answer", { timeout: 60_000 });

  await page.reload(); // the unanswered dig is still offered
  await expect(page.getByTestId("answer")).toBeVisible();
  await expect(page.getByTestId("timeout")).toHaveCount(0);
  await chainClient.increaseTime({ seconds: 601 });
  await page.getByTestId("timeout").click();
  await done(page, "No answer for B2");

  await chainClient.increaseTime({ seconds: 86_400 });
  await page.getByTestId("next-round").click();
  await done(page);
  await openIsland(page);
  await expect(page.getByTestId("cell-9")).toHaveAttribute("data-state", "empty");
  await expect(page.getByTestId("digs-left")).toHaveText("32");
});

test("a missed target can be refunded", async ({ page }) => {
  await injectWallet(page, await newWallet());
  await page.goto("/");
  await connect(page);
  await createLaunch(page);
  await page.getByTestId("mint").click();
  await done(page);
  await page.getByTestId("back-amount").fill("100");
  await page.getByTestId("back").click();
  await done(page, "Back the launch");
  await expect(page.getByTestId("usd")).toHaveText("9,900");
  await chainClient.increaseTime({ seconds: 7 * 86_400 });
  await page.getByTestId("refund").click();
  await done(page, "Refund");
  await expect(page.getByText("nothing to take back")).toBeVisible();
});
