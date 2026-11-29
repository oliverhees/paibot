/**
 * PaiBot – erkannte Zeilen als Bausteine der Oberfläche: der Zettel in seinen Teilen (Grenzen eines
 * Bots nur als Vorschlag ohne Wirkung) und das Ergebnis des Tors mit Beleg. Reine Funktionen, ohne
 * Server-Code; die Chat-Seite ruft sie im Browser.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import type { ErkannteZeile, ZettelDaten } from "@paibot/ui";
import { belegKennung, uhrzeit } from "../chat/anzeige";
import type { ZeileAnzeige } from "../chat/typen";

/** Marke, ab der ein Bot im Zettel Grenzen nennt. Sie sind nur ein Vorschlag ohne Wirkung. */
const GRENZEN_MARKE = "Grenzen:";
const FERTIG_MARKE = "Fertig, wenn:";

/**
 * Den Zettel als reinen Text in seine Teile trennen: Ziel, „Fertig, wenn“ und Grenzen. Grenzen, die
 * ein Bot nennt, sind nur ein Vorschlag ohne Wirkung; die geltenden setzt das Tor.
 */
export function zettelTeile(
  text: string,
  fertigWenn: string | undefined,
): { ziel: string; fertigWenn: string[]; grenzenVorschlag?: string } {
  let rest = text;
  let grenzen: string | undefined;
  const g = rest.indexOf(GRENZEN_MARKE);
  if (g >= 0) {
    grenzen = rest.slice(g + GRENZEN_MARKE.length).trim();
    rest = rest.slice(0, g);
    const f = grenzen.indexOf(FERTIG_MARKE);
    if (f >= 0) {
      rest = `${rest} ${grenzen.slice(f)}`;
      grenzen = grenzen.slice(0, f).trim();
    }
  }
  const f = rest.indexOf(FERTIG_MARKE);
  const ziel = (f >= 0 ? rest.slice(0, f) : rest).trim();
  let wenn = fertigWenn;
  if (wenn !== undefined && grenzen !== undefined) {
    const gi = wenn.indexOf(GRENZEN_MARKE);
    if (gi >= 0) wenn = wenn.slice(0, gi).trim();
  }
  return {
    ziel,
    fertigWenn: wenn === undefined || wenn === "" ? [] : [wenn],
    ...(grenzen === undefined || grenzen === "" ? {} : { grenzenVorschlag: grenzen }),
  };
}

/** Eine Zeile vom Server als Baustein der Oberfläche. `texte` sind die festen Hinweise. */
export function erkannteZeile(
  z: ZeileAnzeige,
  zeitzone: string,
  texte: { naechsteStufe: string; ohneZiel: string; offen: string },
): ErkannteZeile {
  const hinweis =
    z.stand === "spaeter"
      ? texte.naechsteStufe
      : z.stand === "ohne_ziel"
        ? texte.ohneZiel
        : z.stand === "offen"
          ? texte.offen
          : undefined;
  const ergebnis: ErkannteZeile["ergebnis"] =
    z.stand === "erlaubt" ? "erlaubt" : z.stand === "abgelehnt" ? "abgelehnt" : "offen";
  let zettel: ZettelDaten | undefined;
  if (z.zettelText !== undefined && (z.art === "uebergabe" || z.art === "zurueck")) {
    zettel = {
      von: z.von ?? "",
      ...zettelTeile(z.zettelText, z.fertigWenn),
      abnahme: "leitung",
    };
  }
  return {
    art: z.art,
    ...(z.an === undefined ? {} : { an: z.an }),
    ergebnis,
    ...(z.grund === undefined ? {} : { grund: z.grund }),
    ...(hinweis === undefined ? {} : { hinweis }),
    ...(zettel !== undefined
      ? { zettel }
      : z.zettelText === undefined
        ? {}
        : { zettelText: z.zettelText }),
    ...(z.beleg?.seq === undefined
      ? {}
      : {
          beleg: {
            nr: z.beleg.seq,
            was: `${belegKennung(z.beleg.seq)} · ${z.beleg.aktion}`,
            weg: z.weg ?? "–",
            zeit: uhrzeit(z.beleg.zeit, zeitzone),
            ...(z.beleg.entscheidung === undefined
              ? {}
              : { tor: z.beleg.entscheidung.regeln.map((r) => `${r.id}@${r.version}`).join(", ") }),
          },
        }),
  };
}
