/**
 * PaiBot – Zugriff auf Aufträge: anlegen mit der aktuellen Not-Aus-Epoche, Stand nur auf den
 * erlaubten Wegen wechseln, Zähler erhöhen, „belastet“ setzen, Zuschläge anhängen und die Zahlen
 * für die Grenzen zählen. Die Datenbank prüft dieselben Regeln noch einmal (Trigger aus Migration
 * 0020); diese Funktionen sind der einzige Weg der App dorthin.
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
  type BotId,
  type ConversationId,
  newId,
  PaiBotError,
} from "@paibot/shared";
import { and, asc, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  AUFTRAG_END_STATUS,
  AUFTRAG_OFFENE_STATUS,
  type Auftrag,
  type AuftragId,
  auftraege,
  auftragZuschlaege,
  bots,
  messages,
  runs,
  settings,
} from "../schema";
import type { AUFTRAG_ARTEN_DB, AUFTRAG_STATUS } from "../schema/werte";
import { feldFehler, SQLSTATE, StatuswechselError, standardFehler, uebersetzen } from "./fehler";

export type AuftragArt = (typeof AUFTRAG_ARTEN_DB)[number];
export type AuftragStatus = (typeof AUFTRAG_STATUS)[number];
export type AuftragEndStatus = (typeof AUFTRAG_END_STATUS)[number];

/**
 * Geber eines Auftrags, den du selbst ausgelöst hast (jede Wurzel; `auftraege_wurzel_vom_besitzer`).
 * Als Konstante, damit auch Pakete, in denen dieser Text selbst nicht stehen darf (Worker,
 * Bot-Pakete), die Spalte setzen können; ein Akteur fürs Tor entsteht daraus nie.
 */
export const GEBER_PERSON = "besitzer" as const;

/**
 * Erlaubte Wege: Zielstand → Stände, aus denen man dorthin wechseln darf (wie der Trigger
 * `auftraege_regeln`). Aus `fertig` geht es nur für die Wurzel zurück nach `arbeitet`
 * (du gibst das Ergebnis zurück); das prüft `statusSetzen` zusätzlich.
 */
export const AUFTRAG_TRANSITIONS: Readonly<Record<AuftragStatus, readonly AuftragStatus[]>> = {
  gefragt: [],
  arbeitet: ["gefragt", "wartet_auf_dich", "fertig"],
  wartet_auf_dich: ["arbeitet"],
  fertig: ["arbeitet", "wartet_auf_dich"],
  gescheitert: ["gefragt", "arbeitet", "wartet_auf_dich"],
  abgelehnt: ["gefragt"],
  abgebrochen: ["gefragt", "arbeitet", "wartet_auf_dich"],
};

/** Darf ein Auftrag dieser Art von `von` nach `nach` wechseln? */
export function canTransition(art: AuftragArt, von: AuftragStatus, nach: AuftragStatus): boolean {
  if (von === "fertig" && art !== "wurzel") return false;
  return AUFTRAG_TRANSITIONS[nach].includes(von);
}

export function istEnde(status: AuftragStatus): status is AuftragEndStatus {
  return (AUFTRAG_END_STATUS as readonly string[]).includes(status);
}

export interface AuftragCreate {
  id?: AuftragId;
  art: AuftragArt;
  /** Eltern-Auftrag; fehlt genau bei der Wurzel. */
  parentAuftragId?: AuftragId;
  conversationId: ConversationId;
  /** Empfänger, der unter dem Auftrag arbeitet. */
  botId: BotId;
  /** Geber; fehlt bei `rueckkehr`, `sammeln` und `rueckmeldung` (legt der Server an). */
  geber?: Actor;
  /** Bereinigter Zettel (höchstens 2 000 Zeichen). */
  zettel?: string;
  fertigWenn?: string;
  /** Entscheidung des Tors, die den Auftrag erlaubt (Pflicht). */
  actionId: ActionId;
  /** Gesetzt, wenn der Auftrag sich auf fremde Inhalte stützt; ein Kind erbt es ohnehin. */
  belastet?: boolean;
}

