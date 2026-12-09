// PaiBot: makes the screenshots of the docs from a running web app.
//
//   bun scripts/docs-screenshots/mock-model.ts &          # loopback model, see that file
//   bun scripts/docs-screenshots/shoot.ts                 # both languages, every shot
//   bun scripts/docs-screenshots/shoot.ts --lang de --only models-settings,routines-new
//
// Options: --base <web origin> (default http://127.0.0.1:15362, or DOCS_SHOTS_BASE),
// --mock <model origin> (default http://127.0.0.1:18362), --state <dir> for the saved sign-ins.
// CHROMIUM_PATH picks a Chromium binary when Playwright's own is not installed.
//
// The first run against an empty database signs the example accounts up through the form and
// connects the mock model in onboarding; those steps are shots too. Later runs sign in and only
// add example data that is missing. Images land in docs/assets/screenshots/<lang>/<slug>.webp.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { seed, signUp } from "./seed";
import type { Lang } from "./session";
import { freshPage, openSession, saveState, settle, signIn, stateFile } from "./session";
import type { ShotContext } from "./shots";
import { SHOTS } from "./shots";

const root = join(import.meta.dir, "..", "..");
const sharp = createRequire(join(root, "packages/ui-tokens/package.json"))(
  "sharp",
) as typeof import("sharp");

const { values } = parseArgs({
  options: {
    lang: { type: "string" },
    only: { type: "string" },
    base: { type: "string" },
    mock: { type: "string" },
    state: { type: "string" },
  },
});
const base = values.base ?? process.env.DOCS_SHOTS_BASE ?? "http://127.0.0.1:15362";
const mock = values.mock ?? "http://127.0.0.1:18362";
const stateDir = values.state ?? join(root, "node_modules/.cache/docs-screenshots");
const langs: Lang[] = values.lang ? [values.lang as Lang] : ["de", "en"];
const only = values.only ? new Set(values.only.split(",")) : null;

for (const url of [base, `${mock}/v1/models`]) {
  const ok = await fetch(url).then(
    (response) => response.ok,
    () => false,
  );
  if (!ok) throw new Error(`Not reachable: ${url}. Start the web app and the mock model first.`);
}

const failures: string[] = [];
for (const lang of langs) {
  await fetch(`${mock}/__lang`, { method: "POST", body: lang });
  const outDir = join(root, "docs/assets/screenshots", lang);
  mkdirSync(outDir, { recursive: true });
  const fresh = await openSession(base, lang);
  let session = fresh;
  const capture: ShotContext["capture"] = async (slug, options = {}) => {
    if (only && !only.has(slug)) return;
    await settle(session.page, options.wait ?? 700);
    const png = await session.page.screenshot({
      animations: "disabled",
      caret: "hide",
      clip: options.clip,
    });
    await sharp(png)
      .webp({ quality: 82, effort: 6 })
      .toFile(join(outDir, `${slug}.webp`));
    console.log(`${lang}/${slug}.webp`);
  };
  if (!(await signIn(session, base))) {
    await signUp(session, capture);
  }
  await saveState(session, stateDir);
  await session.browser.close();
  session = await openSession(base, lang, stateFile(stateDir, lang));
  const data = await seed(session);
  for (const shot of SHOTS) {
    if (only && !shot.slugs.some((slug) => only.has(slug))) continue;
    await session.page.close().catch(() => {});
    session.page = await freshPage(session.context);
    try {
      await shot.run({ ...session, session, data, capture, base });
    } catch (error) {
      failures.push(`${lang} ${shot.slugs.join(",")}: ${(error as Error).message.split("\n")[0]}`);
      await session.page.keyboard.press("Escape").catch(() => {});
    }
  }
  await saveState(session, stateDir);
  await session.browser.close();
}

if (failures.length) {
  console.error(`\n${failures.length} shot(s) failed:\n${failures.join("\n")}`);
  process.exit(1);
}
