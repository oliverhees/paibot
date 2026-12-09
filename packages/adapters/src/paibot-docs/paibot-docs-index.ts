// PaiBot: search over the docs that ship with PaiBot.
import type { Dirent } from "node:fs";
import { access, readdir, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type DocsLanguage = "de" | "en";

export type DocsPage = {
  /** Repository path, e.g. `docs/de-DE/approvals.md`: what the bot cites and passes to read. */
  path: string;
  language: DocsLanguage;
  title: string;
  content: string;
  /** Listed under the README's developer section: about the code, not about using PaiBot. */
  developer?: boolean;
};

type Section = {
  page: DocsPage;
  heading: string;
  text: string;
  terms: Map<string, number>;
  length: number;
};

export type DocsIndex = {
  pages: ReadonlyMap<string, DocsPage>;
  sections: readonly Section[];
  documentFrequency: ReadonlyMap<string, number>;
  averageLength: number;
};

export type DocsHit = { title: string; heading: string; path: string; excerpt: string };

const GERMAN_DIR = "de-DE";
/** Other translations are partial; their folders are named like `th-TH`. */
const LOCALE_DIR = /^[a-z]{2}-[A-Z]{2}$/;
const MAX_PAGE_BYTES = 200_000;
const EXCERPT_CHARS = 1_200;
const SEARCH_RESULT_LIMIT = 5;
const READ_CHUNK_CHARS = 24_000;

const TITLE_WEIGHT = 3;
const DEVELOPER_PAGE_FACTOR = 0.5;
const DEVELOPER_SECTION = /^##\s+(Developers|Für Entwickler)\s*$/m;
const HEADING_WEIGHT = 2;
const BM25_K1 = 1.2;
const BM25_B = 0.75;
/** Cutting words to this length matches German and English inflections (Freigabe, Freigaben). */
const STEM_LENGTH = 6;

const GERMAN_HINT =
  /[äöüß]|\b(wie|was|wo|warum|ich|mein|meine|kann|der|die|das|und|nicht|ein|eine|einen|ist|mit|für|auf|bei|einstellen|einrichten)\b/i;

/** The question's language, when the caller did not say. */
export function guessLanguage(text: string): DocsLanguage {
  return GERMAN_HINT.test(text) ? "de" : "en";
}

const STOPWORDS = new Set(
  (
    "a an and are as at be by can do does for from how i in is it me my of on or so the this " +
    "that to was what when where which why with you your " +
    "ab als am an auch auf aus bei bin da dann das dem den der des die du ein eine einem einen " +
    "er es für hat ich ihr im in ist kann man mein meine meinem meinen meiner mich mir mit nicht noch nur ob " +
    "oder sich sie sind so um und von was wenn wie wir wird wo zu über"
  ).split(" "),
);

function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (word) => word.length > 1 && !STOPWORDS.has(word),
  );
}

function terms(text: string): string[] {
  return words(text).map((word) => word.slice(0, STEM_LENGTH));
}

/** Also joins neighbouring words, so "back up" finds "backups" and "Chat Apps" finds "Chat-Apps". */
function queryTerms(query: string): string[] {
  const list = words(query);
  const joined = list.slice(1).map((word, i) => `${list[i]}${word}`);
  return [...new Set([...list, ...joined].map((word) => word.slice(0, STEM_LENGTH)))];
}

function count(into: Map<string, number>, text: string, weight: number) {
  for (const term of terms(text)) into.set(term, (into.get(term) ?? 0) + weight);
}

/** Comments hold translation and fork notes; images and badges carry no answer. */
function readable(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitSections(page: DocsPage): Section[] {
  const sections: Section[] = [];
  let heading = "";
  let lines: string[] = [];
  let fenced = false;
  const flush = () => {
    const text = lines.join("\n").trim();
    if (text || heading) {
      const termCounts = new Map<string, number>();
      count(termCounts, page.title, TITLE_WEIGHT);
      count(termCounts, heading, HEADING_WEIGHT);
      count(termCounts, text, 1);
      let length = 0;
      for (const value of termCounts.values()) length += value;
      sections.push({ page, heading, text, terms: termCounts, length });
    }
    lines = [];
  };
  for (const line of page.content.split("\n")) {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    const match = fenced ? null : /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match?.[1] && match[2]) {
      flush();
      heading = match[1] === "#" ? "" : match[2];
      continue;
    }
    lines.push(line);
  }
  flush();
  return sections;
}

export function buildDocsIndex(pages: readonly DocsPage[]): DocsIndex {
  const sections = pages.flatMap(splitSections);
  const documentFrequency = new Map<string, number>();
  let total = 0;
  for (const section of sections) {
    total += section.length;
    for (const term of section.terms.keys())
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
  }
  return {
    pages: new Map(pages.map((page) => [page.path, page])),
    sections,
    documentFrequency,
    averageLength: sections.length ? total / sections.length : 1,
  };
}

function excerpt(text: string): string {
  if (text.length <= EXCERPT_CHARS) return text;
  const cut = text.lastIndexOf("\n", EXCERPT_CHARS);
  return `${text.slice(0, cut > EXCERPT_CHARS / 2 ? cut : EXCERPT_CHARS).trimEnd()}\n…`;
}

