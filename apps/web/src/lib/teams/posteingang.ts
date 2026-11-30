/**
 * PaiBot – Posteingang „Wartet auf dich“: offene Fragen der Bots und Abnahmen aus allen
 * Team-Chats. Liest nur – kein Tor, kein Beleg. Bot-Text kommt roh und mit Kennzeichen „fremd“
 * zurück; die Oberfläche zeigt ihn nur als reinen Text.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { type Database, repo } from "@paibot/db";
import type { RoutenAktion } from "../api/route";

/** So viele Fäden je Team werden auf Wartendes durchgesehen (zuletzt benutzte zuerst). */
export const FAEDEN_JE_TEAM_IM_POSTEINGANG = 50;

export interface PosteingangFrage {
  fadenId: string;
  fadenTitel: string;
  teamName: string;
  messageId: string;
  /** Name des fragenden Bots; leer, wenn der Bot nicht mehr da ist. */
  botName: string;
  text: string;
  untrusted: boolean;
  zeit: string;
}

export interface PosteingangAbnahme {
  fadenId: string;
  fadenTitel: string;
  teamName: string;
}

export interface Posteingang {
  fragen: PosteingangFrage[];
  abnahmen: PosteingangAbnahme[];
  notAus: boolean;
}

const LESESTAND = { isolationLevel: "repeatable read", accessMode: "read only" } as const;

/**
 * Was auf dich wartet. Eine Frage ist offen, solange ihr Auftrag auf dich wartet und keine deiner
 * Nachrichten sie beantwortet (`repo.messages.offeneFrage`). Eine Abnahme wartet, solange der
 * Faden im Stand `wartet_auf_abnahme` steht; ein Faden, der auf dich wartet, ohne eine Frage
 * gestellt zu haben, gilt als Ergebnis, das du abnehmen kannst – außer er hat noch keinen Auftrag
 * (frisch angelegt, wartet auf deine erste Nachricht).
 */
export async function ladePosteingang(db: Database): Promise<Posteingang> {
  return db.transaction(async (tx) => {
    const [teams, bots, settings] = await Promise.all([
      repo.teams.list(tx),
      repo.bots.list(tx),
      repo.settings.get(tx),
    ]);
    const botName = new Map(bots.map((b) => [b.id as string, b.name]));
    const fragen: PosteingangFrage[] = [];
    const abnahmen: PosteingangAbnahme[] = [];
    for (const team of teams) {
      const faeden = await repo.faeden.listeJeTeam(tx, team.id, {
        limit: FAEDEN_JE_TEAM_IM_POSTEINGANG,
      });
      for (const f of faeden) {
        if (f.stand !== "wartet_auf_dich" && f.stand !== "wartet_auf_abnahme") continue;
        const basis = { fadenId: f.conversationId, fadenTitel: f.title, teamName: team.name };
        const offen =
          f.stand === "wartet_auf_dich"
            ? await repo.messages.offeneFrage(tx, f.conversationId)
            : undefined;
        if (offen === undefined) {
          // Ein frischer Faden wartet auf deine erste Nachricht: noch nichts geliefert, nichts
          // abzunehmen.
          if (
            f.stand === "wartet_auf_dich" &&
            (await repo.auftraege.letzteWurzel(tx, f.conversationId)) === undefined
          ) {
            continue;
          }
          abnahmen.push(basis);
          continue;
        }
        const [nachricht, auftrag] = await Promise.all([
          repo.messages.get(tx, offen.messageId),
          repo.auftraege.get(tx, offen.auftragId),
        ]);
        if (nachricht === undefined) continue;
        fragen.push({
          ...basis,
          messageId: nachricht.id,
          botName: auftrag === undefined ? "" : (botName.get(auftrag.botId) ?? ""),
          text: nachricht.content,
          untrusted: nachricht.untrusted === true,
          zeit: nachricht.createdAt,
        });
      }
    }
    return { fragen, abnahmen, notAus: settings?.killSwitch === true };
  }, LESESTAND);
}

/** `GET /api/posteingang`: was in allen Team-Chats auf dich wartet. */
export const posteingang: RoutenAktion<"posteingang"> = async (k) => ({
  daten: { posteingang: await ladePosteingang(k.db) },
});
