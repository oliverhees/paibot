// PaiBot: docs lookup tools.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PAIBOT_DOCS_TOOL_NAMES } from "@paibot/contracts";
import {
  outsideRunToolRequiresApproval,
  toolRequiresApproval,
  toolResultTaintsRun,
} from "@paibot/core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { READ_ONLY_AGENT_TOOLS } from "../runs/tools/run-tool-selection.js";
import { builtinAgentTools } from "../tools/builtin.tool-definition.js";
import type { DocsIndex } from "./paibot-docs-index.js";
import { findDocsDir, loadDocsIndex } from "./paibot-docs-index.js";
import { readDocsTool, searchDocsTool } from "./paibot-docs-tools.js";

const firstHit = (found: ReturnType<typeof searchDocsTool>) =>
  "results" in found ? found.results?.[0] : undefined;

describe("bundled docs", () => {
  let index: DocsIndex;
  beforeAll(async () => {
    const dir = await findDocsDir();
    if (!dir) throw new Error("docs/ not found above the source");
    index = await loadDocsIndex(dir);
  });

  it("finds a German page for a German question", () => {
    const found = searchDocsTool(index, { query: "Wie stelle ich Freigaben ein?" });
    expect(firstHit(found)).toMatchObject({ path: "docs/de-DE/approvals.md", title: "Freigaben" });
  });

  it("finds an English page for an English question", () => {
    const found = searchDocsTool(index, { query: "How do I back up my server?", language: "en" });
    expect(firstHit(found)).toMatchObject({ path: "docs/self-host-backups.md" });
  });

  it("asks for words when the query is empty", () => {
    expect(searchDocsTool(index, { query: "   " })).toEqual({ error: "Give words to search for." });
  });

  it("reads only indexed pages under docs/", () => {
    expect(readDocsTool(index, { path: "docs/de-DE/approvals.md" })).toMatchObject({
      title: "Freigaben",
    });
    for (const outside of [
      "../fork/README.md",
      "docs/../AGENTS.md",
      "/etc/passwd",
      "fork/README.md",
    ])
      expect(readDocsTool(index, { path: outside })).toHaveProperty("error");
    expect([...index.pages.keys()].every((page) => page.startsWith("docs/"))).toBe(true);
  });
});

describe("docs folder", () => {
  let root: string | undefined;
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
  });

  it("skips links that lead out of docs/", async () => {
    root = mkdtempSync(path.join(tmpdir(), "paibot-docs-"));
    const docs = path.join(root, "docs");
    mkdirSync(path.join(docs, "de-DE"), { recursive: true });
    writeFileSync(path.join(root, "secret.md"), "# Secret\n\ntoken");
    writeFileSync(path.join(docs, "README.md"), "# Docs\n\nhello");
    writeFileSync(path.join(docs, "de-DE", "README.md"), "# Doku\n\nhallo");
    symlinkSync(path.join(root, "secret.md"), path.join(docs, "leak.md"));

    const local = await loadDocsIndex(docs);
    expect([...local.pages.keys()].sort()).toEqual(["docs/README.md", "docs/de-DE/README.md"]);
    expect(readDocsTool(local, { path: "docs/leak.md" })).toHaveProperty("error");
  });

  it("returns a long page in parts", async () => {
    root = mkdtempSync(path.join(tmpdir(), "paibot-docs-"));
    const docs = path.join(root, "docs");
    mkdirSync(path.join(docs, "de-DE"), { recursive: true });
    writeFileSync(path.join(docs, "README.md"), `# Long\n\n${"word ".repeat(7_000)}`);
    writeFileSync(path.join(docs, "de-DE", "README.md"), "# Doku");

    const local = await loadDocsIndex(docs);
    const first = readDocsTool(local, { path: "docs/README.md" });
    expect(first).toHaveProperty("nextOffset");
    const rest = readDocsTool(local, {
      path: "docs/README.md",
      offset: (first as { nextOffset: number }).nextOffset,
    });
    expect(rest).not.toHaveProperty("nextOffset");
  });
});

it("registers the docs tools as built-in reads that need no approval", () => {
  const names = builtinAgentTools.map((tool) => tool.name);
  for (const name of PAIBOT_DOCS_TOOL_NAMES) {
    expect(names).toContain(name);
    expect(READ_ONLY_AGENT_TOOLS.has(name)).toBe(true);
    expect(toolRequiresApproval(name, false)).toBe(false);
    expect(outsideRunToolRequiresApproval("webhook", name)).toBe(false);
    expect(toolResultTaintsRun(name)).toBe(false);
  }
});
