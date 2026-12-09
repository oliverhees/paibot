// PaiBot: Die Freigabe-Karten der Flotten-Werkzeuge (Bot-Modell ändern, Gruppen, Zeitplan,
// Anweisungen ersetzen) bekommen ihren Text vom Server auf Englisch. Hier wird er beim Anzeigen
// in die Sprache der Oberfläche übersetzt. Erkannt wird nur der genaue Wortlaut des Servers
// (packages/adapters/src/tools/fleet-tools.ts); alles andere bleibt unverändert.
import { ph, plural, t } from "@lingui/core/macro";
import type { ThinkingLevel } from "@paibot/contracts";
import { ThinkingLevelSchema } from "@paibot/contracts";
import { thinkingLevelLabel } from "./thinking-level";

type Card = { text: string; detail?: string };

type TitleRule = [RegExp, (match: RegExpMatchArray) => string];

const TITLE_RULES: TitleRule[] = [
  [/^Change the model of (.+)\?$/s, (m) => t`Change the model of ${g(m, 1)}?`],
  [/^Create group “(.+)”\?$/s, (m) => t`Create group “${g(m, 1)}”?`],
  [/^Update group “(.+)”\?$/s, (m) => t`Update group “${g(m, 1)}”?`],
  [/^Schedule “(.+)” for (.+)\?$/s, (m) => t`Schedule “${g(m, 1)}” for ${g(m, 2)}?`],
  [/^Replace the instructions of (.+)\?$/s, (m) => t`Replace the instructions of ${g(m, 1)}?`],
];

function characters(count: number): string {
  return t`${plural(count, { one: "# character", other: "# characters" })}`;
}

function modelName(value: string): string {
  return value === "Default model" ? t`Default model` : value;
}

function thinking(value: string): string {
  if (value === "Default") return t`Default`;
  return ThinkingLevelSchema.safeParse(value).success
    ? thinkingLevelLabel(value as ThinkingLevel)
    : value;
}

const g = (match: RegExpMatchArray, index: number) => match[index] ?? "";

type LineRule = [RegExp, (match: RegExpMatchArray) => string];

const LINE_RULES: LineRule[] = [
  [/^From: (.+)$/, (m) => t`From: ${modelName(g(m, 1))}`],
  [/^To: (.+)$/, (m) => t`To: ${modelName(g(m, 1))}`],
  [
    /^Thinking: (.+)$/,
    (m) => {
      const level = thinking(g(m, 1));
      return t`Thinking: ${ph({ level })}`;
    },
  ],
  [/^Members: (.+)$/, (m) => t`Members: ${g(m, 1)}`],
  [/^Rename to “(.+)”$/, (m) => t`Rename to “${g(m, 1)}”`],
  [/^Add: (.+)$/, (m) => t`Add: ${g(m, 1)}`],
  [/^Remove: (.+)$/, (m) => t`Remove: ${g(m, 1)}`],
  [/^Old length: (\d+) characters$/, (m) => t`Old length: ${characters(Number(g(m, 1)))}`],
  [/^New length: (\d+) characters$/, (m) => t`New length: ${characters(Number(g(m, 1)))}`],
  [/^Runs at (.+)$/, (m) => t`Runs at ${g(m, 1)}`],
  [/^Repeats (.+), next at (.+)$/, (m) => t`Repeats ${g(m, 1)}, next at ${g(m, 2)}`],
  [/^Ends (.+)$/, (m) => t`Ends ${g(m, 1)}`],
];

/**
 * The card's title and detail in the interface language. Anything that is not one of the fleet
 * tools' cards is returned as it came.
 */
export function fleetApprovalText(card: Card): Card {
  const rule = TITLE_RULES.find(([pattern]) => pattern.test(card.text));
  if (!rule) return card;
  const text = rule[1](card.text.match(rule[0])!);
  if (!card.detail) return { text };
  const lines = card.detail.split("\n");
  const out: string[] = [];
  for (const [index, line] of lines.entries()) {
    // The prompt and the new instructions are the user's or the bot's own words; they stay as written.
    if (line === "" || line.startsWith("Prompt: ")) {
      out.push(...lines.slice(index));
      break;
    }
    const lineRule = LINE_RULES.find(([pattern]) => pattern.test(line));
    out.push(lineRule ? lineRule[1](line.match(lineRule[0])!) : line);
  }
  return { text, detail: out.join("\n") };
}
