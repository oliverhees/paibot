/**
 * PaiBot – alles, was die Ansicht eines Fadens braucht, in einer Abfrage: Kopf, Team und Bots,
 * die Antworten mit ihrem Autor, die offenen Aufträge (wer dran ist), Budget und Zuschläge des
 * Auftragsbaums und der Not-Aus. Liest nur – kein Tor, kein Beleg. Wer dran ist und wie ein Bot
 * steht, kommt aus Aufträgen und Läufen, nie aus dem Text einer Antwort.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { type Database, repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type ConversationId, isId } from "@paibot/shared/ids";
import type { AvatarShape, BotColor } from "@paibot/shared/objekte";
import { MAX_ZUSCHLAEGE } from "@paibot/shared/tor-fassung-5";
import type { RoutenAktion } from "../api/route";
import { belegKurz } from "../chat/laden";
import type { ZeileAnzeige } from "../chat/typen";
import { istUnterbrochen, UNTERBROCHEN_TEXT } from "./kopf";
import { ladeZeilen } from "./zeilen";

/** So viele Antworten zeigt die Ansicht eines Fadens (die letzten). */
export const NACHRICHTEN_GRENZE = 300;
/** So viele Läufe werden gelesen, um jeder Antwort ihren Bot zuzuordnen. */
export const LAEUFE_GRENZE = 500;

export type FadenStandWert =
  | "laufend"
  | "wartet_auf_dich"
  | "wartet_auf_abnahme"
  | "fertig"
  | "abgebrochen"
  | "gescheitert";

export type AuftragStandWert =
  | "gefragt"
  | "arbeitet"
  | "wartet_auf_dich"
  | "fertig"
  | "gescheitert"
  | "abgelehnt"
  | "abgebrochen";

export interface AnsichtBotRoh {
  id: string;
  name: string;
  rolle: string;
  farbe: BotColor;
  form?: AvatarShape;
  pausiert: boolean;
}

export interface AnsichtNachrichtRoh {
  id: string;
  /** `user` (du) oder `assistant` (ein Bot). */
  rolle: "user" | "assistant" | "system";
  /** Autor einer Antwort, aus dem Lauf, zu dem sie gehört. */
  botId?: string;
  text: string;
  zeit: string;
  status: string;
  untrusted: boolean;
  /** `fest`: ein fester Text des Servers, kein Modell. */
  fest: boolean;
}

export interface AnsichtAuftragRoh {
  id: string;
  art: string;
  botId: string;
  status: AuftragStandWert;
}

export interface AnsichtBudgetRoh {
  /** Token aller Läufe des offenen Baums. */
  verbraucht: number;
  /** Grenze des Baums samt Zuschlägen. */
  grenze: number;
  zuschlaege: number;
  maxZuschlaege: number;
  /** Der Baum ist ausgeschöpft: Die Grenzen-Karte erscheint (Befund des Servers). */
  erreicht: boolean;
}

export interface FadenAnsichtDaten {
  id: string;
  titel: string;
  ziel: string;
  fertigWenn: readonly string[];
  abnahme: "besitzer" | "leitung" | "ohne";
  stand: FadenStandWert;
  stabBei: string | null;
  belastet: boolean;
  hinweis?: string;
  team: { id: string; name: string; leitungId: string | null };
  bots: AnsichtBotRoh[];
  nachrichten: AnsichtNachrichtRoh[];
  /** Aufträge des letzten Baums (offen und beendet), in der Reihenfolge ihres Anlegens. */
  auftraege: AnsichtAuftragRoh[];
  /** Fehlt, solange der Faden keinen Auftragsbaum hat. */
  budget?: AnsichtBudgetRoh;
  /** Läuft gerade eine Antwort, und von welchem Bot? */
  laeuft?: { botId: string };
  notAus: boolean;
  zeilen: Record<string, ZeileAnzeige[]>;
  /** Zeitzone der Instanz für Uhrzeiten im Verlauf. */
  zeitzone: string;
  /** Wurzel des letzten Auftragsbaums (für den Verweis auf seine Belege). */
  wurzelId?: string;
}

