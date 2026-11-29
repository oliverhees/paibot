/**
 * PaiBot – deine Nachricht in einem Faden: Wer antwortet, entscheiden die Raum-Regeln (ohne `@`
 * die Leitung, mit `@` die Genannten nacheinander), nicht ein Modell. Erlaubt das Tor die
 * Nachricht, entstehen in EINER Transaktion die Nachricht, das Ende des alten Baums, die neue
 * Wurzel, der erste Lauf und sein Auftrag in der Warteschlange.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import {
  type AntwortHinweis,
  type Antwortvorschlag,
  bestimmeAntworter,
  bewerteBesitzerNachricht,
  erkenneErwaehnungen,
  type RaumBot,
  STANDARD_MAX_ERWAEHNUNGEN,
} from "@paibot/agents/raum";
import { type Database, repo } from "@paibot/db";
import { botActor } from "@paibot/shared/aktionen";
import { PaiBotError } from "@paibot/shared/fehler";
import {
  type BotId,
  type ConversationId,
  type MessageId,
  newId,
  type RunId,
} from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { zettelBereinigen } from "@paibot/shared/zettel";
import type { RoutenKontext } from "../api/route";
import type { Einreihen } from "../warteschlange";

/**
 * Grund, mit dem der alte Baum endet, wenn du mitten im Faden schreibst („du hast übernommen“).
 * Fester Code im Format der Fehlercodes – die Datenbank lässt in `auftraege.end_grund` nichts
 * anderes zu (`auftraege_end_grund_format`). Der Satz dazu steht in der Anzeige, nicht hier, und
 * kein Modell setzt ihn je.
 */
export const GRUND_UEBERNOMMEN = "besitzer_uebernimmt";

/**
 * Feste Hinweise, wenn im Faden niemand antwortet. Sie stehen hier und nicht im Modell: Sie sagen
 * der Person, warum nichts passiert, und sind nie Text eines Bots.
 */
export const OHNE_ANTWORTER: Readonly<Record<AntwortHinweis["grund"] | "niemand", string>> = {
  niemand:
    "Niemand aus dem Team ist angesprochen – die Nachricht steht im Faden, es antwortet niemand.",
  unbekannt: "Diesen Namen gibt es im Team nicht – es antwortet niemand.",
  aehnlicher_name: "Der Name ist nicht genau geschrieben – es antwortet niemand.",
  mehrdeutig: "Zwei Bots heißen gleich – sprich einen von beiden anders an.",
  nicht_im_team: "Dieser Bot gehört nicht zu diesem Team – es antwortet niemand.",
  pausiert: "Der angesprochene Bot ist angehalten – es antwortet niemand.",
  leitung_pausiert: "Die Leitung des Teams ist angehalten – es antwortet niemand.",
  keine_leitung: "Dieses Team hat keine Leitung – sprich ein Mitglied mit @Name an.",
  zu_viele_erwaehnungen: "Zu viele Namen auf einmal – sprich weniger Bots an.",
  text_gekuerzt: "Die Nachricht ist sehr lang; nach Namen wurde nur ihr Anfang durchsucht.",
};

/** Was die Route zurückgibt, wenn du im Faden geschrieben hast. */
export interface FadenNachricht {
  messageId: MessageId;
  /** Erster Lauf; fehlt, wenn niemand antwortet. */
  runId?: RunId;
  zeit: string;
  /** Bots, die der Reihe nach antworten, in ihrer Reihenfolge. */
  antworter: BotId[];
  /** Fester Hinweis, wenn niemand antwortet bzw. eine Erwähnung ins Leere ging. */
  hinweis?: string;
  /** Beginnt die Nachricht einen neuen Auftragsbaum? */
  neueWurzel: boolean;
}

function zuRaumBot(bot: { id: BotId; name: string; paused: boolean }): RaumBot {
  return { id: bot.id, name: bot.name, pausiert: bot.paused };
}

/**
 * Ist der Bot, der antworten soll, angehalten (G-15)? Wer pausiert ist, steht nie in `antworter` –
 * darum zählt hier nur der Fall „angesprochen, aber angehalten“. Eine Nachricht, die niemanden
 * anspricht, hält kein Bot auf; sie steht im Faden und bleibt ohne Antwort.
 */
export function antworterPausiert(vorschlag: Antwortvorschlag): boolean {
  if (vorschlag.antworter.length > 0) return false;
  return vorschlag.hinweise.some((h) => h.grund === "pausiert" || h.grund === "leitung_pausiert");
}

/** Der feste Hinweis zu einem Vorschlag ohne Antworter; `undefined`, wenn jemand antwortet. */
export function hinweisText(vorschlag: Antwortvorschlag): string | undefined {
  if (vorschlag.antworter.length > 0) return undefined;
  const erster = vorschlag.hinweise[0];
  return erster === undefined ? OHNE_ANTWORTER.niemand : OHNE_ANTWORTER[erster.grund];
}

