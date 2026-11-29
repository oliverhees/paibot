/**
 * PaiBot – Zugriff auf Fäden: Kopf anlegen (zusammen mit der Unterhaltung des Teams), lesen,
 * Stand und Staffelstab setzen, „belastet“ setzen. Nur der Besitzer-Weg der Web-App und der
 * Server-Weg des Workers rufen die schreibenden Funktionen auf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import {
  type ActionId,
  type Actor,
  type ConversationId,
  LIMITS,
  newId,
  PaiBotError,
  type TeamId,
} from "@paibot/shared";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../client";
import { conversations, type Faden, fadenPunkte, faeden } from "../schema";
import type { FADEN_ABNAHMEN, FADEN_HERKUENFTE, FADEN_STAENDE } from "../schema/werte";
import { standardFehler, uebersetzen } from "./fehler";
import { withTransaction } from "./transaktion";

export type FadenStand = (typeof FADEN_STAENDE)[number];
export type FadenAbnahme = (typeof FADEN_ABNAHMEN)[number];
export type FadenHerkunft = (typeof FADEN_HERKUENFTE)[number];

/**
 * Herkunft eines Fadens: Du hast ihn angelegt. Als Konstante, damit auch Pakete, in denen dieser
 * Text selbst nicht stehen darf (Worker, Bot-Pakete), die Spalte setzen können.
 */
export const HERKUNFT_PERSON = "besitzer" as const;

/**
 * Der Staffelstab liegt bei dir. Als Konstante aus demselben Grund wie `HERKUNFT_PERSON`: Pakete,
 * in denen dieser Text selbst nicht stehen darf, setzen damit die Spalte, ohne einen Akteur fürs
 * Tor zu bauen.
 */
export const STAB_PERSON = "besitzer" as const;

/**
 * Höchstzahl der Punkte „fertig, wenn“ und ihre Länge (wie die Prüfregeln der Datenbank). Aus den
 * gemeinsamen Grenzen abgeleitet, damit Eingabe-Schema und Prüfregel dieselbe Zahl nennen.
 */
export const MAX_FERTIG_WENN_PUNKTE = LIMITS.fertigWennPunkte;
export const MAX_FERTIG_WENN_ZEICHEN = LIMITS.fertigWennChars;

export interface FadenCreate {
  id?: ConversationId;
  teamId: TeamId;
  title: string;
  /** Ziel des Fadens (1 bis 2 000 Zeichen). */
  ziel: string;
  /** „Fertig, wenn“ als Liste; höchstens zwölf Punkte je 200 Zeichen. */
  fertigWenn?: readonly string[];
  abnahme: FadenAbnahme;
  herkunft: FadenHerkunft;
  /** Entscheidung des Tors (`faden.anlegen`), die den Faden erlaubt hat. */
  actionId: ActionId;
}

/** Ein Faden mit seinem Kopf, wie ihn die Oberfläche und der Lauf brauchen. */
export interface FadenKopf extends Faden {
  readonly teamId: TeamId;
  readonly title: string;
  readonly fertigWenn: readonly string[];
}

/**
 * Legt einen Faden an: die Unterhaltung der Art `faden` (ohne eigenen Bot, mit Team) und ihren
 * Kopf samt den Punkten „fertig, wenn“, in EINER Transaktion. Scheitert ein Teil, entsteht nichts.
 *
 * Ein frischer Faden wartet auf dich und der Staffelstab liegt bei dir: Es läuft noch nichts, und
 * erst deine Nachricht gibt ihn weiter. Die Spalte `stand` steht in der Datenbank zwar auf
 * `laufend`, weil Fäden vor den Aufträgen entstanden sind – hier wird sie gleich richtig gesetzt,
 * statt sich auf den alten Vorgabewert zu verlassen.
 */