/**
 * Legt einen Auftrag an (Stand `gefragt`). Die Wurzel des Baums kommt aus dem Eltern-Auftrag, die
 * Not-Aus-Epoche aus den Einstellungen, beides in derselben Anweisung. Eine zweite Anlage mit
 * derselben Entscheidung, Art und demselben Empfänger (Neustart) gibt `eingabe_ungueltig`
 * (Feld `actionId`); fehlt die passende Entscheidung oder ist der Not-Aus an, `abgelehnt`.
 */
export async function anlegen(db: Database, input: AuftragCreate): Promise<Auftrag> {
  const id = input.id ?? newId("auftrag");
  const rootId =
    input.parentAuftragId === undefined
      ? sql`${id}`
      : sql`(select a.root_id from ${auftraege} a where a.id = ${input.parentAuftragId})`;
  const [row] = await uebersetzen(
    () =>
      db
        .insert(auftraege)
        .values({
          id,
          art: input.art,
          parentAuftragId: input.parentAuftragId ?? null,
          rootId,
          conversationId: input.conversationId,
          botId: input.botId,
          geber: input.geber ?? null,
          zettel: input.zettel ?? "",
          fertigWenn: input.fertigWenn ?? "",
          actionId: input.actionId,
          notausEpoche: sql`(select s.notaus_epoche from ${settings} s where s.id = 'singleton')`,
          belastet: input.belastet ?? false,
        })
        .returning(),
    (fehler) => {
      if (fehler.code === SQLSTATE.eindeutig) return feldFehler("actionId");
      if (fehler.code === SQLSTATE.verhindert) return new PaiBotError("abgelehnt");
      return standardFehler(fehler);
    },
  );
  if (row === undefined) throw new PaiBotError("intern");
  return row;
}

export async function get(db: Database, id: AuftragId): Promise<Auftrag | undefined> {
  const [row] = await db.select().from(auftraege).where(eq(auftraege.id, id));
  return row;
}

/**
 * Der Auftrag zu einer Entscheidung, Art und Empfänger – genau der Schlüssel des eindeutigen Index
 * `auftraege_einmal_je_entscheidung`. Damit lässt sich vor einer Entscheidung nachsehen, ob sie
 * schon gefallen ist: Läuft dieselbe Arbeit nach einem Absturz ein zweites Mal, steht der Auftrag
 * schon und es wird nicht erneut entschieden. Die Eindeutigkeit selbst setzt der Index durch, nicht
 * dieser Blick.
 */
export async function zuEntscheidung(
  db: Database,
  input: { actionId: ActionId; art: AuftragArt; botId: BotId },
): Promise<Auftrag | undefined> {
  const [row] = await db
    .select()
    .from(auftraege)
    .where(
      and(
        eq(auftraege.actionId, input.actionId),
        eq(auftraege.art, input.art),
        eq(auftraege.botId, input.botId),
      ),
    );
  return row;
}

/**
 * Die zuletzt angelegte Wurzel eines Fadens, deren Baum noch offen ist (die Wurzel selbst hat
 * einen offenen Stand). `undefined`, wenn der Faden gerade keinen laufenden Baum hat.
 */
export async function offeneWurzel(
  db: Database,
  conversationId: ConversationId,
): Promise<Auftrag | undefined> {
  const [row] = await db
    .select()
    .from(auftraege)
    .where(
      and(
        eq(auftraege.conversationId, conversationId),
        eq(auftraege.art, "wurzel"),
        inArray(auftraege.status, [...AUFTRAG_OFFENE_STATUS]),
      ),
    )
    .orderBy(desc(auftraege.createdAt), desc(auftraege.id))
    .limit(1);
  return row;
}

/**
 * Die zuletzt angelegte Wurzel eines Fadens, gleich in welchem Stand. Gibst du ein Ergebnis zurück,
 * ist das diese Wurzel – auch wenn sie schon `fertig` ist.
 */