/** Alles, was die Entscheidung über eine Nachricht im Faden braucht, frisch aus der Datenbank. */
interface FadenLage {
  vorhanden: boolean;
  mitglieder: RaumBot[];
  andereBots: RaumBot[];
  leitungId: string | null;
  hoechstensErwaehnungen: number;
}

async function ladeLage(db: Database, conversationId: ConversationId): Promise<FadenLage> {
  const einstellungen = await repo.settings.auftragsEinstellungen(db);
  const hoechstens = einstellungen?.erwaehnungenJeNachricht ?? STANDARD_MAX_ERWAEHNUNGEN;
  const leer = {
    vorhanden: false,
    mitglieder: [],
    andereBots: [],
    leitungId: null,
    hoechstensErwaehnungen: hoechstens,
  };
  const faden = await repo.faeden.get(db, conversationId);
  if (faden === undefined) return leer;
  const team = await repo.teams.get(db, faden.teamId);
  const alle = await repo.bots.list(db);
  return {
    vorhanden: true,
    mitglieder: alle.filter((b) => b.teamId === faden.teamId).map(zuRaumBot),
    andereBots: alle.filter((b) => b.teamId !== faden.teamId).map(zuRaumBot),
    leitungId: team?.leadBotId ?? null,
    hoechstensErwaehnungen: hoechstens,
  };
}

/**
 * Ist der Bot, der dich gefragt hat, angehalten (G-15)? Beantwortest du seine Frage, gehen die
 * Raum-Regeln über `bestimmeAntworter` gar nicht erst: Dran ist allein der Fragende. Sein Stand
 * muss trotzdem ans Tor, sonst liefe ein angehaltener Bot weiter, nur weil er einmal gefragt hat.
 * Der Stand kommt aus derselben frisch gelesenen Liste wie der Vorschlag.
 *
 * Die beiden Listen zusammen sind `repo.bots.list`, also alle Bots: Ein Bot, den sie nicht kennen,
 * ist gelöscht. Weil ein Bot mit Läufen sich nicht löschen lässt (`repo.bots.remove`), kann das
 * hier nicht eintreten. Fällt die Annahme einmal, gilt der Bot als angehalten und das Tor lehnt
 * ab – ein unbekannter Stand darf bei einem Schalter nie „frei“ bedeuten.
 */
export function botAngehalten(lage: FadenLage, botId: BotId): boolean {
  const bot = [...lage.mitglieder, ...lage.andereBots].find((b) => b.id === botId);
  return bot?.pausiert ?? true;
}

/**
 * `POST /api/unterhaltungen/:id/nachrichten` in einem Faden. Der Weg unterscheidet sich vom
 * Direkt-Chat an drei Stellen:
 *
 * 1. **Wer antwortet** entscheiden die Raum-Regeln vor dem Tor (`bestimmeAntworter`); das Tor
 *    bekommt die Zahl der gültigen Erwähnungen als Fakt (G-38) und den Zustand des Antworters
 *    (G-15). Antwortet niemand, entsteht trotzdem deine Nachricht – mit festem Hinweis, ohne Lauf.
 * 2. **Welcher Baum** gilt, entscheidet `bewerteBesitzerNachricht`: Beantwortet deine Nachricht
 *    eine offene Frage dieses Fadens, läuft der alte Baum weiter und der fragende Bot ist dran;
 *    sonst übernimmst du – der alte Baum endet `abgebrochen` („du hast übernommen“) und es beginnt
 *    eine neue Wurzel. Damit fallen auch alle noch nicht gestarteten Schritte der Bots weg: Ein
 *    Folge-Auftrag entsteht nur unter einer offenen Wurzel.
 * 3. **Der Lauf** hängt immer an einem Auftrag (`repo.runs.createFuerAuftrag`), nie frei an der
 *    Unterhaltung.
 *
 * Solange im Faden ein Lauf arbeitet, lehnt das Tor deine Nachricht ab (V-02, `lauf_aktiv`): Ein
 * laufender Lauf wird nie still fortgesetzt, und zwei Läufe eines Baums gibt es nicht.
 */