export async function anlegen(db: Database, input: FadenCreate): Promise<FadenKopf> {
  const id = input.id ?? newId("conversation");
  const punkte = (input.fertigWenn ?? []).slice(0, MAX_FERTIG_WENN_PUNKTE);
  return withTransaction(db, async (tx) => {
    await uebersetzen(
      () =>
        tx.insert(conversations).values({
          id,
          botId: null,
          kind: "faden",
          teamId: input.teamId,
          title: input.title,
        }),
      standardFehler,
    );
    const [row] = await uebersetzen(
      () =>
        tx
          .insert(faeden)
          .values({
            conversationId: id,
            goal: input.ziel,
            acceptance: input.abnahme,
            origin: input.herkunft,
            actionId: input.actionId,
            stand: "wartet_auf_dich",
            stabBei: STAB_PERSON,
          })
          .returning(),
      standardFehler,
    );
    if (row === undefined) throw new PaiBotError("intern");
    if (punkte.length > 0) {
      await uebersetzen(
        () =>
          tx
            .insert(fadenPunkte)
            .values(punkte.map((text, pos) => ({ conversationId: id, pos, text }))),
        standardFehler,
      );
    }
    return { ...row, teamId: input.teamId, title: input.title, fertigWenn: punkte };
  });
}

/** Der Kopf eines Fadens; `undefined`, wenn es ihn nicht gibt. */
export async function get(db: Database, id: ConversationId): Promise<FadenKopf | undefined> {
  const [row] = await db
    .select({ faden: faeden, teamId: conversations.teamId, title: conversations.title })
    .from(faeden)
    .innerJoin(conversations, eq(conversations.id, faeden.conversationId))
    .where(eq(faeden.conversationId, id));
  if (row === undefined || row.teamId === null) return undefined;
  return { ...row.faden, teamId: row.teamId, title: row.title, fertigWenn: await punkte(db, id) };
}

/** Die Punkte „fertig, wenn“ eines Fadens in ihrer Reihenfolge. */
export async function punkte(db: Database, id: ConversationId): Promise<string[]> {
  const rows = await db
    .select({ text: fadenPunkte.text })
    .from(fadenPunkte)
    .where(eq(fadenPunkte.conversationId, id))
    .orderBy(asc(fadenPunkte.pos));
  return rows.map((r) => r.text);
}

/** Fäden eines Teams, zuletzt benutzte zuerst. */
export async function listeJeTeam(
  db: Database,
  teamId: TeamId,
  options: { limit?: number } = {},
): Promise<FadenKopf[]> {
  const rows = await db
    .select({ faden: faeden, title: conversations.title })
    .from(faeden)
    .innerJoin(conversations, eq(conversations.id, faeden.conversationId))
    .where(and(eq(conversations.kind, "faden"), eq(conversations.teamId, teamId)))
    .orderBy(sql`${conversations.lastMessageAt} desc nulls last`, desc(conversations.createdAt))
    .limit(options.limit ?? 50);
  return rows.map((r) => ({ ...r.faden, teamId, title: r.title, fertigWenn: [] }));
}

/**
 * Setzt Stand und Staffelstab des Kopfes. Der Stab ist ein Akteur (`bot:…` oder `besitzer`) oder
 * `null` (niemand ist dran). `undefined`, wenn es den Faden nicht gibt.
 */
export async function standSetzen(
  db: Database,
  id: ConversationId,
  input: { stand?: FadenStand; stabBei?: Actor | null },
): Promise<Faden | undefined> {
  const [row] = await uebersetzen(
    () =>
      db
        .update(faeden)
        .set({
          ...(input.stand === undefined ? {} : { stand: input.stand }),
          ...(input.stabBei === undefined ? {} : { stabBei: input.stabBei }),
          updatedAt: sql`pg_catalog.now()`,
        })
        .where(eq(faeden.conversationId, id))
        .returning(),
    standardFehler,
  );
  return row;
}

/**
 * Setzt das Kennzeichen „im Faden stand fremder Inhalt“. Es wird nie zurückgenommen (Trigger
 * `faeden_regeln`); ein zweiter Aufruf ändert nichts.
 */
export async function belasten(db: Database, id: ConversationId): Promise<void> {
  await uebersetzen(
    () =>
      db
        .update(faeden)
        .set({ belastet: true, updatedAt: sql`pg_catalog.now()` })
        .where(and(eq(faeden.conversationId, id), eq(faeden.belastet, false))),
    standardFehler,
  );
}
