/**
 * PaiBot – Zugriff auf Nachrichten.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-20
 */

import {
  type BotId,
  type ConversationId,
  type ErrorCode,
  type Message,
  type MessageId,
  type MessageRole,
  type MessageStatus,
  type ModelId,
  newId,
  PaiBotError,
  type ProviderId,
  type Route,
  type RunId,
  type ServedBy,
} from "@paibot/shared";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "../client";
import {
  type AuftragId,
  auftraege,
  conversations,
  type GespeicherteZeilen,
  messages,
} from "../schema";
import type { NACHRICHT_HERKUENFTE } from "../schema/werte";
import { toMessage } from "./abbildung";
import { StatuswechselError, standardFehler, uebersetzen } from "./fehler";
import { withTransaction } from "./transaktion";

/** Herkunft einer Nachricht in der Datenbank. */
export type NachrichtHerkunft = (typeof NACHRICHT_HERKUENFTE)[number];

export interface MessageCreate {
  id?: MessageId;
  conversationId: ConversationId;
  role: MessageRole;
  content?: string;
  /** Eine Antwort, die noch streamt, beginnt mit `streaming` und leerem Text. */
  status?: MessageStatus;
  runId?: RunId;
  modelId?: ModelId;
  providerId?: ProviderId;
  route?: Route;
  tokensIn?: number;
  tokensOut?: number;
  errorCode?: ErrorCode;
  /** Schritt eines Laufs mit Werkzeugen; fehlt bei der End-Antwort und bei Nachrichten der Person. */
  step?: number;
  /**
   * Woher der Text stammt; Standard `modell`. `rueckmeldung` (feste Rückmeldung eines Teams) und
   * `vorschlag` (deine Nachricht aus einem Antwort-Vorschlag, mit `frageBezug`) kennt nur die
   * Datenbank.
   */
  origin?: NachrichtHerkunft;
  /** Autor einer Antwort eines Bots; in einem Faden Pflicht. */
  botId?: BotId;
  /** Auftrag, unter dem die Nachricht entstand (in derselben Unterhaltung). */
  auftragId?: AuftragId;
  /** Frage eines Bots, die diese Nachricht beantwortet. */
  frageBezug?: MessageId;
  /** Die Nachricht enthält oder stützt sich auf fremde Inhalte; nur setzen, nie zurücknehmen. */
  untrusted?: boolean;
}

/** Abschluss einer streamenden Antwort. */
export interface MessageFinalize {
  status: Exclude<MessageStatus, "streaming">;
  content: string;
  modelId?: ModelId;
  providerId?: ProviderId;
  route?: Route;
  tokensIn?: number;
  tokensOut?: number;
  errorCode?: ErrorCode;
  /** Wer laut Antwort der Schnittstelle geantwortet hat; nur geprüfte Werte (`servedBySchema`). */
  servedBy?: ServedBy;
  /**
   * Kennzeichen „fremder Inhalt“ im selben Schreibvorgang wie der Abschluss (nur setzen, nie
   * zurücknehmen): So gibt es kein Fenster, in dem eine abgeschlossene Antwort ohne Kennzeichen steht.
   */
  untrusted?: boolean;
  /**
   * Die festen Zeilen, die der Server in dieser Antwort erkannt hat (nur im Faden). Sie entstehen
   * im selben Schreibvorgang wie der Abschluss und sind danach unveränderlich (Trigger
   * `messages_unveraenderlich`, Migration 0022).
   */
  zeilen?: GespeicherteZeilen;
}

/**
 * Fügt eine Nachricht an und setzt `lastMessageAt` der Unterhaltung. Die Zeit kommt aus
 * `clock_timestamp()`, damit Nachrichten derselben Transaktion in Einfüge-Reihenfolge stehen.
 */
