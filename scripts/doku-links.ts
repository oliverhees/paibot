// PaiBot: checks every relative link and image in the English and German docs:
// the target file exists and, for a page, the anchor exists among its headings. The German-only
// rules (link the German page where one exists) stay in scripts/doku-de-links.ts.
//
//   bun scripts/doku-links.ts pruefen
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { anchors } from "./doku-de-links.ts";

const SKIPPED = /^docs\/(ko-KR|zh-CN|th-TH|examples)\//;

/** Relative link and image targets outside code, with their line number. */
export function targets(text: string): { target: string; line: number }[] {
  const result: { target: string; line: number }[] = [];
  let fenced = false;
  text.split("\n").forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    const plain = line.replace(/`[^`]*`/g, (code) => " ".repeat(code.length));
    const found = [
      ...plain.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g),
      ...plain.matchAll(/<img\s[^>]*src="([^"]+)"/g),
    ];
    for (const m of found) {
      const target = m[1] ?? "";
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("/")) continue;
      result.push({ target, line: index + 1 });
    }
  });
  return result;
}

export function check(root: string, file: string): string[] {
  const text = readFileSync(join(root, file), "utf8");
  const problems: string[] = [];
  for (const { target, line } of targets(text)) {
    const [path = "", anchor] = target.split("#");
    const where = `${file}:${line}: ${target}`;
    const to = path === "" ? file : relative(root, resolve(root, dirname(file), decodeURI(path)));
    if (!existsSync(join(root, to))) {
      problems.push(`${where}: Datei fehlt`);
      continue;
    }
    if (anchor !== undefined && to.endsWith(".md")) {
      const list = anchors(path === "" ? text : readFileSync(join(root, to), "utf8"));
      if (!list.includes(decodeURIComponent(anchor))) problems.push(`${where}: Anker fehlt`);
    }
  }
  return problems;
}

export function checkAll(root: string): string[] {
  return readdirSync(join(root, "docs"), { recursive: true })
    .map((name) => `docs/${String(name)}`)
    .filter((name) => name.endsWith(".md") && !SKIPPED.test(name))
    .sort()
    .flatMap((name) => check(root, name));
}

if (import.meta.main) {
  if (process.argv[2] !== "pruefen") {
    console.error("Aufruf: bun scripts/doku-links.ts pruefen");
    process.exit(2);
  }
  const problems = checkAll(".");
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log("Alle Links und Bilder in docs (Englisch und Deutsch) stimmen.");
}
