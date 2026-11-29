/**
 * PaiBot – Kontext eines Laufs: alles in einem Lesestand laden, Verlauf begrenzen, Fakten der
 * Modell-Anfrage bilden.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-20
 */

import { contextDigest, type DerivedKey } from "@paibot/crypto";
import { type AuftragId, type Database, repo } from "@paibot/db";
import {
  probeSchleuse,
  providerTargetFacts,
  type SchleuseConnection,
  type SchleuseHealthOptions,
  type SchleuseStatus,
} from "@paibot/llm";
import type { ModelChoice } from "@paibot/llm/modell";
import type { Facts } from "@paibot/shared/aktionen";
import { targetOrigin } from "@paibot/shared/bindung";
import type { BotId, MessageId, RunId, TeamId } from "@paibot/shared/ids";
import type { ToolSpec, TurnMessage } from "@paibot/shared/motor";
import type {
  Bot,
  Conversation,
  Message,
  Model,
  Provider,
  Route,
  Run,
  SchleuseMode,
  Settings,
} from "@paibot/shared/objekte";
import {
  AUTOR_BOT,
  AUTOR_PERSON,
  baueRaumVerlauf,
  type RaumBot,
  type RaumNachricht,
  type VerlaufsBot,
  verlaufEnthaeltFremdenText,
} from "../raum";
import { auftragFakten, type LaufAuftrag } from "./auftrag-fakten";
import type { ChainCounters, SchrittFakten } from "./nahtstellen";
import type { RunSchleuseStatus } from "./vertrag";

/**
 * Alles, was nur ein Lauf im Faden braucht. Er läuft nicht für einen Bot der Unterhaltung – ein
 * Faden hat keinen –, sondern unter einem Auftrag; sein Verlauf ist der Raum des Teams, mit Autor
 * je Beitrag.
 */
export interface FadenKontext {
  teamId: TeamId;
  /** Ziel und „fertig, wenn“ des Fadens. */
  kopf: { ziel: string; fertigWenn: readonly string[] };
  /**
   * Der Lauf steht schon vor dem ersten Schritt auf fremden Inhalten: Entweder trug der Lauf das
   * Kennzeichen beim Anlegen, oder sein Auftrag, dessen Wurzel oder der Faden gilt als belastet.
   * Das Kennzeichen wird nur gesetzt, nie zurückgenommen – es geht nie verloren.
   */
  vorbelastet: boolean;
  /** Auftrag dieses Laufs mit seiner Wurzel; ohne ihn liefe im Faden nichts (R-016). */
  auftrag: LaufAuftrag & { id: AuftragId; rootId: AuftragId; wurzelAm: Date };
  /** Alle Bots des Teams, für die Kennzeichnung fremder Beiträge im Verlauf. */
  mitglieder: readonly VerlaufsBot[];
  /** Zeilen des Raums, älteste zuerst, je Zeile mit Autor (Befund: sonst zählt nur die letzte). */
  zeilen: readonly RaumNachricht[];
  /** Token aller Läufe des Baums bis zum Start dieses Laufs. */
  baumTokensVorher: number;
  /** Zuschläge des Besitzers an diesem Baum (Summe in Token). */
  zuschlagTokens: number;
  /** Grenzen des Baums aus den Einstellungen. */
  grenzen: { maxTokens: number; maxMinuten: number };
  /**
   * Was die Erkennung der festen Zeilen beim Abschluss der Antwort und der Rahmen-Text zur
   * Zeilen-Form brauchen. Gelesen im selben Stand wie der Rest des Kontexts; ein Baum hat nur einen
   * aktiven Lauf, deshalb ändern sich Aufträge des Baums während des Laufs nicht.
   */
  raum: FadenRaum;
}

/** Team, Rollen und Aufträge, aus denen feste Zeilen erkannt werden. */
export interface FadenRaum {
  leitungId: string | null;
  /** Rolle des Bots dieses Laufs im Team. */
  rolle: "leitung" | "mitglied";
  /** Alle Bots des Teams mit ihrem Pausen-Stand. */
  bots: readonly RaumBot[];
  /** Bots mit einem Auftrag in dieser Wurzel (für `Zurück an`). */
  botIdsMitAuftrag: readonly string[];
  /** Schalter „Zusammenarbeit“ des Teams. */
  zusammenarbeit: "aus" | "leitung_fuehrt";
  /** Tiefe und Anzahl des Baums lassen noch einen Auftrag zu (G-09, G-10). */
  baumFrei: boolean;
}