export async function insert(db: Database, input: MessageCreate): Promise<Message> {
  return uebersetzen(
    () =>
      withTransaction(db, async (tx) => {
        const [row] = await tx
          .insert(messages)
          .values({
            id: input.id ?? newId("message"),
            conversationId: input.conversationId,
            role: input.role,
            createdAt: sql`pg_catalog.clock_timestamp()`,
            ...(input.content === undefined ? {} : { content: input.content }),
            ...(input.status === undefined ? {} : { status: input.status }),
            runId: input.runId ?? null,
            modelId: input.modelId ?? null,
            providerId: input.providerId ?? null,
            route: input.route ?? null,
            tokensIn: input.tokensIn ?? null,
            tokensOut: input.tokensOut ?? null,
            errorCode: input.errorCode ?? null,
            step: input.step ?? null,
            ...(input.origin === undefined ? {} : { origin: input.origin }),
            ...(input.untrusted === true ? { untrusted: true } : {}),
            botId: input.botId ?? null,
            auftragId: input.auftragId ?? null,
            frageBezug: input.frageBezug ?? null,
          })
          .returning();
        if (row === undefined) throw new PaiBotError("intern");
        await tx
          .update(conversations)
          .set({ lastMessageAt: row.createdAt, updatedAt: row.createdAt })
          .where(eq(conversations.id, input.conversationId));
        return toMessage(row);
      }),
    standardFehler,
  );
}

export async function get(db: Database, id: MessageId): Promise<Message | undefined> {
  const [row] = await db.select().from(messages).where(eq(messages.id, id));
  return row === undefined ? undefined : toMessage(row);
}

/**
 * Die erkannten Zeilen aller Antworten einer Unterhaltung, älteste zuerst; nur Antworten, an denen
 * beim Abschluss Zeilen gespeichert wurden. Für die Anzeige unter jeder Antwort.
 */
export async function zeilenDerUnterhaltung(
  db: Database,
  conversationId: ConversationId,
): Promise<{ id: MessageId; botId: BotId | null; zeilen: GespeicherteZeilen }[]> {
  const rows = await db
    .select({ id: messages.id, botId: messages.botId, zeilen: messages.zeilen })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), isNotNull(messages.zeilen)))
    .orderBy(asc(messages.createdAt), asc(messages.id));
  return rows.flatMap((r) => (r.zeilen === null ? [] : [{ ...r, zeilen: r.zeilen }]));
}

/**
 * Nachrichten einer Unterhaltung, älteste zuerst. Mit `limit` die letzten `limit`, ebenfalls
 * aufsteigend. Ohne Option kommen alle Nachrichten, auch Zwischentexte (mit `step`).
 */
export async function listForConversation(
  db: Database,
  conversationId: ConversationId,
  options: {
    limit?: number;
    /**
     * Nur Nachrichten ohne Schritt: die der Person und die End-Antworten (keine Zwischentexte eines
     * Laufs mit Werkzeugen). `limit` zählt dann nur diese.
     */
    nurAntworten?: boolean;
  } = {},
): Promise<Message[]> {
  const bedingung =
    options.nurAntworten === true
      ? and(eq(messages.conversationId, conversationId), isNull(messages.step))
      : eq(messages.conversationId, conversationId);
  if (options.limit === undefined) {
    const rows = await db
      .select()
      .from(messages)
      .where(bedingung)
      .orderBy(asc(messages.createdAt), asc(messages.id));
    return rows.map(toMessage);
  }
  const rows = await db
    .select()
    .from(messages)
    .where(bedingung)
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(options.limit);
  return rows.reverse().map(toMessage);
}

/** Eine Nachricht im Faden, wie der Raum-Verlauf sie braucht: mit Autor, Lauf und Kennzeichen. */
export interface RaumZeile {
  id: MessageId;
  role: MessageRole;
  status: MessageStatus;
  content: string;
  /** Autor einer Antwort; `null` bei Nachrichten der Person und festen Texten ohne Bot. */
  botId: BotId | null;
  runId: RunId | null;
  auftragId: AuftragId | null;
  /** Die Nachricht enthält oder stützt sich auf fremde Inhalte. */
  untrusted: boolean;
  frageBezug: MessageId | null;
}

