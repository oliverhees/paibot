// PaiBot: checks every relative link in the German docs (docs/de-DE): the target file
// exists, the anchor exists among its headings, and a link to an English page is only left where
// no German page exists.
//
//   bun scripts/doku-de-links.ts pruefen
//
// Anchors follow the GitHub rule: lower case, spaces to "-", punctuation removed, umlauts kept,
// repeated headings get "-1", "-2".
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

export const DE_DIR = "docs/de-DE";

/** GitHub's heading slug. */
export function slug(heading: string): string {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** Anchors of a Markdown text, skipping code blocks. */
export function anchors(text: string): string[] {
  const seen = new Map<string, number>();
  const result: string[] = [];
  let fenced = false;
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = fenced ? null : /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const base = slug(match[1] ?? "");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    result.push(count === 0 ? base : `${base}-${count}`);
  }
  return result;
}

/** Relative Markdown link targets (without code) with their line number. */
export function links(text: string): { target: string; line: number; after: string }[] {
  const result: { target: string; line: number; after: string }[] = [];
  let fenced = false;
  text.split("\n").forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    const plain = line.replace(/`[^`]*`/g, (code) => " ".repeat(code.length));
    for (const m of plain.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1] ?? "";
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      result.push({ target, line: index + 1, after: plain.slice((m.index ?? 0) + m[0].length) });
    }
  });
  return result;
}

/** Problems of one German page, one message each. */
export function check(root: string, file: string): string[] {
  const text = readFileSync(join(root, file), "utf8");
  const problems: string[] = [];
  const own = anchors(text);
  for (const { target, line, after } of links(text)) {
    const [path = "", anchor] = target.split("#");
    const where = `${file}:${line}: ${target}`;
    const to = path === "" ? file : relative(root, resolve(root, dirname(file), path));
    if (path !== "" && !existsSync(join(root, to))) {
      problems.push(`${where}: Datei fehlt`);
      continue;
    }
    if (anchor !== undefined && to.endsWith(".md")) {
      const list = path === "" ? own : anchors(readFileSync(join(root, to), "utf8"));
      if (!list.includes(decodeURIComponent(anchor))) problems.push(`${where}: Anker fehlt`);
    }
    // The language link of a page points to its own English counterpart.
    const counterpart = file.slice(`${DE_DIR}/`.length) === to.slice("docs/".length);
    if (
      to.startsWith("docs/") &&
      !to.startsWith(`${DE_DIR}/`) &&
      to.endsWith(".md") &&
      !counterpart
    ) {
      const german = join(DE_DIR, to.slice("docs/".length));
      if (existsSync(join(root, german)))
        problems.push(`${where}: gibt es auf Deutsch (${german})`);
    }
    if (/^\s*\(englisch\)/.test(after) && !to.startsWith("docs/")) {
      problems.push(`${where}: „(englisch)“ an einem Link, der nicht auf eine Doku-Seite zeigt`);
    }
  }
  return problems;
}

/** Problems of all German pages. */
export function checkAll(root: string): string[] {
  return readdirSync(join(root, DE_DIR), { recursive: true })
    .map(String)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .flatMap((name) => check(root, `${DE_DIR}/${name}`));
}

if (import.meta.main) {
  if (process.argv[2] !== "pruefen") {
    console.error("Aufruf: bun scripts/doku-de-links.ts pruefen");
    process.exit(2);
  }
  const problems = checkAll(".");
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log("Alle Links in docs/de-DE stimmen.");
}