/** Alles, was ein Lauf aus der Datenbank braucht, gelesen in einem Lesestand. */
export interface RunContext {
  run: Run;
  conversation: Conversation;
  bot: Bot;
  settings: Settings;
  /** Gesetzt genau bei einem Lauf in einer Unterhaltung der Art `faden`. */
  faden?: FadenKontext;
  /** Modell des Bots; fehlt, wenn keines gewählt ist oder es nicht mehr existiert. */
  model?: Model;
  /** Anbieter des Modells mit verschlüsseltem Schlüssel. */
  provider?: { provider: Provider; apiKeyEnc?: string };
  /**
   * Letzte Nachrichten der Person und End-Antworten (ohne Zwischentexte eines Laufs mit
   * Werkzeugen) bis einschließlich der auslösenden Nachricht, älteste zuerst.
   */
  messages: Message[];
  /** Verbrauchte Token (Eingabe plus Ausgabe) seit Mitternacht in der Zeitzone der Einstellungen. */
  tokensToday: number;
}

/** Ergebnis des Ladens: der Kontext, oder der Lauf ohne Kontext und was fehlt. */
export type LoadedRun =
  | { found: false }
  | { found: true; run: Run; missing: "einrichtung_offen" | "nicht_gefunden" }
  | { found: true; run: Run; context: RunContext };

/**
 * Lädt Lauf, Unterhaltung, Bot, Einstellungen, Modell, Anbieter, Verlauf und Tagesverbrauch in
 * einer Lese-Transaktion mit `repeatable read`: alle Werte stammen aus demselben Stand der
 * Datenbank. Fehlen die Einstellungen (Einrichtung offen) oder Bot, steht das in `missing`.
 */
