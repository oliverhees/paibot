import { expect, test } from "@playwright/test";
import { captureScreenshot, completeOnboarding, signup } from "../helpers/helpers";

const SOURCE = `export default function Notes() {
  return <Page title="Garden notes" summary="Example notes, to show a page beside the chat.">
    <Section heading="This week">
      <Text>Water the beds on Tuesday and Friday.</Text>
      <ReplyButton label="Ask about mulch" reply="How much mulch do I need?" />
    </Section>
  </Page>;
}`;

async function openNotes(page: import("@playwright/test").Page) {
  const composer = page.getByRole("combobox", { name: /^Message/ });
  await composer.fill(
    `call save_page with ${JSON.stringify({ title: "Garden notes", source: SOURCE })}\nthen say Done.`,
  );
  await composer.press("Enter");
  const card = page.getByTestId("page-card");
  await expect(card).toHaveCount(1, { timeout: 30_000 });
  await card.getByRole("button", { name: "Open Garden notes" }).click();
}

test("a page opens beside the chat, keeps it usable, and can be widened or sent full screen", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signup(page, `page-panel-${Date.now()}@paibot.test`, "password12", "Panel Reader");
  await completeOnboarding(page);
  await openNotes(page);

  // Beside the chat, not over it: the panel and the chat's own transcript and composer are
  // all on screen at once, where the full-screen page would have covered them.
  const panel = page.getByTestId("page-panel");
  await expect(panel).toBeVisible();
  await expect(page.getByTestId("page-view")).toHaveCount(0);
  const transcript = page.getByTestId("transcript");
  await expect(transcript).toBeVisible();
  const composer = page.getByRole("combobox", { name: /^Message/ });
  await composer.fill("still typing with the page open");
  await expect(composer).toHaveValue("still typing with the page open");
  const chat = (await transcript.boundingBox())!;
  const beside = (await panel.boundingBox())!;
  expect(beside.x).toBeGreaterThanOrEqual(chat.x + chat.width - 1);
  await captureScreenshot(page, testInfo, "page-panel-beside-chat");

  // The edge between the chat and the panel drags the panel wider.
  const handle = page.getByRole("separator", { name: "Resize panel" });
  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(beside.x - 160, beside.y + beside.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(async () => (await panel.boundingBox())!.width)
    .toBeGreaterThan(beside.width + 100);
  await expect(composer).toBeVisible();

  // Full screen is a button away, and the page is over the chat from there on.
  await page.getByRole("button", { name: "Open full screen" }).click();
  await expect(page.getByTestId("page-view")).toBeVisible();
  await expect(panel).toHaveCount(0);
  await captureScreenshot(page, testInfo, "page-panel-full-screen");

  // Full screen is a step in the page's own history, so Back brings the page back beside the chat.
  await page.goBack();
  await expect(panel).toBeVisible();
  await expect(page.getByTestId("page-view")).toHaveCount(0);
});

test("a window too narrow for a chat and a panel shows the page full screen", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await signup(page, `page-narrow-${Date.now()}@paibot.test`, "password12", "Narrow Reader");
  await completeOnboarding(page);
  await openNotes(page);

  await expect(page.getByTestId("page-view")).toBeVisible();
  await expect(page.getByTestId("page-panel")).toHaveCount(0);
  await captureScreenshot(page, testInfo, "page-panel-narrow-full-screen");
});