/**
 * Nachrichten eines Fadens für den Verlauf eines Laufs, älteste zuerst, mit Autor je Zeile.
 * Zwischentexte eines Laufs mit Werkzeugen (`step` gesetzt) bleiben weg; im Faden gibt es sie
 * ohnehin nicht. `limit` zählt von hinten, damit der jüngste Teil des Fadens erhalten bleibt.
 */
export async function listRaum(
  db: Database,
  conversationId: ConversationId,
  options: { limit?: number } = {},
): Promise<RaumZeile[]> {
  const spalten = {
    id: messages.id,
    role: messages.role,
    status: messages.status,
    content: messages.content,
    botId: messages.botId,
    runId: messages.runId,
    auftragId: messages.auftragId,
    untrusted: messages.untrusted,
    frageBezug: messages.frageBezug,
  };
  const bedingung = and(eq(messages.conversationId, conversationId), isNull(messages.step));
  if (options.limit === undefined) {
    return db
      .select(spalten)
      .from(messages)
      .where(bedingung)
      .orderBy(asc(messages.createdAt), asc(messages.id));
  }
  const rows = await db
    .select(spalten)
    .from(messages)
    .where(bedingung)
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(options.limit);
  return rows.reverse();
}

/**
 * Die End-Antwort eines Laufs: die jüngste Nachricht des Bots zu diesem Lauf ohne Zwischenschritt
 * (`step`). Aus ihr liest `fadenWeiter` die festen Zeilen der Antwort. `undefined`, wenn der Lauf
 * keine Antwort hinterlassen hat (abgebrochen vor dem ersten Zeichen, abgelehnt, gescheitert).
 */
export async function antwortZuLauf(
  db: Database,
  runId: RunId,
): Promise<
  | {
      id: MessageId;
      content: string;
      status: string;
      untrusted: boolean;
      zeilen: GespeicherteZeilen | null;
    }
  | undefined
> {
  const [row] = await db
    .select({
      id: messages.id,
      content: messages.content,
      status: messages.status,
      untrusted: messages.untrusted,
      zeilen: messages.zeilen,
    })
    .from(messages)
    .where(and(eq(messages.runId, runId), eq(messages.role, "assistant"), isNull(messages.step)))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(1);
  return row;
}

/**
 * Die jüngste offene Frage eines Bots in diesem Faden: eine Antwort unter einem Auftrag, der auf
 * dich wartet, auf die noch keine Nachricht der Person Bezug nimmt. `undefined`, wenn keine
 * Frage offen ist.
 */
export async function offeneFrage(
  db: Database,
  conversationId: ConversationId,
): Promise<{ messageId: MessageId; auftragId: AuftragId } | undefined> {
  const antwort = alias(messages, "antwort");
  const [row] = await db
    .select({ messageId: antwort.id, auftragId: antwort.auftragId })
    .from(antwort)
    .innerJoin(auftraege, eq(auftraege.id, antwort.auftragId))
    .where(
      and(
        eq(antwort.conversationId, conversationId),
        eq(antwort.role, "assistant"),
        // Nur End-Antworten: Ein Zwischentext hat keinen Abschluss, auf den du antworten könntest,
        // und verdeckte sonst die wirkliche Frage.
        isNull(antwort.step),
        eq(auftraege.status, "wartet_auf_dich"),
        sql`not exists (select 1 from ${messages} m where m.frage_bezug = ${antwort.id})`,
      ),
    )
    .orderBy(desc(antwort.createdAt), desc(antwort.id))
    .limit(1);
  if (row === undefined || row.auftragId === null) return undefined;
  return { messageId: row.messageId, auftragId: row.auftragId };
}

/**
 * Schließt eine streamende Nachricht ab (Text, Status, Verbrauch). Nur aus `streaming` erlaubt;
 * sonst `StatuswechselError`, gibt es die Nachricht nicht, `nicht_gefunden`.
 */