export async function loadRunContext(
  db: Database,
  runId: RunId,
  options: { now: Date; historyMaxMessages: number },
): Promise<LoadedRun> {
  return db.transaction(
    async (tx): Promise<LoadedRun> => {
      const run = await repo.runs.get(tx, runId);
      if (run === undefined) return { found: false };
      const [conversation, bot, settings] = await Promise.all([
        repo.conversations.get(tx, run.conversationId),
        repo.bots.get(tx, run.botId),
        repo.settings.get(tx),
      ]);
      if (settings === undefined || settings.setupCompletedAt === undefined) {
        return { found: true, run, missing: "einrichtung_offen" };
      }
      if (conversation === undefined || bot === undefined) {
        return { found: true, run, missing: "nicht_gefunden" };
      }
      const faden =
        conversation.kind === "faden"
          ? await ladeFadenKontext(tx, run, conversation, options.historyMaxMessages)
          : undefined;
      // Ein Lauf im Faden ohne Auftrag, ohne Kopf oder ohne Team hat keinen Boden: Er läuft nicht.
      if (conversation.kind === "faden" && faden === undefined) {
        return { found: true, run, missing: "nicht_gefunden" };
      }
      const model = bot.modelId === undefined ? undefined : await repo.models.get(tx, bot.modelId);
      const provider =
        model === undefined ? undefined : await repo.providers.getWithKey(tx, model.providerId);
      // Nur Nachrichten der Person und End-Antworten: Zwischentexte zählen weder für die Grenze
      // noch gehen sie an das Modell. Im Faden tritt `faden.zeilen` an ihre Stelle.
      const recent =
        faden === undefined
          ? await repo.messages.listForConversation(tx, conversation.id, {
              limit: options.historyMaxMessages,
              nurAntworten: true,
            })
          : [];
      const tokensToday = await repo.messages.tokensSince(
        tx,
        startOfDay(options.now, settings.timezone),
      );
      const context: RunContext = {
        run,
        conversation,
        bot,
        settings,
        ...(faden === undefined ? {} : { faden }),
        ...(model === undefined ? {} : { model }),
        ...(provider === undefined ? {} : { provider }),
        messages: upToTrigger(recent, run.triggerMessageId),
        tokensToday,
      };
      return { found: true, run, context };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

/** Nachrichten bis einschließlich der auslösenden; spätere bleiben weg. */
function upToTrigger(messages: Message[], triggerId: string): Message[] {
  const index = messages.findIndex((message) => message.id === triggerId);
  return index === -1 ? messages : messages.slice(0, index + 1);
}

/**
 * Lädt alles, was nur im Faden gilt, aus demselben Lesestand. `undefined` heißt „dieser Lauf hat
 * im Faden keinen Boden“: kein Auftrag am Lauf, der Auftrag oder seine Wurzel fehlt, es gibt
 * keinen Kopf oder die Unterhaltung hängt an keinem Team. Dann läuft nichts – im Faden antwortet
 * nur, wer einen Auftrag hat.
 */
async function ladeFadenKontext(
  db: Database,
  run: Run,
  conversation: Conversation,
  historyMaxMessages: number,
): Promise<FadenKontext | undefined> {
  const teamId = conversation.teamId;
  if (teamId === undefined) return undefined;
  const stand = await repo.runs.auftragStand(db, run.id);
  if (stand?.auftragId == null || stand.auftragRootId == null) return undefined;
  const [auftrag, wurzel, kopf] = await Promise.all([
    repo.auftraege.get(db, stand.auftragId),
    repo.auftraege.get(db, stand.auftragRootId),
    repo.faeden.get(db, conversation.id),
  ]);
  if (auftrag === undefined || wurzel === undefined || kopf === undefined) return undefined;
  const [mitglieder, zeilen, baumTokensVorher, zuschlag, grenzen] = await Promise.all([
    repo.bots.listJeTeam(db, teamId),
    repo.messages.listRaum(db, conversation.id, { limit: historyMaxMessages }),
    repo.auftraege.baumTokens(db, stand.auftragRootId),
    repo.auftraege.zuschlaege(db, stand.auftragRootId),
    repo.settings.auftragsEinstellungen(db),
  ]);
  if (grenzen === undefined) return undefined;
  const [team, baum] = await Promise.all([
    repo.teams.get(db, teamId),
    repo.auftraege.baum(db, stand.auftragRootId),
  ]);
  if (team === undefined) return undefined;
  // Trägt dieser Auftrag wirklich diesen Lauf? Empfänger ist der Bot des Laufs, der Auftrag
  // arbeitet gerade, und der Bot ist Mitglied dieses Teams und nicht pausiert. Nur dann ist
  // `botHatAuftrag` wahr und R-016 lässt die Antwort zu.
  const empfaenger = mitglieder.find((bot) => bot.id === run.botId);
  const gueltig =
    auftrag.botId === run.botId &&
    auftrag.status === "arbeitet" &&
    empfaenger !== undefined &&
    !empfaenger.paused;
  return {
    teamId,
    kopf: { ziel: kopf.goal, fertigWenn: kopf.fertigWenn },
    vorbelastet:
      stand.untrustedInput || auftrag.belastet || wurzel.belastet || kopf.belastet === true,
    auftrag: {
      id: auftrag.id,
      rootId: wurzel.id,
      conversationId: conversation.id,
      art: auftrag.art,
      gueltig,
      wurzelAm: wurzel.createdAt,
    },
    mitglieder: mitglieder.map((bot) => ({ id: bot.id, name: bot.name })),
    zeilen: raumZeilen(zeilen),
    baumTokensVorher,
    zuschlagTokens: zuschlag.tokens,
    grenzen: { maxTokens: grenzen.maxTokens, maxMinuten: grenzen.maxMinuten },
    raum: {
      leitungId: team.leadBotId ?? null,
      rolle: team.leadBotId === run.botId ? "leitung" : "mitglied",
      bots: mitglieder.map((bot) => ({ id: bot.id, name: bot.name, pausiert: bot.paused })),
      botIdsMitAuftrag: baum.map((a) => a.botId),
      zusammenarbeit: team.collaboration,
      baumFrei: baumFrei(baum, auftrag.id, grenzen),
    },
  };
}

/**
 * Lässt der Baum noch einen Auftrag unter `auftragId` zu? Dieselben Werte wie bei der Übergabe
 * (`fadenWeiter`): Tiefe des neuen Auftrags `<= maxTiefe` (G-09), Zahl der Aufträge samt dem neuen
 * `< maxAnzahl` (G-10). Nur für den Rahmen-Text: Entschieden wird die Übergabe allein vom Tor.
 */
function baumFrei(
  baum: readonly { id: AuftragId; parentAuftragId: AuftragId | null }[],
  auftragId: AuftragId,
  grenzen: { maxTiefe: number; maxAnzahl: number },
): boolean {
  const nach = new Map(baum.map((a) => [a.id, a]));
  let tiefe = 0;
  let aktuell = nach.get(auftragId);
  while (aktuell?.parentAuftragId != null && tiefe <= baum.length) {
    aktuell = nach.get(aktuell.parentAuftragId);
    tiefe += 1;
  }
  return tiefe + 1 <= grenzen.maxTiefe && baum.length + 1 < grenzen.maxAnzahl;
}

/**
 * Zeilen des Raums in der Form, die `baueRaumVerlauf` erwartet. Antworten ohne brauchbaren Stand
 * (noch im Fluss, gescheitert) und leere Texte fallen weg – wie im Direkt-Chat (`usableAnswer`).
 *
 * Anders als im Direkt-Chat wird **nicht** bei der auslösenden Nachricht abgeschnitten: Im Faden
 * lösen alle Läufe eines Baums dieselbe Nachricht aus (deine), die Beiträge der Bots stehen
 * dahinter. Schnitte dort nähmen jedem Lauf genau das, was er sehen soll – den Raum. „Neu
 * erzeugen“, wofür der Schnitt im Direkt-Chat da ist, gibt es im Faden nicht.
 */
function raumZeilen(zeilen: readonly repo.messages.RaumZeile[]): RaumNachricht[] {
  const ergebnis: RaumNachricht[] = [];
  for (const zeile of zeilen) {
    const brauchbar =
      zeile.role === "user" ||
      (zeile.role === "assistant" &&
        (zeile.status === "complete" || zeile.status === "cancelled") &&
        zeile.content !== "");
    if (!brauchbar) continue;
    ergebnis.push({
      autor: zeile.role === "user" ? AUTOR_PERSON : AUTOR_BOT,
      botId: zeile.botId,
      text: zeile.content,
      laufId: zeile.runId,
      enthaeltFremdenText: zeile.untrusted,
    });
  }
  return ergebnis;
}

/**
 * Verlauf eines Laufs im Faden: der Raum aus Sicht des antwortenden Bots. Eigene frühere Antworten
 * bleiben `assistant`, alles andere kommt als gekennzeichneter Beitrag mit Autor. Dazu die Läufe
 * der Beiträge (für die Prüfung auf fremde Inhalte) und der Fakt, ob im gesendeten Verlauf ein
 * Beitrag mit dem Kennzeichen „aus fremden Inhalten“ steht.
 */
export function baueFadenVerlauf(
  faden: FadenKontext,
  botId: BotId,
  maxZeichen: number,
): { history: TurnMessage[]; runIds: RunId[]; fremd: boolean } {
  const verlauf = baueRaumVerlauf(faden.zeilen, {
    aktuellerBotId: botId,
    bots: faden.mitglieder,
    maxZeichen,
  });
  const runIds: RunId[] = [];
  for (const eintrag of verlauf) {
    if (eintrag.laufId !== null) runIds.push(eintrag.laufId as RunId);
  }
  return {
    history: verlauf.map((eintrag) =>
      eintrag.role === "assistant"
        ? { role: "assistant", text: eintrag.text }
        : { role: "user", text: eintrag.text },
    ),
    runIds,
    // Das Kennzeichen geht nie verloren: Stand einmal fremder Text im Raum oder im Baum, bleibt
    // jeder Lauf darin bedenklich, auch wenn der Beitrag aus dem gesendeten Verlauf gefallen ist.
    fremd: verlaufEnthaeltFremdenText(verlauf) || faden.vorbelastet,
  };
}

/** Fakten des Auftragsbaums (`BAUM_FACTS`) für einen Schritt: Token und Alter wachsen im Lauf mit. */
export function baumFakten(
  faden: FadenKontext,
  stand: ChainCounters,
  now: Date,
): {
  baumTokens: number;
  maxBaumTokens: number;
  baumZuschlagTokens: number;
  baumSekunden: number;
  maxBaumSekunden: number;
} {
  const alter = Math.floor((now.getTime() - faden.auftrag.wurzelAm.getTime()) / 1000);
  return {
    baumTokens: Math.min(faden.baumTokensVorher + stand.token, Number.MAX_SAFE_INTEGER),
    maxBaumTokens: faden.grenzen.maxTokens,
    baumZuschlagTokens: faden.zuschlagTokens,
    baumSekunden: Math.max(0, alter),
    maxBaumSekunden: faden.grenzen.maxMinuten * 60,
  };
}

/** Mitternacht des Tages von `now` in der Zeitzone `timezone`, als Zeitpunkt. */
export function startOfDay(now: Date, timezone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const wallAsUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  const offset = wallAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day")) - offset);
}

function usableAnswer(message: Message): boolean {
  return (
    message.role === "assistant" &&
    message.step === undefined &&
    (message.status === "complete" || message.status === "cancelled") &&
    message.content !== ""
  );
}

/**
 * Je Nachricht der Person höchstens eine Antwort: Wurde eine Antwort neu erzeugt, stehen mehrere
 * Antworten (Fassungen) hintereinander. Es zählt die neueste brauchbare (fertig oder abgebrochen,
 * mit Text); ersetzte Fassungen sieht das Modell nicht. Eine neue Fassung ohne Text ersetzt nichts.
 */
function currentAnswers(messages: readonly Message[]): Message[] {
  const result: Message[] = [];
  let answer: Message | undefined;
  for (const message of messages) {
    if (message.role === "user") {
      if (answer !== undefined) result.push(answer);
      answer = undefined;
      result.push(message);
    } else if (usableAnswer(message)) {
      answer = message;
    }
  }
  if (answer !== undefined) result.push(answer);
  return result;
}

/**
 * Verlauf für das Modell: nur Nachrichten der Person und je Nachricht die geltende End-Antwort des
 * Bots (`currentAnswers`), neueste zuerst gezählt, bis `maxChars` erreicht ist. Älteres wird
 * abgeschnitten, nie zusammengefasst; die auslösende Nachricht bleibt immer drin.
 */
export function buildHistory(messages: readonly Message[], maxChars: number): TurnMessage[] {
  return buildHistoryWithRuns(messages, maxChars).history;
}

/**
 * Wie `buildHistory`, dazu die Läufe der End-Antworten, die tatsächlich im Verlauf stehen (für
 * fremde Inhalte: `untrustedInput`). Fällt eine Antwort aus dem Verlauf, fehlt auch ihr Lauf.
 */
export function buildHistoryWithRuns(
  messages: readonly Message[],
  maxChars: number,
): { history: TurnMessage[]; runIds: RunId[]; messageIds: MessageId[] } {
  const usable = currentAnswers(messages);
  const kept: TurnMessage[] = [];
  const runIds: RunId[] = [];
  const messageIds: MessageId[] = [];
  let chars = 0;
  for (let i = usable.length - 1; i >= 0; i--) {
    const message = usable[i] as Message;
    const next = chars + message.content.length;
    if (kept.length > 0 && next > maxChars) break;
    chars = next;
    if (message.role === "user") {
      kept.unshift({ role: "user", text: message.content });
    } else {
      kept.unshift({ role: "assistant", text: message.content });
      messageIds.unshift(message.id);
      if (message.runId !== undefined) runIds.unshift(message.runId);
    }
  }
  return { history: kept, runIds, messageIds };
}

/**
 * Zeichen einer Eingabe an das Modell: Anweisung, Text aller Nachrichten, jeder Werkzeug-Aufruf
 * und jedes Ergebnis (als JSON) und Name, Beschreibung und JSON-Schema jedes angebotenen
 * Werkzeugs.
 */
export function requestChars(
  system: string,
  history: readonly TurnMessage[],
  tools: readonly ToolSpec[] = [],
): number {
  let chars = system.length;
  for (const entry of history) {
    if (entry.role === "user") chars += entry.text.length;
    else if (entry.role === "assistant") {
      chars += entry.text.length;
      for (const call of entry.toolCalls ?? []) chars += JSON.stringify(call).length;
    } else {
      for (const result of entry.results) chars += JSON.stringify(result).length;
    }
  }
  for (const tool of tools) {
    chars += tool.name.length + tool.description.length + JSON.stringify(tool.inputSchema).length;
  }
  return chars;
}

/** Vorsatz der Kontext-Prüfsumme über die ausgehende Anfrage ohne Werkzeuge. */
export const REQUEST_DIGEST_PREFIX = "pb-anfrage/v1\n";
/** Vorsatz der Kontext-Prüfsumme, wenn Werkzeuge angeboten sind oder Schritte im Verlauf stehen. */
export const REQUEST_DIGEST_PREFIX_TOOLS = "pb-anfrage/v2\n";

/** Ein angebotenes Werkzeug, wie es in die Kontext-Prüfsumme eingeht. */
export interface DigestTool {
  name: string;
  description: string;
  inputSchema: ToolSpec["inputSchema"];
  toolDigest: string;
}

/**
 * Kontext-Prüfsumme über die ausgehende Anfrage (Anweisung, Verlauf, Modell, Weg) für den Beleg
 * „Entscheidung“. Sind Werkzeuge angeboten oder stehen Werkzeug-Aufrufe bzw. Ergebnisse im
 * Verlauf, gilt der Vorsatz v2 mit der Liste der Werkzeuge (Name, Beschreibung, Schema, Abdruck);
 * sonst bleibt die Prüfsumme Byte für Byte wie in v1. Nur die Prüfsumme geht in den Beleg, nie
 * der Inhalt.
 */
export function requestDigest(
  key: DerivedKey<"context-v1">,
  input: {
    system: string;
    history: readonly TurnMessage[];
    modelId: string;
    route: Route;
    tools?: readonly DigestTool[];
  },
): string {
  const tools = input.tools ?? [];
  const withSteps = input.history.some(
    (entry) =>
      entry.role === "tool" || (entry.role === "assistant" && entry.toolCalls !== undefined),
  );
  if (tools.length === 0 && !withSteps) {
    const payload = JSON.stringify({
      history: input.history,
      modelId: input.modelId,
      route: input.route,
      system: input.system,
    });
    return contextDigest(key, `${REQUEST_DIGEST_PREFIX}${payload}`);
  }
  const payload = JSON.stringify({
    history: input.history,
    modelId: input.modelId,
    route: input.route,
    system: input.system,
    tools: tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      toolDigest: tool.toolDigest,
    })),
  });
  return contextDigest(key, `${REQUEST_DIGEST_PREFIX_TOOLS}${payload}`);
}