export async function letzteWurzel(
  db: Database,
  conversationId: ConversationId,
): Promise<Auftrag | undefined> {
  const [row] = await db
    .select()
    .from(auftraege)
    .where(and(eq(auftraege.conversationId, conversationId), eq(auftraege.art, "wurzel")))
    .orderBy(desc(auftraege.createdAt), desc(auftraege.id))
    .limit(1);
  return row;
}

/** Alle Aufträge eines Baums, in der Reihenfolge ihres Anlegens. */
export async function baum(db: Database, rootId: AuftragId): Promise<Auftrag[]> {
  return db
    .select()
    .from(auftraege)
    .where(eq(auftraege.rootId, rootId))
    .orderBy(asc(auftraege.createdAt), asc(auftraege.id));
}

/**
 * Wechselt den Stand in einer bedingten Anweisung (nur, wenn der Auftrag noch `von` hat). Ein
 * Endzustand setzt das Ende und den Grund; ein Weg zurück nach `arbeitet` leert beide. Gibt es den
 * Auftrag nicht, `nicht_gefunden`; hat er einen anderen Stand oder ist der Weg nicht erlaubt,
 * `StatuswechselError`.
 */
export async function statusSetzen(
  db: Database,
  id: AuftragId,
  input: { von: AuftragStatus; nach: AuftragStatus; grund?: string; now?: Date },
): Promise<Auftrag> {
  if (!AUFTRAG_TRANSITIONS[input.nach].includes(input.von)) {
    throw new StatuswechselError("auftrag", id, input.von, input.nach);
  }
  const ende = istEnde(input.nach);
  const now = input.now ?? new Date();
  const [row] = await uebersetzen(
    () =>
      db
        .update(auftraege)
        .set({
          status: input.nach,
          finishedAt: ende ? now : null,
          endGrund: ende ? (input.grund ?? null) : null,
          updatedAt: now,
        })
        .where(
          and(
            eq(auftraege.id, id),
            eq(auftraege.status, input.von),
            input.von === "fertig" ? eq(auftraege.art, "wurzel") : sql`true`,
          ),
        )
        .returning(),
    (fehler) =>
      fehler.code === SQLSTATE.verhindert
        ? new StatuswechselError("auftrag", id, input.von, input.nach)
        : standardFehler(fehler),
  );
  if (row !== undefined) return row;
  const vorhanden = await get(db, id);
  if (vorhanden === undefined) throw new PaiBotError("nicht_gefunden");
  throw new StatuswechselError("auftrag", id, vorhanden.status, input.nach);
}

/** Zählt eine Rückfrage an dich unter diesem Auftrag (der Zähler wird nie kleiner). */
export async function rueckfrageZaehlen(db: Database, id: AuftragId): Promise<number> {
  const [row] = await db
    .update(auftraege)
    .set({ rueckfragen: sql`${auftraege.rueckfragen} + 1`, updatedAt: new Date() })
    .where(eq(auftraege.id, id))
    .returning({ n: auftraege.rueckfragen });
  if (row === undefined) throw new PaiBotError("nicht_gefunden");
  return row.n;
}

/** Zählt eine Bitte um Zulieferung aus diesem Auftrag. */
export async function bitteZaehlen(db: Database, id: AuftragId): Promise<number> {
  const [row] = await db
    .update(auftraege)
    .set({ bitten: sql`${auftraege.bitten} + 1`, updatedAt: new Date() })
    .where(eq(auftraege.id, id))
    .returning({ n: auftraege.bitten });
  if (row === undefined) throw new PaiBotError("nicht_gefunden");
  return row.n;
}

/** Kennzeichnet den Auftrag als belastet (nur setzen, nie zurücknehmen). */
export async function belasten(db: Database, id: AuftragId): Promise<void> {
  await db
    .update(auftraege)
    .set({ belastet: true, updatedAt: new Date() })
    .where(and(eq(auftraege.id, id), eq(auftraege.belastet, false)));
}

