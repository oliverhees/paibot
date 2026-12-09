// PaiBot: runs the docs lookup tools.
import { PAIBOT_DOCS_READ_TOOL, PAIBOT_DOCS_SEARCH_TOOL } from "@paibot/contracts";
import { z } from "zod";
import type { ToolHandlers } from "../runs/tools/run-tool-gate.js";
import type { DocsIndex } from "./paibot-docs-index.js";
import { bundledDocsIndex, guessLanguage, readDocsPage, searchDocs } from "./paibot-docs-index.js";

const SearchArgs = z.object({
  query: z.string().trim().max(200),
  language: z.enum(["de", "en"]).optional(),
});
const ReadArgs = z.object({
  path: z.string().max(200),
  offset: z.number().int().min(0).optional(),
});

const NOT_INSTALLED = { error: "PaiBot's docs are not installed on this server." };

/** The other language answers when the question's own has nothing, so a page is never missed. */
export function searchDocsTool(index: DocsIndex, args: unknown) {
  const parsed = SearchArgs.safeParse(args);
  if (!parsed.success || !parsed.data.query) return { error: "Give words to search for." };
  const { query } = parsed.data;
  const language = parsed.data.language ?? guessLanguage(query);
  const results = searchDocs(index, query, language);
  if (results.length) return { results };
  const other = searchDocs(index, query, language === "de" ? "en" : "de");
  return other.length ? { results: other } : { results: [], hint: "Try other words." };
}

export function readDocsTool(index: DocsIndex, args: unknown) {
  const parsed = ReadArgs.safeParse(args);
  if (!parsed.success) return { error: "Give a path from paibot_docs_search." };
  return readDocsPage(index, parsed.data.path, parsed.data.offset);
}

export const paibotDocsToolHandlers: ToolHandlers = {
  [PAIBOT_DOCS_SEARCH_TOOL]: async (_ctx, call) => {
    const index = await bundledDocsIndex();
    return call.finish(index ? searchDocsTool(index, call.args) : NOT_INSTALLED);
  },
  [PAIBOT_DOCS_READ_TOOL]: async (_ctx, call) => {
    const index = await bundledDocsIndex();
    return call.finish(index ? readDocsTool(index, call.args) : NOT_INSTALLED);
  },
};
