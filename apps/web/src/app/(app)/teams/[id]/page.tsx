/**
 * PaiBot – Seite eines Teams: oben die Team-Chats (Fäden) und „Neuer Team-Chat“, dann die Bots
 * mit dem Weg zum Einzel-Chat, darunter die Einstellungen (Name, Leitung, Zusammenarbeit,
 * Abnahme-Standard, Mitglieder) und das Löschen. Es gibt nur diese eine Seite je Team.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { isId } from "@paibot/shared/ids";
import { t } from "@paibot/shared/texte";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { datenbank } from "../../../../lib/datenbank";
import { NEU_PARAM } from "../../../../lib/navigation";
import { fadenGruppen } from "../../../../lib/teams/faeden-leiste";
import { teamSeite } from "../../../../lib/teams/seite";
import { ladeTeamChats } from "../../../../lib/teams/team-chats";
import { besitzerSeite } from "../../../../lib/zugang/seite";
import { TeamSeite } from "./TeamSeite";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: `${t("teams.seite.titel")} · PaiBot` };

export default async function TeamVerwaltungSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await besitzerSeite();
  const { id } = await params;
  if (!isId("team", id)) notFound();
  const db = datenbank();
  const daten = await teamSeite(db, id);
  if (daten === undefined) notFound();
  const chats = await ladeTeamChats(
    db,
    id,
    daten.mitglieder.map((b) => b.id),
  );
  const zettelOffen = (await searchParams)[NEU_PARAM] === "1";
  return (
    <TeamSeite
      daten={daten}
      gruppen={fadenGruppen(chats.faeden, { notAus: chats.notAus, pfad: "" })}
      einzelChats={chats.einzelChats}
      zettelOffen={zettelOffen}
    />
  );
}
