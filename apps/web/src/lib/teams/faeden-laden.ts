/**
 * PaiBot – lädt die Fäden (Team-Chats) je Team für Seitenleiste und Team-Seite.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { type Database, repo } from "@paibot/db";
import type { TeamId } from "@paibot/shared/ids";
import type { FadenKurz } from "./faeden-leiste";

/** So viele Fäden je Team lädt der Rahmen der App (zuletzt benutzte zuerst). */
export const FAEDEN_JE_TEAM = 50;

/** Fäden eines Teams in kurzer Form, zuletzt benutzte zuerst. */
export async function ladeFaedenEinesTeams(
  db: Database,
  teamId: TeamId,
  limit = FAEDEN_JE_TEAM,
): Promise<FadenKurz[]> {
  const liste = await repo.faeden.listeJeTeam(db, teamId, { limit });
  return liste.map((f) => ({ id: f.conversationId, titel: f.title, stand: f.stand }));
}

/** Fäden aller übergebenen Teams, je Kennung des Teams. */
export async function ladeTeamFaeden(
  db: Database,
  teamIds: readonly TeamId[],
): Promise<Record<string, FadenKurz[]>> {
  const listen = await Promise.all(teamIds.map((id) => ladeFaedenEinesTeams(db, id)));
  return Object.fromEntries(teamIds.map((id, i) => [id, listen[i] ?? []]));
}
