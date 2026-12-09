// PaiBot: receipts in the activity log.
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  captureScreenshot,
  completeOnboarding,
  openUserSettings,
  signup,
} from "../helpers/helpers";

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

const valid = {
  state: "valid",
  receiptCount: 12,
  checkedAt: "2026-12-08T10:00:00.000Z",
  problem: null,
  canExport: true,
};

/** The receipt service sits behind the API, so the page's two calls are answered here. */
async function mockReceipts(page: Page, status: Record<string, unknown>) {
  await page.route("**/rpc/audit/receiptStatus", (route) =>
    route.fulfill({ json: { json: status } }),
  );
  await page.route("**/rpc/audit/receipted", (route) => {
    const { json } = route.request().postDataJSON() as { json: { eventIds: string[] } };
    // The newest event has no receipt yet (they follow up to a minute and a half later).
    return route.fulfill({ json: { json: { receiptedIds: json.eventIds.slice(1) } } });
  });
}

async function openLog(page: Page) {
  const settings = await openUserSettings(page, "organization");
  await settings
    .getByTestId("settings-header")
    .getByRole("button", { name: "Organization options" })
    .click();
  await page.getByRole("menuitem", { name: "Activity log" }).click();
  const log = settings.getByTestId("audit-log");
  await expect(log.getByRole("heading", { name: "Activity log" })).toBeVisible();
  return { settings, log };
}

test("the activity log shows the receipt verdict, ticks and the operator's export", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("paibot.uiLocale", "en"));
  await signup(page, `audit-receipts-${Date.now()}@paibot.test`, "password12", "Receipts Owner");
  await completeOnboarding(page);
  // Give the log a few events to tick.
  for (const name of ["First space", "Second space", "Third space"])
    await page.request.post("/rpc/spaces/create", { data: { json: { name } } });

  await mockReceipts(page, valid);
  const anchor = {
    format: "pb-anker",
    v: 1,
    seq: 12,
    hash: "sha256:00aa",
    start: "sha256:00bb",
    keyId: "key-1",
    publicKey: "cHVibGljLWtleQ",
  };
  await page.route("**/api/audit-receipts/export", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/x-ndjson",
        "content-disposition": 'attachment; filename="paibot-receipts-2026-12-08.jsonl"',
      },
      body: `${JSON.stringify({ format: "pb-belege-audit", v: 1, anchor })}\n`,
    }),
  );
  const { settings, log } = await openLog(page);

  // Valid chain: green verdict with count, ticks on all but the newest event.
  const verdict = log.getByTestId("audit-receipt-status");
  await expect(verdict).toContainText("Receipt chain valid");
  await expect(verdict).toContainText("12 receipts");
  const rows = log.getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(2);
  await expect(rows.first().getByTestId("audit-receipted")).toHaveCount(0);
  await expect(rows.nth(1).getByTestId("audit-receipted")).toBeVisible();
  await captureScreenshot(page, testInfo, "audit-receipts-valid");

  // The operator's export shows the anchor to keep.
  await log.getByRole("button", { name: "Export receipts" }).click();
  const shown = log.getByTestId("audit-receipt-anchor");
  await expect(shown).toContainText("away from the server");
  expect(JSON.parse((await shown.locator("code").textContent()) ?? "")).toEqual(anchor);
  await captureScreenshot(page, testInfo, "audit-receipts-anchor");

  // Someone who is not the operator gets the verdict and the ticks, but no export.
  await page.unroute("**/rpc/audit/receiptStatus");
  await mockReceipts(page, { ...valid, canExport: false });
  await log.getByRole("button", { name: "Back" }).click();
  await openLogAgain(page, settings);
  await expect(page.getByTestId("audit-receipt-status")).toContainText("Receipt chain valid");
  await expect(page.getByRole("button", { name: "Export receipts" })).toHaveCount(0);

  // Broken chain: red, at the receipt it broke at.
  await page.unroute("**/rpc/audit/receiptStatus");
  await mockReceipts(page, {
    ...valid,
    state: "broken",
    problem: { kind: "inhalt", receipt: 7 },
  });
  await page.getByTestId("audit-log").getByRole("button", { name: "Back" }).click();
  await openLogAgain(page, settings);
  await expect(page.getByTestId("audit-receipt-status")).toContainText(
    "Receipt chain broken at receipt 7",
  );
  await captureScreenshot(page, testInfo, "audit-receipts-broken");

  // Not set up: grey, with a link to the guide, and no tick anywhere.
  await page.unroute("**/rpc/audit/receiptStatus");
  await mockReceipts(page, {
    state: "not_configured",
    receiptCount: null,
    checkedAt: null,
    problem: null,
    canExport: false,
  });
  await page.getByTestId("audit-log").getByRole("button", { name: "Back" }).click();
  await openLogAgain(page, settings);
  const grey = page.getByTestId("audit-receipt-status");
  await expect(grey).toContainText("Receipts are not set up.");
  await expect(grey.getByRole("link")).toHaveAttribute(
    "href",
    "https://paibot.de/docs/audit-receipts/",
  );
  await expect(page.getByTestId("audit-receipted")).toHaveCount(0);
});

async function openLogAgain(page: Page, settings: ReturnType<Page["locator"]>) {
  await settings
    .getByTestId("settings-header")
    .getByRole("button", { name: "Organization options" })
    .click();
  await page.getByRole("menuitem", { name: "Activity log" }).click();
  await expect(page.getByTestId("audit-log")).toBeVisible();
}