/** Wahl von Anbieter und Modell für `resolveModel`, aus demselben Lesestand wie die Fakten. */
export function modelChoice(
  context: RunContext & Required<Pick<RunContext, "model" | "provider">>,
): ModelChoice {
  const { provider, apiKeyEnc } = context.provider;
  return {
    provider: {
      id: provider.id,
      templateKey: provider.templateKey,
      baseUrl: provider.baseUrl,
      region: provider.region,
      ...(apiKeyEnc === undefined ? {} : { apiKeyEnc }),
    },
    model: {
      id: context.model.id,
      slug: context.model.slug,
      displayName: context.model.displayName,
    },
    conversationId: context.conversation.id,
  };
}

/** Weg zum Modell, wie er in den Fakten steht. */
export interface RouteChoice {
  mode: SchleuseMode;
  route: Route;
  schleuseReachable: boolean;
}

/**
 * Bestimmt den Weg: Modus aus Unterhaltung, sonst Standard der Einstellungen. Ist die
 * Datenschleuse gefordert, aber nicht installiert oder nicht erreichbar, bleibt der Weg
 * `schleuse` mit `schleuseReachable: false` – das Tor lehnt dann ab. Einen Rückfall auf `direct`
 * gibt es nicht.
 */
export function chooseRoute(
  conversation: Pick<Conversation, "schleuseMode">,
  settings: Pick<Settings, "schleuseModeDefault">,
  status: SchleuseStatus,
): RouteChoice {
  const mode = conversation.schleuseMode ?? settings.schleuseModeDefault;
  if (mode === "off") return { mode, route: "direct", schleuseReachable: status.reachable };
  return { mode, route: "schleuse", schleuseReachable: status.installed && status.reachable };
}

