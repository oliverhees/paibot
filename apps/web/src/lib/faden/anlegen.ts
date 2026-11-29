/**
 * PaiBot – Aktion der Route „Faden anlegen“: eine Unterhaltung eines Teams mit Zettel. Die
 * Entscheidung des Tors (`faden.anlegen`) trägt nur den Abdruck des Zettels, nie seinen Text;
 * sie ist zugleich die Entscheidung, auf die sich der erste Auftrag des Fadens beruft.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { isId, newId, type TeamId } from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { zettelAbdruck, zettelBereinigen } from "@paibot/shared/zettel";
import type { RoutenAktion } from "../api/route";

/** Der Zettel eines Fadens, so wie er in den Abdruck geht: Ziel und die Punkte „fertig, wenn“. */
export function zettelText(ziel: string, fertigWenn: readonly string[]): string {
  return [ziel, ...fertigWenn].join("\n");
}

function teamsId(params: Readonly<Record<string, string>>): TeamId {
  const id = params.id;
  if (!isId("team", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/**
 * `POST /api/teams/:id/faeden`: legt einen Faden an. Die Abnahme-Art kommt aus dem Team, nicht aus
 * dem Browser: Was im Team eingestellt ist, gilt für seine Fäden. Gibt es das Team nicht, meldet
 * die Route das dem Tor als Fakt `teamExists = false` und das Tor lehnt ab – so entsteht auch für
 * den Fehlversuch ein Beleg.
 */
export const fadenAnlegen: RoutenAktion<"fadenAnlegen"> = async (k) => {
  const teamId = teamsId(k.params);
  const team = await repo.teams.get(k.db, teamId);
  const { title } = k.eingabe;
  // Bereinigt, bevor der Abdruck entsteht: Beleg und gespeicherter Zettel sollen nie auseinandergehen.
  const ziel = zettelBereinigen(k.eingabe.ziel);
  const fertigWenn = (k.eingabe.fertigWenn ?? [])
    .map((punkt) => zettelBereinigen(punkt, LIMITS.fertigWennChars))
    .filter((punkt) => punkt !== "");
  // Bleibt nach dem Bereinigen nichts übrig, stand im Ziel nur Unsichtbares: ungültige Eingabe,
  // bevor das Tor entscheidet (ein leeres Ziel lässt auch die Datenbank nicht zu).
  if (ziel === "") {
    throw new PaiBotError("eingabe_ungueltig", { felder: [{ feld: "ziel", code: "zu_kurz" }] });
  }
  const zettel = zettelText(ziel, fertigWenn);
  const conversationId = newId("conversation");
  const ergebnis = await k.tor(
    k.nachweis,
    {
      type: "faden.anlegen",
      target: { conversationId, teamId, zettelDigest: await zettelAbdruck(zettel) },
    },
    {
      teamExists: team !== undefined,
      zettelChars: zettel.length,
      maxZettelChars: LIMITS.zettelChars,
    },
    async (entscheidung) => {
      if (team === undefined) throw new PaiBotError("nicht_gefunden");
      const faden = await repo.faeden.anlegen(k.db, {
        id: conversationId,
        teamId,
        title,
        ziel,
        fertigWenn,
        abnahme: team.acceptanceDefault,
        herkunft: repo.faeden.HERKUNFT_PERSON,
        actionId: entscheidung.actionId,
      });
      return { value: faden, result: { status: "ok" } };
    },
  );
  const faden = ergebnis.value;
  return {
    daten: {
      faden: {
        id: faden.conversationId,
        teamId: faden.teamId,
        title: faden.title,
        ziel: faden.goal,
        fertigWenn: faden.fertigWenn,
        abnahme: faden.acceptance,
        stand: faden.stand,
      },
    },
    status: 201,
  };
};
