import { expect, test } from "@playwright/test";
import { connect, createLaunch, injectWallet, newWallet } from "./helpers";

test("rejecting in the wallet shows a clear message and unlocks the page", async ({ page }) => {
  await injectWallet(page, await newWallet());
  await page.goto("/");
  await connect(page);
  await page.evaluate(() => ((window as any).testWallet.reject = true));
  await page.getByTestId("create").click();
  await expect(page.getByTestId("tx-status")).toContainText("You rejected the request", { timeout: 60_000 });
  await expect(page.getByTestId("create")).toBeEnabled();
});

test("a wallet on another network is asked to switch", async ({ page }) => {
  await injectWallet(page, await newWallet());
  await page.goto("/");
  await connect(page);
  await page.evaluate(() => (window as any).testWallet.setChain(1));
  await expect(page.getByTestId("create")).toHaveCount(0);
  await page.getByRole("main").getByRole("button", { name: "Switch to BNB testnet" }).click();
  await expect(page.getByTestId("create")).toBeEnabled();
});

test("forms refuse bad input", async ({ page }) => {
  await injectWallet(page, await newWallet());
  await page.goto("/");
  await connect(page);
  await page.getByLabel("Raise target").fill("1000");
  await expect(page.getByTestId("create")).toBeDisabled();
  await page.getByLabel("Launcher address").fill("0x123");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByText("That is not a valid address.")).toBeVisible();
  await createLaunch(page, "1500");
  await page.getByTestId("back-amount").fill("5");
  await expect(page.getByText("Not enough balance.")).toBeVisible();
  await expect(page.getByTestId("back")).toBeDisabled();
});

test("the server answers only for our own launches", async ({ page, request }) => {
  const stranger = "0x190C989D5665a0e404B444b53CAE9AbCfb600157";
  for (const [data, status] of [
    [{ launcher: stranger, cell: 0 }, 404],
    [{ launcher: stranger, cell: 64 }, 400],
    [{ launcher: stranger, cell: "0" }, 400],
    [{ launcher: "nope", cell: 0 }, 400],
  ] as const) {
    expect((await request.post("/api/proof", { data })).status()).toBe(status);
  }
  expect((await request.get("/api/commit?creator=0x1&salt=0x2")).status()).toBe(400);
  await page.goto(`/launch/${stranger}`);
  await expect(page.getByText("No launch from this site has that address.")).toBeVisible();
});
