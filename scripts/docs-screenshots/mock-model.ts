// PaiBot: a loopback OpenAI-compatible model for the docs screenshots.
// It answers every chat with a fixed, harmless reply in the language of the last user message,
// so screenshots show real chat turns without a model key.
//
//   bun scripts/docs-screenshots/mock-model.ts            # listens on 127.0.0.1:18362
//   MOCK_MODEL_PORT=18400 bun scripts/docs-screenshots/mock-model.ts

const port = Number(process.env.MOCK_MODEL_PORT ?? 18362);
const MODEL_ID = "doku-beispiel";

type ChatMessage = {
  role: string;
  content?: unknown;
  tool_calls?: { function?: { name?: string; arguments?: string } }[];
};

// Example sentences that make the model call one of the app's tools, so chat cards (tool
// activity, approvals, connect cards, messages between bots) appear in the screenshots.
const TOOL_CALLS: { match: RegExp; tool: string; args: (said: string) => unknown }[] = [
  {
    match: /merk dir|remember that/i,
    tool: "remember",
    args: (said) => ({
      operations: [
        { action: "add", content: said.replace(/^.*?(merk dir|remember that):?\s*/i, "") },
      ],
    }),
  },
  {
    match: /such im web|search the web/i,
    tool: "web_search",
    args: (said) => ({ query: said.replace(/^.*?(such im web nach|search the web for)\s*/i, "") }),
  },
  {
    match: /frag (das )?postfach|ask (the )?inbox/i,
    tool: "message_bot",
    args: (said) => ({
      confirm_name: /frag/i.test(said) ? "Postfach" : "Inbox",
      message: /frag/i.test(said)
        ? "Gibt es heute dringende Mails?"
        : "Are there any urgent emails today?",
      intent: "question",
    }),
  },
  {
    // Changing another bot's model always needs the owner's approval, so it shows an approval card.
    match: /modell (vom|des) postfach|model of the inbox/i,
    tool: "set_child_bot_model",
    args: (said) => ({ bot_name: /postfach/i.test(said) ? "Postfach" : "Inbox", model: MODEL_ID }),
  },
  {
    match: /verbinde gmail|connect gmail/i,
    tool: "connect_app",
    args: () => ({ app: "gmail" }),
  },
];

function text(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content
      .map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : ""))
      .join(" ");
  return "";
}

const GERMAN = /\b(der|die|das|und|ich|du|bitte|mir|mein|heute|morgen|was|wie|eine?n?)\b|[äöüß]/i;

const REPLIES: { match: RegExp; de: string; en: string }[] = [
  {
    match: /postfach|inbox|mail/i,
    de: "Im Postfach liegen drei neue Mails. Zwei sind Newsletter, eine ist eine Terminanfrage von Sam Muster für Donnerstag. Soll ich zusagen?",
    en: "There are three new emails. Two are newsletters, one is a meeting request from Sam Example for Thursday. Should I accept it?",
  },
  {
    match: /morgen|morning|überblick|briefing|tag|day/i,
    de: "Guten Morgen! Heute stehen zwei Termine an: 10:00 Team-Runde, 14:30 Kundengespräch. Wetter: 12 °C, später Regen. Offene Aufgabe: Angebot für Beispiel GmbH fertigstellen.",
    en: "Good morning! You have two meetings today: 10:00 team sync, 14:30 customer call. Weather: 12 °C, rain later. Open task: finish the quote for Example Ltd.",
  },
  {
    match: /merk|remember|erinner/i,
    de: "Gemerkt: Du trinkst morgens lieber Tee als Kaffee.",
    en: "Noted: you prefer tea to coffee in the morning.",
  },
];

// The screenshot script sets the language of the account it is driving (POST /__lang de|en).
let language: "de" | "en" | null = null;

function reply(messages: ChatMessage[]): string {
  const last = [...messages].reverse().find((message) => message.role === "user");
  const said = text(last?.content);
  if (process.env.MOCK_MODEL_DEBUG) console.log("user:", said.slice(0, 400).replace(/\s+/g, " "));
  const german = language ? language === "de" : GERMAN.test(said);
  const found = REPLIES.find((entry) => entry.match.test(said));
  if (found) return german ? found.de : found.en;
  return german
    ? "Gern. Ich kümmere mich darum und melde mich, sobald es fertig ist."
    : "Sure. I'll take care of it and let you know when it's done.";
}

