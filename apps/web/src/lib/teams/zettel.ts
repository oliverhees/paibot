/**
 * PaiBot – der Zettel „Neuer Team-Chat“ im Browser: aus Titel, Ziel und den Zeilen „fertig, wenn“
 * wird der Körper der Route „Faden anlegen“. Bereinigt und belegt wird auf dem Server.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { LIMITS } from "@paibot/shared/konstanten";

/** Länge eines Titels, der aus dem Ziel entsteht. */
export const TITEL_AUS_ZIEL = 80;

export interface ZettelFelder {
  titel: string;
  ziel: string;
  /** Ein Punkt je Zeile. */
  fertigWenn: string;
}

export interface ZettelKoerper {
  title: string;
  ziel: string;
  fertigWenn?: string[];
}

export type ZettelErgebnis =
  | { ok: true; koerper: ZettelKoerper }
  | { ok: false; feld: "ziel" | "fertigWenn" };

/** Jede nicht leere Zeile ist ein Punkt; Aufzählungszeichen am Anfang fallen weg. */
export function fertigWennPunkte(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((z) => z.replace(/^\s*[-*•]\s*/, "").trim())
    .filter((z) => z !== "")
    .map((z) => z.slice(0, LIMITS.fertigWennChars));
}

function titelAusZiel(ziel: string): string {
  const erste = (ziel.split(/\r?\n/).find((z) => z.trim() !== "") ?? "").trim();
  return erste.length <= TITEL_AUS_ZIEL ? erste : `${erste.slice(0, TITEL_AUS_ZIEL - 1)}…`;
}

/** Prüft den Zettel so weit, wie die Route ihn annimmt, und baut den Körper. */
export function zettelKoerper(felder: ZettelFelder): ZettelErgebnis {
  const ziel = felder.ziel.trim();
  if (ziel === "") return { ok: false, feld: "ziel" };
  const punkte = fertigWennPunkte(felder.fertigWenn);
  if (punkte.length > LIMITS.fertigWennPunkte) return { ok: false, feld: "fertigWenn" };
  const titel = felder.titel.trim().slice(0, LIMITS.conversationTitleChars) || titelAusZiel(ziel);
  return {
    ok: true,
    koerper: {
      title: titel,
      ziel: ziel.slice(0, LIMITS.zettelChars),
      ...(punkte.length === 0 ? {} : { fertigWenn: punkte }),
    },
  };
}