export async function finalize(
  db: Database,
  id: MessageId,
  input: MessageFinalize,
): Promise<Message> {
  const [row] = await db
    .update(messages)
    .set({
      status: input.status,
      content: input.content,
      ...(input.modelId === undefined ? {} : { modelId: input.modelId }),
      ...(input.providerId === undefined ? {} : { providerId: input.providerId }),
      ...(input.route === undefined ? {} : { route: input.route }),
      ...(input.tokensIn === undefined ? {} : { tokensIn: input.tokensIn }),
      ...(input.tokensOut === undefined ? {} : { tokensOut: input.tokensOut }),
      ...(input.errorCode === undefined ? {} : { errorCode: input.errorCode }),
      ...(input.servedBy?.provider === undefined
        ? {}
        : { servedProvider: input.servedBy.provider }),
      ...(input.servedBy?.model === undefined ? {} : { servedModel: input.servedBy.model }),
      ...(input.untrusted === true ? { untrusted: true } : {}),
      ...(input.zeilen === undefined ? {} : { zeilen: input.zeilen }),
    })
    .where(and(eq(messages.id, id), eq(messages.status, "streaming")))
    .returning();
  if (row !== undefined) return toMessage(row);
  const [vorhanden] = await db
    .select({ status: messages.status })
    .from(messages)
    .where(eq(messages.id, id));
  if (vorhanden === undefined) throw new PaiBotError("nicht_gefunden");
  throw new StatuswechselError("nachricht", id, vorhanden.status, input.status);
}

/**
 * Verbrauchte Token seit `since`: Eingabe plus Ausgabe aller Antworten des Bots (`assistant`), die
 * ab diesem Zeitpunkt entstanden sind. Grundlage der Tagesgrenze (Lauf-Steuerung) und der Anzeige
 * „heute verbraucht“ (Einstellungen).
 */
export async function tokensSince(db: Database, since: Date): Promise<number> {
  const [row] = await db
    .select({
      total: sql<string>`coalesce(sum(coalesce(${messages.tokensIn}, 0) + coalesce(${messages.tokensOut}, 0)), 0)::text`,
    })
    .from(messages)
    .where(and(eq(messages.role, "assistant"), gte(messages.createdAt, since)));
  return Number(row?.total ?? 0);
}

/**
 * Kennzeichnet alle Nachrichten eines Laufs als „fremder Inhalt“ (nur setzen, nie zurücknehmen).
 * Spätere Nachrichten desselben Laufs erben das Kennzeichen beim Anlegen (Trigger der
 * Datenbank). Gibt die Zahl der gekennzeichneten Nachrichten zurück.
 */
export async function markRunUntrusted(db: Database, runId: RunId): Promise<number> {
  const rows = await db
    .update(messages)
    .set({ untrusted: true })
    .where(and(eq(messages.runId, runId), eq(messages.untrusted, false)))
    .returning({ id: messages.id });
  return rows.length;
}

/** Kennzeichnet eine einzelne Nachricht als „fremder Inhalt“. */
export async function markUntrusted(db: Database, id: MessageId): Promise<void> {
  await db.update(messages).set({ untrusted: true }).where(eq(messages.id, id));
}

/** Trägt mindestens eine dieser Nachrichten das Kennzeichen „fremder Inhalt“? */
export async function anyUntrusted(db: Database, ids: readonly MessageId[]): Promise<boolean> {
  if (ids.length === 0) return false;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .where(and(inArray(messages.id, [...ids]), eq(messages.untrusted, true)));
  return (row?.n ?? 0) > 0;
}

/** Die Nachrichten dieser Liste, die das Kennzeichen „fremder Inhalt“ tragen. */
export async function untrustedIds(db: Database, ids: readonly MessageId[]): Promise<MessageId[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: messages.id })
    .from(messages)
    .where(and(inArray(messages.id, [...ids]), eq(messages.untrusted, true)));
  return rows.map((r) => r.id);
}