/** The tool call the last user message asks for, unless its result has come back already.
 * A tool left out of the list is reached the way the app offers it: find_tool, then use_tool. */
function toolCall(messages: ChatMessage[], tools: string[]) {
  const last = messages.at(-1);
  if (!last) return null;
  const said = text([...messages].reverse().find((message) => message.role === "user")?.content);
  if (last.role === "tool") {
    const asked = [...messages].reverse().find((message) => message.tool_calls?.length)
      ?.tool_calls?.[0]?.function;
    if (asked?.name !== "find_tool" || !tools.includes("use_tool")) return null;
    const wanted = (JSON.parse(asked.arguments ?? "{}") as { names?: string[] }).names?.[0];
    const found = TOOL_CALLS.find((entry) => entry.tool === wanted);
    if (!found) return null;
    return {
      name: "use_tool",
      arguments: JSON.stringify({ name: found.tool, arguments: found.args(said) }),
    };
  }
  if (last.role !== "user") return null;
  const found = TOOL_CALLS.find((entry) => entry.match.test(said));
  if (!found) return null;
  if (tools.includes(found.tool))
    return { name: found.tool, arguments: JSON.stringify(found.args(said)) };
  if (tools.includes("find_tool"))
    return { name: "find_tool", arguments: JSON.stringify({ names: [found.tool] }) };
  return null;
}

function sse(chunks: unknown[]): Response {
  const body = `${chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("")}data: [DONE]\n\n`;
  return new Response(body, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-store" },
  });
}

Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/__lang" && request.method === "POST") {
      const wanted = (await request.text()).trim();
      language = wanted === "de" || wanted === "en" ? wanted : null;
      return new Response(language ?? "auto");
    }
    if (url.pathname.endsWith("/models")) {
      return Response.json({
        object: "list",
        data: [{ id: MODEL_ID, object: "model", created: 0, owned_by: "doku" }],
      });
    }
    if (url.pathname.endsWith("/chat/completions") && request.method === "POST") {
      const body = (await request.json()) as {
        messages?: ChatMessage[];
        stream?: boolean;
        tools?: { function?: { name?: string } }[];
      };
      if (process.env.MOCK_MODEL_DEBUG)
        console.log("tools:", (body.tools ?? []).map((tool) => tool.function?.name).join(" "));
      const call = toolCall(
        body.messages ?? [],
        (body.tools ?? []).map((tool) => tool.function?.name ?? ""),
      );
      const afterTool = body.messages?.at(-1)?.role === "tool";
      const content = afterTool
        ? language === "en"
          ? "Done."
          : "Erledigt."
        : reply(body.messages ?? []);
      // A run the screenshots need to fail, to show the error and its troubleshooting link.
      if (JSON.stringify(body.messages ?? []).includes("#doku-fehler"))
        return Response.json(
          { error: { message: "mock model: requested failure" } },
          { status: 500 },
        );
      const id = `chatcmpl-doku-${Date.now()}`;
      const usage = { prompt_tokens: 100, completion_tokens: 40, total_tokens: 140 };
      if (!body.stream && !call) {
        return Response.json({
          id,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: MODEL_ID,
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage,
        });
      }
      const base = { id, object: "chat.completion.chunk", created: 0, model: MODEL_ID };
      if (call) {
        const toolCallId = `call_doku_${Date.now()}`;
        if (!body.stream) {
          return Response.json({
            id,
            object: "chat.completion",
            created: 0,
            model: MODEL_ID,
            choices: [
              {
                index: 0,
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [{ id: toolCallId, type: "function", function: call }],
                },
                finish_reason: "tool_calls",
              },
            ],
            usage,
          });
        }
        return sse([
          {
            ...base,
            choices: [
              {
                index: 0,
                delta: {
                  role: "assistant",
                  tool_calls: [{ index: 0, id: toolCallId, type: "function", function: call }],
                },
              },
            ],
          },
          { ...base, choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] },
          { ...base, choices: [], usage },
        ]);
      }
      return sse([
        { ...base, choices: [{ index: 0, delta: { role: "assistant", content } }] },
        { ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
        { ...base, choices: [], usage },
      ]);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(`mock model on http://127.0.0.1:${port}/v1 (model ${MODEL_ID})`);