/**
 * Hängt einen Zuschlag von 10 000 Token an den Baum (mit deiner erlaubten Entscheidung
 * `auftrag.budget_erhoehen`). Die Nummer vergibt die Datenbank; der sechste Zuschlag scheitert an
 * ihrer Prüfregel und wird zu `limit_erreicht`; ohne passende Entscheidung `abgelehnt`.
 */
export async function zuschlagAnhaengen(
  db: Database,
  rootId: AuftragId,
  actionId: ActionId,
): Promise<{ nr: number; tokens: number }> {
  const [row] = await uebersetzen(
    () =>
      db
        .insert(auftragZuschlaege)
        .values({ auftragRootId: rootId, nr: 0, actionId })
        .returning({ nr: auftragZuschlaege.nr, tokens: auftragZuschlaege.tokens }),
    (fehler) => {
      if (fehler.code === SQLSTATE.pruefbedingung) return new PaiBotError("limit_erreicht");
      if (fehler.code === SQLSTATE.eindeutig) return feldFehler("actionId");
      if (fehler.code === SQLSTATE.verhindert) return new PaiBotError("abgelehnt");
      return standardFehler(fehler);
    },
  );
  if (row === undefined) throw new PaiBotError("intern");
  return row;
}

/** Zahl und Summe der Zuschläge eines Baums (für G-11 „Grenze + Summe“ und G-46). */
export async function zuschlaege(
  db: Database,
  rootId: AuftragId,
): Promise<{ anzahl: number; tokens: number }> {
  const [row] = await db
    .select({
      anzahl: count(),
      tokens: sql<string>`coalesce(sum(${auftragZuschlaege.tokens}), 0)::text`,
    })
    .from(auftragZuschlaege)
    .where(eq(auftragZuschlaege.auftragRootId, rootId));
  return { anzahl: row?.anzahl ?? 0, tokens: Number(row?.tokens ?? 0) };
}

/**
 * Aufträge eines Gebers an ein Mitglied in einem Baum (Übergaben und Rückgaben), gezählt aus den
 * Zeilen; eine Spalte dafür gibt es nicht. Bitten und die Arten des Servers zählen nicht mit.
 */
export async function auftraegeAnMitglied(
  db: Database,
  input: { rootId: AuftragId; botId: BotId; geber: Actor },
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(auftraege)
    .where(
      and(
        eq(auftraege.rootId, input.rootId),
        eq(auftraege.botId, input.botId),
        eq(auftraege.geber, input.geber),
        inArray(auftraege.art, ["uebergabe", "rueckgabe"]),
      ),
    );
  return row?.n ?? 0;
}

/**
 * Bricht alle offenen Aufträge in einer Anweisung ab (Grund als fester Text). `bereich` schränkt
 * ein: ohne Angabe alle offenen Aufträge der Installation (zweite Transaktion des Not-Aus), mit
 * `rootId` nur den einen Baum (Stoppen je Faden, „du hast übernommen“); mit `ohneWurzel` bleibt
 * die Wurzel selbst stehen (Abnehmen und Zurückgeben setzen sie danach). Liefert die Kennungen der
 * Aufträge, die dadurch geendet haben – auch, wenn es keine gab.
 *
 * Das ist Aufräumarbeit, keine Sicherheit: Dass nach dem Not-Aus kein Lauf mehr startet, setzen
 * die Epoche am Auftrag und der Trigger `runs_auftrag` durch, nicht dieser Abbruch.
 */
export async function offeneAbbrechen(
  db: Database,
  input: { grund: string; rootId?: AuftragId; now?: Date; ohneWurzel?: boolean },
): Promise<AuftragId[]> {
  const now = input.now ?? new Date();
  const rows = await uebersetzen(
    () =>
      db
        .update(auftraege)
        .set({ status: "abgebrochen", finishedAt: now, endGrund: input.grund, updatedAt: now })
        .where(
          and(
            inArray(auftraege.status, [...AUFTRAG_OFFENE_STATUS]),
            input.rootId === undefined ? sql`true` : eq(auftraege.rootId, input.rootId),
            input.ohneWurzel === true ? ne(auftraege.art, "wurzel") : sql`true`,
          ),
        )
        .returning({ id: auftraege.id }),
    standardFehler,
  );
  return rows.map((r) => r.id);
}

