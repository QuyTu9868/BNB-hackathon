import { expect, test } from "@playwright/test";
import { connect, createLaunch, done, injectWallet, newWallet, openIsland, raiseAll, readMap, trade } from "./helpers";

test("one wallet: launch, trade, dig a miss, dig treasure", async ({ page, request }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  const me = await newWallet();
  await injectWallet(page, me);
  await page.goto("/");
  await connect(page);
  const launcher = await createLaunch(page);

  await raiseAll(page);
  await page.getByTestId("claim").click();
  await done(page, "Collect tokens");
  await expect(page.getByTestId("claim")).toHaveCount(0);

  await trade(page, "2000");
  await page.getByTestId("sell-tab").click();
  await trade(page, "50000");
  await page.getByTestId("sweep").click();
  await done(page);
  await expect(page.getByTestId("chest")).not.toHaveText("0 USD");

  await openIsland(page);
  const { hit, miss } = await readMap(launcher);
  await expect(page.getByTestId("digs-left")).toHaveText("32");

  // No peeking: the server refuses a cell nobody has paid a dig for.
  const peek = await request.post("/api/proof", { data: { launcher, cell: hit } });
  expect(peek.status()).toBe(409);
  expect(await peek.json()).toEqual({ error: "not_dug" });

  await page.getByTestId(`cell-${miss}`).click();
  await done(page, "Nothing at");
  await expect(page.getByTestId(`cell-${miss}`)).toHaveAttribute("data-state", "miss");

  const before = await page.getByTestId("usd").innerText();
  await page.getByTestId(`cell-${hit}`).click();
  await done(page, "You won");
  await expect(page.getByTestId(`cell-${hit}`)).toHaveAttribute("data-state", "hit");
  await expect(page.getByTestId("usd")).not.toHaveText(before);
  await expect(page.getByTestId("digs-left")).toHaveText("30");

  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/desktop.png` });
    await page.getByRole("button", { name: "Tiếng Việt" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${process.env.SHOTS}/mobile.png`, fullPage: true });
  }
  expect(problems).toEqual([]);
});
