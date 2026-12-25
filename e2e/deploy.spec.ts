import { expect, test } from "@playwright/test";
import { getAddress, parseAbi, type Address } from "viem";
import { chainClient, connect, done, injectWallet, newWallet } from "./helpers";

const pair = parseAbi(["function launcherFactory() view returns (address)", "function vaultFactory() view returns (address)"]);

test("deploying from the browser survives an interruption", async ({ page }) => {
  const me = await newWallet();
  await injectWallet(page, me);
  await page.goto("/deploy");
  await connect(page);

  // Say no to the third signature, then send something else, so the planned address is lost.
  await page.getByTestId("deploy").click();
  await expect(page.getByTestId("tx-status")).toContainText("Contract 2 of 3", { timeout: 60_000 });
  await page.evaluate(() => ((window as any).testWallet.reject = true));
  await expect(page.getByTestId("tx-status")).toContainText("You rejected", { timeout: 60_000 });
  await page.evaluate(
    (me) => (window as any).ethereum.request({ method: "anvil_setNonce", params: [me, "0x9"] }), me,
  );
  await page.evaluate(() => ((window as any).testWallet.reject = false));
  await page.reload();
  await page.getByTestId("deploy").click();
  await done(page, "All three contracts are live");

  const text = await page.getByTestId("settings").innerText();
  const [launcherFactory, vaultFactory] = text.match(/0x[0-9a-fA-F]{40}/g)!.map((a) => getAddress(a)) as Address[];
  expect(text).toMatch(/MAP_SECRET=[0-9a-f]{64}$/);
  await page.reload(); // the secret is never shown again, and never replaced by a different one
  await expect(page.getByTestId("settings")).toContainText(launcherFactory, { ignoreCase: true });
  await expect(page.getByTestId("settings")).not.toContainText("MAP_SECRET");
  expect(await chainClient.readContract({ address: vaultFactory, abi: pair, functionName: "launcherFactory" })).toBe(launcherFactory);
  expect(await chainClient.readContract({ address: launcherFactory, abi: pair, functionName: "vaultFactory" })).toBe(vaultFactory);
});