/** BM25 over sections of one language; the best section per page, best pages first. */
export function searchDocs(
  index: DocsIndex,
  query: string,
  language: DocsLanguage,
  limit = SEARCH_RESULT_LIMIT,
): DocsHit[] {
  const wanted = queryTerms(query);
  if (!wanted.length) return [];
  // The README pages only list the other pages; they would win every search.
  const candidates = index.sections.filter(
    (section) => section.page.language === language && !section.page.path.endsWith("/README.md"),
  );
  const total = index.sections.length;
  const best = new Map<string, { section: Section; score: number }>();
  for (const section of candidates) {
    let score = 0;
    for (const term of wanted) {
      const frequency = section.terms.get(term);
      if (!frequency) continue;
      const containing = index.documentFrequency.get(term) ?? 0;
      const idf = Math.log(1 + (total - containing + 0.5) / (containing + 0.5));
      score +=
        (idf * frequency * (BM25_K1 + 1)) /
        (frequency + BM25_K1 * (1 - BM25_B + (BM25_B * section.length) / index.averageLength));
    }
    if (section.page.developer) score *= DEVELOPER_PAGE_FACTOR;
    if (score <= 0) continue;
    const current = best.get(section.page.path);
    if (!current || score > current.score) best.set(section.page.path, { section, score });
  }
  return [...best.values()]
    .sort((a, b) => b.score - a.score || a.section.page.path.localeCompare(b.section.page.path))
    .slice(0, limit)
    .map(({ section }) => ({
      title: section.page.title,
      heading: section.heading,
      path: section.page.path,
      excerpt: excerpt(section.text),
    }));
}

/** A page by the path search returned, in chunks so one answer stays small. */
export function readDocsPage(
  index: DocsIndex,
  requested: string,
  offset = 0,
): { title: string; path: string; content: string; nextOffset?: number } | { error: string } {
  const normalized = requested.trim().replace(/^\.?\//, "");
  if (normalized.split(/[\\/]/).includes("..") || path.isAbsolute(requested.trim())) {
    return { error: "Only pages from paibot_docs_search can be read." };
  }
  const page = index.pages.get(normalized) ?? index.pages.get(`docs/${normalized}`);
  if (!page) return { error: "No such docs page. Use a path from paibot_docs_search." };
  const start = Math.max(0, Math.floor(offset));
  const end = start + READ_CHUNK_CHARS;
  return {
    title: page.title,
    path: page.path,
    content: page.content.slice(start, end),
    ...(end < page.content.length && { nextOffset: end }),
  };
}

function isInside(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/** Markdown files below `dir`, never following a link and never leaving `root`. */
async function markdownFiles(root: string, dir: string, skip: (entry: Dirent) => boolean) {
  const found: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isSymbolicLink() || skip(entry)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await markdownFiles(root, full, skip)));
    else if (entry.isFile() && entry.name.endsWith(".md") && isInside(root, await realpath(full)))
      found.push(full);
  }
  return found;
}

/** Repository paths of the pages a README lists under its developer heading. */
function developerPages(readme: string, readmePath: string, repo: string): Set<string> {
  const start = DEVELOPER_SECTION.exec(readme)?.index;
  if (start === undefined) return new Set();
  const links = readme.slice(start).matchAll(/\]\(([^)#\s]+\.md)\)/g);
  return new Set(
    [...links].map(([, target]) =>
      path
        .relative(repo, path.resolve(path.dirname(readmePath), target ?? ""))
        .split(path.sep)
        .join("/"),
    ),
  );
}

async function loadPages(docsDir: string): Promise<DocsPage[]> {
  const root = await realpath(docsDir);
  const repo = path.dirname(root);
  const german = path.join(root, GERMAN_DIR);
  const english = await markdownFiles(
    root,
    root,
    (entry) => entry.isDirectory() && LOCALE_DIR.test(entry.name),
  );
  const germanFiles = await markdownFiles(root, german, () => false);
  const pages: DocsPage[] = [];
  for (const [files, language] of [
    [english, "en"],
    [germanFiles, "de"],
  ] as const) {
    for (const file of files) {
      const raw = await readFile(file, "utf8");
      if (raw.length > MAX_PAGE_BYTES) continue;
      const content = readable(raw);
      const relative = path.relative(repo, file).split(path.sep).join("/");
      const title = /^#\s+(.+)$/m.exec(content)?.[1]?.trim() ?? relative;
      pages.push({ path: relative, language, title, content });
    }
  }
  const readmes = pages.filter((page) => page.path.endsWith("/README.md"));
  const developer = new Set(
    readmes.flatMap((readme) => [
      ...developerPages(readme.content, path.join(repo, readme.path), repo),
    ]),
  );
  return pages.map((page) => (developer.has(page.path) ? { ...page, developer: true } : page));
}

/** The repository's `docs/` folder (with its German pages): above the source in development, `/app/docs` in the image. */
export async function findDocsDir(start = path.dirname(fileURLToPath(import.meta.url))) {
  for (let dir = start; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, "docs");
    const found = await access(path.join(candidate, GERMAN_DIR, "README.md")).then(
      () => true,
      () => false,
    );
    if (found) return candidate;
    if (path.dirname(dir) === dir) return undefined;
  }
}

export async function loadDocsIndex(docsDir: string): Promise<DocsIndex> {
  return buildDocsIndex(await loadPages(docsDir));
}

let cached: Promise<DocsIndex | undefined> | undefined;

/** Built once per process on first use; undefined when this installation ships no docs. */
export function bundledDocsIndex(): Promise<DocsIndex | undefined> {
  cached ??= findDocsDir()
    .then((dir) => (dir ? loadDocsIndex(dir) : undefined))
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}