function fadenId(params: Readonly<Record<string, string>>): ConversationId {
  const id = params.id;
  if (!isId("conversation", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

const LESESTAND = { isolationLevel: "repeatable read", accessMode: "read only" } as const;

/** Liest die Ansicht; `undefined`, wenn die Unterhaltung kein Faden ist. */
export async function ladeFadenAnsicht(
  db: Database,
  id: ConversationId,
  jetzt: Date,
): Promise<FadenAnsichtDaten | undefined> {
  return db.transaction(async (tx) => {
    const faden = await repo.faeden.get(tx, id);
    if (faden === undefined) return undefined;
    const [team, unterhaltung, settings, einstellungen] = await Promise.all([
      repo.teams.get(tx, faden.teamId),
      repo.conversations.get(tx, id),
      repo.settings.get(tx),
      repo.settings.auftragsEinstellungen(tx),
    ]);
    const alleBots = await repo.bots.list(tx);
    const bots = alleBots.filter((b) => b.teamId === faden.teamId);
    const [nachrichten, laeufe, aktiv, wurzel, unterbrochen] = await Promise.all([
      repo.messages.listForConversation(tx, id, { nurAntworten: true }),
      repo.runs.listForConversation(tx, id, { limit: LAEUFE_GRENZE }),
      repo.runs.getActive(tx, id),
      repo.auftraege.letzteWurzel(tx, id),
      istUnterbrochen(tx, id, jetzt),
    ]);
    const botVonLauf = new Map(laeufe.map((l) => [l.id as string, l.botId as string]));
    const baum = wurzel === undefined ? [] : await repo.auftraege.baum(tx, wurzel.rootId);
    let budget: AnsichtBudgetRoh | undefined;
    if (wurzel !== undefined && einstellungen !== undefined) {
      const [verbraucht, zuschlag] = await Promise.all([
        repo.auftraege.baumTokens(tx, wurzel.rootId),
        repo.auftraege.zuschlaege(tx, wurzel.rootId),
      ]);
      const grenze = einstellungen.maxTokens + zuschlag.tokens;
      const offen = wurzel.status === "gefragt" || wurzel.status === "arbeitet";
      budget = {
        verbraucht,
        grenze,
        zuschlaege: zuschlag.anzahl,
        maxZuschlaege: MAX_ZUSCHLAEGE,
        erreicht: verbraucht >= grenze && (offen || wurzel.status === "wartet_auf_dich"),
      };
    }
    const zeilen = await ladeZeilen(tx, id, belegKurz);
    const letzte = nachrichten.slice(-NACHRICHTEN_GRENZE);
    return {
      id,
      titel: unterhaltung?.title ?? "",
      ziel: faden.goal,
      fertigWenn: faden.fertigWenn,
      abnahme: faden.acceptance,
      stand: faden.stand,
      stabBei: faden.stabBei ?? null,
      belastet: faden.belastet,
      ...(unterbrochen ? { hinweis: UNTERBROCHEN_TEXT } : {}),
      team: {
        id: faden.teamId,
        name: team?.name ?? "",
        leitungId: team?.leadBotId ?? null,
      },
      bots: bots.map((b) => ({
        id: b.id,
        name: b.name,
        rolle: b.role,
        farbe: b.color,
        form: b.avatarShape,
        pausiert: b.paused,
      })),
      nachrichten: letzte
        .filter((m) => m.role !== "system")
        .map((m) => {
          const botId = m.runId === undefined ? undefined : botVonLauf.get(m.runId);
          return {
            id: m.id,
            rolle: m.role,
            ...(m.role === "assistant" && botId !== undefined ? { botId } : {}),
            text: m.content,
            zeit: m.createdAt,
            status: m.status,
            untrusted: m.untrusted === true,
            fest: m.origin === "fest",
          };
        }),
      auftraege: baum.map((a) => ({
        id: a.id,
        art: a.art,
        botId: a.botId,
        status: a.status,
      })),
      ...(budget === undefined ? {} : { budget }),
      ...(aktiv === undefined ? {} : { laeuft: { botId: aktiv.botId } }),
      notAus: settings?.killSwitch === true,
      zeilen,
      zeitzone: settings?.timezone ?? "Europe/Berlin",
      ...(wurzel === undefined ? {} : { wurzelId: wurzel.rootId }),
    };
  }, LESESTAND);
}

/** `GET /api/unterhaltungen/:id/faden/ansicht`: die ganze Ansicht eines Fadens. */
export const fadenAnsicht: RoutenAktion<"fadenAnsicht"> = async (k) => {
  const id = fadenId(k.params);
  const daten = await ladeFadenAnsicht(k.db, id, k.dienste.uhr.now());
  if (daten === undefined) throw new PaiBotError("nicht_gefunden");
  return { daten: { ansicht: daten } };
};
