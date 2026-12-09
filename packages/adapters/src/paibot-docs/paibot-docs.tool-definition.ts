// PaiBot: tools that look things up in the docs shipped with PaiBot.
import type { ConnectorTool } from "@paibot/adapter-kit";
import { PAIBOT_DOCS_READ_TOOL, PAIBOT_DOCS_SEARCH_TOOL } from "@paibot/contracts";

const language = {
  type: "string",
  enum: ["de", "en"],
  description: "The question's language.",
};

export const paibotDocsTools: ConnectorTool[] = [
  {
    name: PAIBOT_DOCS_SEARCH_TOOL,
    description:
      "Search PaiBot's own docs (using it, settings, self-hosting). Returns sections with page title and path.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 200 },
        language,
      },
      required: ["query"],
      additionalProperties: false,
    },
    readOnly: true,
  },
  {
    name: PAIBOT_DOCS_READ_TOOL,
    description: "Read a whole PaiBot docs page by a path paibot_docs_search returned.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", minLength: 1, maxLength: 200 },
        offset: { type: "integer", minimum: 0, description: "nextOffset of the previous part." },
      },
      required: ["path"],
      additionalProperties: false,
    },
    readOnly: true,
  },
];
