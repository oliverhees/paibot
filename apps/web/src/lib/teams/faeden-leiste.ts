/**
 * PaiBot – wie die Fäden (Team-Chats) eines Teams in der Seitenleiste und auf der Team-Seite
 * stehen: geordnet nach laufend, wartet auf dich, fertig, mit festen Worten zum Stand.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { type TextKey, t } from "@paibot/shared/texte";
import { type NavFaden, reinerText } from "@paibot/ui";
import { unterhaltungsAdresse } from "../chat/pfade";

/** Stand eines Fadens, wie ihn der Server speichert (`faeden.stand`). */
export type FadenStandWert =
  | "laufend"
  | "wartet_auf_dich"
  | "wartet_auf_abnahme"
  | "fertig"
  | "abgebrochen"
  | "gescheitert";

/** Ein Faden in kurzer Form (vom Server, zuletzt benutzte zuerst). */
export interface FadenKurz {
  id: string;
  titel: string;
  stand: FadenStandWert;
}

/** So viele fertige Fäden zeigt die Seitenleiste je Team; alle übrigen stehen auf der Team-Seite. */
export const FERTIGE_IN_DER_LEISTE = 5;

/** Länge eines Titels in Listen. */
export const TITEL_MAX = 80;

const STAND_TEXT = {
  laufend: "teamchat.stand.laeuft",
  wartet_auf_dich: "teamchat.stand.wartet_auf_dich",
  wartet_auf_abnahme: "teamchat.stand.wartet_auf_abnahme",
  fertig: "teamchat.stand.fertig",
  abgebrochen: "teamchat.stand.abgebrochen",
  gescheitert: "teamchat.stand.gescheitert",
} as const satisfies Readonly<Record<FadenStandWert, TextKey>>;

/**
 * Art eines Fadens für Ordnung und Zeichen. Allein aus dem Stand des Servers und dem Not-Aus:
 * Beim Not-Aus steht ein laufender Faden als „angehalten“ da – er läuft nicht weiter, und nach
 * dem Aufheben startet nichts von selbst.
 */
export function fadenArt(stand: FadenStandWert, notAus: boolean): NavFaden["art"] {
  switch (stand) {
    case "laufend":
      return notAus ? "angehalten" : "laufend";
    case "wartet_auf_dich":
    case "wartet_auf_abnahme":
      return "wartet";
    case "fertig":
    case "abgebrochen":
    case "gescheitert":
      return "fertig";
  }
}

function standText(stand: FadenStandWert, art: NavFaden["art"]): string {
  if (art === "angehalten") return t("teamchat.stand.angehalten");
  return t(STAND_TEXT[stand]);
}

interface Lage {
  notAus: boolean;
  /** Pfad der offenen Seite: markiert den offenen Faden. */
  pfad: string;
}

function navFaden(f: FadenKurz, lage: Lage): NavFaden {
  const art = fadenArt(f.stand, lage.notAus);
  const href = unterhaltungsAdresse(f.id);
  return {
    id: f.id,
    titel: reinerText(f.titel, TITEL_MAX).replace(/\s+/g, " "),
    href,
    art,
    standText: standText(f.stand, art),
    aktiv: lage.pfad === href,
  };
}

export interface FadenGruppen {
  /** Laufende und (beim Not-Aus) angehaltene Fäden. */
  laufend: NavFaden[];
  /** Fäden, in denen der Stab bei dir liegt: Rückfrage, Abnahme oder deine nächste Nachricht. */
  wartet: NavFaden[];
  fertig: NavFaden[];
}

/** Alle Fäden eines Teams in drei Gruppen (Team-Seite); die Reihenfolge des Servers bleibt. */
export function fadenGruppen(faeden: readonly FadenKurz[], lage: Lage): FadenGruppen {
  const gruppen: FadenGruppen = { laufend: [], wartet: [], fertig: [] };
  for (const f of faeden) {
    const nav = navFaden(f, lage);
    if (nav.art === "wartet") gruppen.wartet.push(nav);
    else if (nav.art === "fertig") gruppen.fertig.push(nav);
    else gruppen.laufend.push(nav);
  }
  return gruppen;
}

/**
 * Die Fäden eines Teams in der Seitenleiste: erst die laufenden, dann die, die auf dich warten,
 * dann die letzten fünf fertigen.
 */
export function leistenFaeden(faeden: readonly FadenKurz[], lage: Lage): NavFaden[] {
  const g = fadenGruppen(faeden, lage);
  return [...g.laufend, ...g.wartet, ...g.fertig.slice(0, FERTIGE_IN_DER_LEISTE)];
}