export async function nachrichtImFaden(
  k: RoutenKontext<"nachrichtSenden">,
  einreihen: Einreihen,
  id: ConversationId,
  text: string,
): Promise<FadenNachricht> {
  if (k.nachweis === undefined) throw new PaiBotError("nicht_angemeldet");
  const settings = await repo.settings.get(k.db);
  const lage = await ladeLage(k.db, id);
  const vorschlag = bestimmeAntworter("besitzer", text, {
    mitglieder: lage.mitglieder,
    leitungId: lage.leitungId,
    andereBots: lage.andereBots,
    hoechstensErwaehnungen: lage.hoechstensErwaehnungen,
  });
  // Die Zahl der gültigen Erwähnungen für G-38 kommt aus der Erkennung selbst: `bestimmeAntworter`
  // lässt bei „zu viele“ niemanden antworten, das Tor soll aber die echte Zahl sehen.
  const erkannt = erkenneErwaehnungen(text, lage.mitglieder, {
    andereBots: lage.andereBots,
    hoechstens: lage.hoechstensErwaehnungen,
  });
  const frage = lage.vorhanden ? await repo.messages.offeneFrage(k.db, id) : undefined;
  const wurzel = lage.vorhanden ? await repo.auftraege.offeneWurzel(k.db, id) : undefined;
  const bewertung = bewerteBesitzerNachricht({
    offeneFrageImFaden: frage !== undefined,
    baumOffen: wurzel !== undefined,
  });
  // Antwort auf eine offene Frage: dran ist der Bot, der gefragt hat – nicht die Leitung und auch
  // kein erwähnter Bot. Er wartet auf genau diese Antwort.
  const gefragter =
    bewertung.neueWurzel || frage === undefined
      ? undefined
      : await repo.auftraege.get(k.db, frage.auftragId);
  const fortsetzung = gefragter !== undefined;
  const empfaenger = fortsetzung ? gefragter.botId : vorschlag.antworter[0]?.id;
  const aktiv = lage.vorhanden ? await repo.runs.getActive(k.db, id) : undefined;
  const messageId = newId("message");
  const zettel = zettelBereinigen(text);
  await einreihen.bereit();
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "nachricht.senden", target: { conversationId: id, messageId } },
    {
      inputChars: text.length,
      maxInputChars: LIMITS.messageChars,
      conversationExists: lage.vorhanden,
      runActive: aktiv !== undefined,
      // Ohne Einstellungs-Zeile ist die Einrichtung nicht abgeschlossen; dann gibt es weder Team
      // noch Faden und dieser Weg wird nie erreicht. Fiele die Zeile doch einmal aus, gilt der
      // Not-Aus als eingeschaltet: Ein unbekannter Stand darf beim Ausschalter nie „frei“ heißen.
      killSwitch: settings?.killSwitch ?? true,
      botPaused:
        gefragter === undefined
          ? antworterPausiert(vorschlag)
          : botAngehalten(lage, gefragter.botId),
      conversationKind: "faden",
      erwaehnungen: erkannt.gueltig.length,
      maxErwaehnungen: lage.hoechstensErwaehnungen,
    },
    async (entscheidung) => {
      const value = await k.db.transaction(async (tx) => {
        const nachricht = await repo.messages.insert(tx, {
          id: messageId,
          conversationId: id,
          role: "user",
          content: text,
          // Antwort auf eine offene Frage: Bezug und Auftrag der Frage, damit sie nicht offen
          // bleibt und der Baum weiterläuft (sonst begänne gleich darunter eine neue Wurzel).
          ...(fortsetzung && frage !== undefined
            ? {
                origin: "vorschlag" as const,
                frageBezug: frage.messageId,
                auftragId: frage.auftragId,
              }
            : {}),
        });
        if (bewertung.alterBaum === "endet_abgebrochen" && wurzel !== undefined) {
          await repo.auftraege.offeneAbbrechen(tx, {
            grund: GRUND_UEBERNOMMEN,
            rootId: wurzel.rootId,
            now: k.dienste.uhr.now(),
          });
        }
        await repo.events.append(tx, {
          conversationId: id,
          type: "message.created",
          data: { messageId: nachricht.id, role: "user", text },
        });
        if (empfaenger === undefined) {
          // Niemand ist dran: Der Faden wartet auf dich, der Stab bleibt bei dir.
          await repo.faeden.standSetzen(tx, id, {
            stand: "wartet_auf_dich",
            stabBei: repo.faeden.STAB_PERSON,
          });
          return { messageId: nachricht.id, zeit: nachricht.createdAt };
        }
        const auftrag =
          gefragter ??
          (await repo.auftraege.anlegen(tx, {
            art: "wurzel",
            conversationId: id,
            botId: empfaenger as BotId,
            geber: repo.auftraege.GEBER_PERSON,
            zettel,
            actionId: entscheidung.actionId,
          }));
        const lauf = await repo.runs.createFuerAuftrag(tx, {
          conversationId: id,
          triggerMessageId: nachricht.id,
          botId: auftrag.botId,
          auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: auftrag.belastet },
          von: fortsetzung ? "wartet_auf_dich" : "gefragt",
        });
        await repo.faeden.standSetzen(tx, id, {
          stand: "laufend",
          stabBei: botActor(auftrag.botId),
        });
        await repo.events.append(tx, {
          conversationId: id,
          type: "run.queued",
          data: { runId: lauf.id },
        });
        await einreihen.lauf({ runId: lauf.id, conversationId: id }, tx);
        return { messageId: nachricht.id, runId: lauf.id, zeit: nachricht.createdAt };
      });
      return { value, result: { status: "ok" } };
    },
  );
  const hinweis = fortsetzung ? undefined : hinweisText(vorschlag);
  return {
    ...ergebnis.value,
    antworter:
      fortsetzung && gefragter !== undefined
        ? [gefragter.botId]
        : vorschlag.antworter.map((b) => b.id as BotId),
    ...(hinweis === undefined ? {} : { hinweis }),
    neueWurzel: bewertung.neueWurzel,
  };
}
