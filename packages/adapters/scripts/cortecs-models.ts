// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
//
// Writes the bundled Cortecs model list from the provider's public model list:
//
//   bun packages/adapters/scripts/cortecs-models.ts            fetch and rewrite models.json
//   bun packages/adapters/scripts/cortecs-models.ts --check    fetch and fail when models.json is out of date
//
// Only models that support tool calls are kept, because an agent run needs them. Prices come
// from `?currency=USD` and are per million tokens. They are the cheapest provider's price, so
// they only estimate: the real cost of a call comes from the response (see pi-usage.ts).
//
// The list is data from the network and is checked with a Zod schema before it reaches the
// checked-in file (id characters, size limits, price limits). The schema is in model-list.ts next
// to the list, because the package reads models.json with the same one at startup.
import { readFileSync, writeFileSync } from "node:fs";
import { parseModelList } from "../src/providers/model/cortecs/model-list.ts";

const LIST_URL = "https://api.cortecs.ai/v1/models?currency=USD";
export const OUTPUT = new URL("../src/providers/model/cortecs/models.json", import.meta.url);

/** Models a run can use, in a stable order. A listed model that does not parse is left out. */
export function bundledModels(body: unknown) {
  return parseModelList(body).models;
}

if (import.meta.main) {
  // A redirect would hand the list to another host: refuse it.
  const response = await fetch(LIST_URL, {
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Cortecs model list answered ${response.status}`);
  const { models, rejected } = parseModelList(await response.json());
  if (rejected > 0)
    process.stderr.write(
      `${rejected} listed entries did not match the shape and were left out` + "\n",
    );
  const text = `${JSON.stringify(models, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    // Prices move daily, so this only reports; it is not a test.
    const same = readFileSync(OUTPUT, "utf8") === text;
    process.stdout.write(
      `${same ? "models.json is current" : "models.json differs from the live list"}\n`,
    );
    process.exit(same ? 0 : 1);
  }
  writeFileSync(OUTPUT, text);
  process.stdout.write(`wrote ${models.length} models\n`);
}