/**
 * Fakten der Aktion `modell.anfragen`, nur aus der Datenbank und dem Zustand der Datenschleuse,
 * nie aus Inhalten. Das Ziel (`targetOrigin`, `targetDigest`) kommt aus dem gelesenen Anbieter;
 * bei Weg `schleuse` ist der lesbare Origin der der Datenschleuse.
 */
export function modelFacts(input: {
  context: RunContext & Required<Pick<RunContext, "model" | "provider">>;
  route: RouteChoice;
  schleuse: SchleuseConnection | undefined;
  inputChars: number;
  maxInputChars: number;
  /** Ausgabegrenze dieses Schritts (`ausgabeGrenze`). */
  maxOutputTokens: number;
  /** Tagesverbrauch vom Lauf-Anfang plus Verbrauch dieses Laufs (`tokensHeute`). */
  tokensToday: number;
  /** Lauf-Fakten des Schritts (`schrittFakten`). */
  schritt: SchrittFakten;
  /** Ob der Bot jetzt pausiert ist, frisch gelesen je Schritt (`readBotPaused`); fehlt er: `true`. */
  botPaused: boolean;
  /** Fakten des Auftragsbaums (`baumFakten`); nur bei einem Lauf im Faden gesetzt. */
  baum?: ReturnType<typeof baumFakten>;
}): Facts<"modell.anfragen"> {
  const { context, route } = input;
  const { provider } = context.provider;
  const target = providerTargetFacts(provider.id, provider.baseUrl);
  if (route.route === "schleuse" && input.schleuse !== undefined) {
    target.targetOrigin = targetOrigin(input.schleuse.baseUrl);
  }
  return {
    botPaused: input.botPaused,
    botOfConversation: context.run.botId === context.conversation.botId,
    providerId: provider.id,
    providerEnabled: provider.enabled,
    region: provider.region,
    route: route.route,
    requestedMode: route.mode,
    schleuseReachable: route.schleuseReachable,
    inputChars: input.inputChars,
    maxInputChars: input.maxInputChars,
    maxOutputTokens: input.maxOutputTokens,
    botMaxOutputTokens: context.bot.maxOutputTokens,
    tokensToday: input.tokensToday,
    ...(context.settings.dailyTokenBudget === undefined
      ? {}
      : { dailyTokenBudget: context.settings.dailyTokenBudget }),
    killSwitch: context.settings.killSwitch,
    ...target,
    ...input.schritt,
    // Unterhaltung, Zweck und Auftrag (ab Fassung 5): Im Faden steht der Auftrag dieses Laufs
    // dahinter, im Direkt-Chat bleiben es die Füllwerte („kein Auftrag“).
    ...auftragFakten({
      conversation: context.conversation,
      ...(context.faden === undefined ? {} : { auftrag: context.faden.auftrag }),
    }),
    // Grenzen des Baums; ohne Auftrag gibt es keinen Baum und die Fakten entfallen.
    ...(input.baum ?? {}),
  };
}

/**
 * Zustand der Datenschleuse für einen Lauf aus der Prüfung in zwei Stufen (`probeSchleuse`):
 * erreichbar heißt `bereit` – sie läuft und nimmt ihren Schlüssel an. Wirft nie.
 */
export async function readSchleuseStatus(
  connection: SchleuseConnection | undefined,
  options?: SchleuseHealthOptions,
): Promise<RunSchleuseStatus> {
  if (connection === undefined) return { installed: false, reachable: false, state: "aus" };
  const { state } = await probeSchleuse(connection, options);
  return { installed: true, reachable: state === "bereit", state };
}