/**
 * Token aller Läufe eines Auftragsbaums (Eingabe plus Ausgabe der Nachrichten dieser Läufe), für
 * den Fakt `baumTokens` der Grenze G-11. Gezählt wird aus den Nachrichten, nicht aus einem eigenen
 * Zähler: So kann keine zweite Stelle davon abweichen.
 */
export async function baumTokens(db: Database, rootId: AuftragId): Promise<number> {
  const [row] = await db
    .select({
      tokens: sql<string>`coalesce(sum(coalesce(${messages.tokensIn}, 0) + coalesce(${messages.tokensOut}, 0)), 0)::text`,
    })
    .from(messages)
    .innerJoin(runs, eq(runs.id, messages.runId))
    .where(eq(runs.auftragRootId, rootId));
  return Number(row?.tokens ?? 0);
}

/**
 * Legt den Folge-Auftrag eines Baums in **einer** bedingten Anweisung an: Er entsteht nur, wenn
 * der Not-Aus aus ist, die Not-Aus-Epoche noch die der Wurzel ist, die Wurzel nicht beendet wurde
 * und der Empfänger nicht pausiert ist. Fällt eine der Bedingungen weg, entsteht nichts und die
 * Funktion liefert `undefined`; es gibt keinen zweiten Weg mit einer eigenen Vorab-Prüfung, die
 * zwischen Lesen und Schreiben veralten könnte.
 */
export async function folgeAnlegenBedingt(
  db: Database,
  input: AuftragCreate & { parentAuftragId: AuftragId },
): Promise<Auftrag | undefined> {
  const id = input.id ?? newId("auftrag");
  await uebersetzen(
    () =>
      db.execute(sql`
        insert into ${auftraege}
          (id, art, parent_auftrag_id, root_id, conversation_id, bot_id, geber, zettel,
           fertig_wenn, action_id, notaus_epoche, belastet)
        select ${id}, ${input.art}, ${input.parentAuftragId}, eltern.root_id,
               ${input.conversationId}, ${input.botId}, ${input.geber ?? null},
               ${input.zettel ?? ""}, ${input.fertigWenn ?? ""}, ${input.actionId},
               s.notaus_epoche, ${input.belastet ?? false}
          from ${auftraege} eltern
          join ${auftraege} wurzel on wurzel.id = eltern.root_id
          join ${settings} s on s.id = 'singleton'
          join ${bots} empfaenger on empfaenger.id = ${input.botId}
         where eltern.id = ${input.parentAuftragId}
           and not s.kill_switch
           and s.notaus_epoche = wurzel.notaus_epoche
           and wurzel.status in ('gefragt', 'arbeitet', 'wartet_auf_dich')
           and not empfaenger.paused
      `),
    (fehler) => {
      if (fehler.code === SQLSTATE.eindeutig) return feldFehler("actionId");
      if (fehler.code === SQLSTATE.verhindert) return new PaiBotError("abgelehnt");
      return standardFehler(fehler);
    },
  );
  // Zurückgelesen statt `returning`: Der Treiber liefert bei einer rohen Anweisung die Spalten in
  // der Form der Datenbank, nicht in der des Schemas. Hat die Bedingung nicht gegriffen, gibt es
  // die Zeile nicht und `get` liefert `undefined`.
  return get(db, id);
}

/** Offene Unter-Aufträge eines Auftrags (für die Breite G-41). */
export async function offeneKinder(db: Database, id: AuftragId): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(auftraege)
    .where(
      and(eq(auftraege.parentAuftragId, id), inArray(auftraege.status, [...AUFTRAG_OFFENE_STATUS])),
    );
  return row?.n ?? 0;
}
