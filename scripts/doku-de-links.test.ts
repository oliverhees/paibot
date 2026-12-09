// PaiBot: tests for scripts/doku-de-links.ts. Run with `bun test scripts/doku-de-links.test.ts`.
import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { anchors, check, checkAll, slug } from "./doku-de-links.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "doku-de-"));
  roots.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

test("slug keeps umlauts, drops punctuation, numbers repeated headings, skips code", () => {
  expect(slug("Größe: Ein „Test“ (kurz)")).toBe("größe-ein-test-kurz");
  expect(anchors("# A\n## B\n## B\n```\n# nicht\n```\n")).toEqual(["a", "b", "b-1"]);
});

test("finds missing file, missing anchor and an English link where German exists", () => {
  const root = tree({
    "docs/de-DE/a.md": [
      "# A",
      "[ok](b.md#zwei) [kein Anker](b.md#drei) [fehlt](nix.md) [selbst](#a)",
      "[englisch](../b.md) [noch englisch](../c.md) (englisch) [extern](https://x.example/y.md)",
      "`[Code](weg.md)`",
    ].join("\n"),
    "docs/de-DE/b.md": "# B\n## Zwei\n",
    "docs/b.md": "# B\n",
    "docs/c.md": "# C\n",
  });
  expect(check(root, "docs/de-DE/a.md")).toEqual([
    "docs/de-DE/a.md:2: b.md#drei: Anker fehlt",
    "docs/de-DE/a.md:2: nix.md: Datei fehlt",
    "docs/de-DE/a.md:3: ../b.md: gibt es auf Deutsch (docs/de-DE/b.md)",
  ]);
  expect(checkAll(root)).toHaveLength(3);
});

test("allows the language link to the page's own English counterpart", () => {
  const root = tree({
    "docs/de-DE/a.md": "# A\n\n[English](../a.md) [B](../b.md)\n",
    "docs/de-DE/b.md": "# B\n",
    "docs/a.md": "# A\n",
    "docs/b.md": "# B\n",
  });
  expect(check(root, "docs/de-DE/a.md")).toEqual([
    "docs/de-DE/a.md:3: ../b.md: gibt es auf Deutsch (docs/de-DE/b.md)",
  ]);
});
