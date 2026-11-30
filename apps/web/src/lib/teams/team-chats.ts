/**
 * PaiBot – lädt, was die Team-Seite über die Team-Chats zeigt: die Fäden des Teams, den Not-Aus
 * und je Bot seine bisherigen Einzel-Chats (die gehören nicht zum Team-Chat, bleiben aber hier
 * erreichbar).
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { type Database, repo } from "@paibot/db";
import type { BotId, TeamId } from "@paibot/shared/ids";
import { reinerText } from "@paibot/ui";
import { unterhaltungsAdresse } from "../chat/pfade";
import { notAusAn } from "../notaus/notaus";
import { ladeFaedenEinesTeams } from "./faeden-laden";
import { type FadenKurz, TITEL_MAX } from "./faeden-leiste";

/** So viele Einzel-Chats je Bot zeigt die Team-Seite; alle übrigen findet die Suche. */
export const EINZEL_CHATS_JE_BOT = 5;

export interface EinzelChat {
  id: string;
  titel: string;
  href: string;
}

export interface TeamChatsDaten {
  faeden: FadenKurz[];
  notAus: boolean;
  /** Kennung des Bots → seine letzten Einzel-Chats, zuletzt benutzte zuerst. */
  einzelChats: Record<string, EinzelChat[]>;
}

export async function ladeTeamChats(
  db: Database,
  teamId: TeamId,
  botIds: readonly string[],
): Promise<TeamChatsDaten> {
  const [faeden, notAus, listen] = await Promise.all([
    ladeFaedenEinesTeams(db, teamId),
    notAusAn(db),
    Promise.all(
      botIds.map((botId) =>
        repo.conversations.list(db, { botId: botId as BotId, limit: EINZEL_CHATS_JE_BOT }),
      ),
    ),
  ]);
  const einzelChats = Object.fromEntries(
    botIds.map((botId, i) => [
      botId,
      (listen[i] ?? []).map((u) => ({
        id: u.id,
        titel: reinerText(u.title, TITEL_MAX).replace(/\s+/g, " "),
        href: unterhaltungsAdresse(u.id),
      })),
    ]),
  );
  return { faeden, notAus, einzelChats };
}
