/**
 * PaiBot – die Leiste der Abnahme über der Eingabe eines Fadens: welcher Hinweis steht und welche
 * Besitzer-Aktionen („Abnehmen“, „Zurückgeben“) gehen, je nach Stand des Fadens. Reine Funktion.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { t } from "@paibot/shared/texte";

/** Stände eines Fadens, wie sie der Kopf des Fadens liefert. */
export type FadenStandWert =
  | "laufend"
  | "wartet_auf_dich"
  | "wartet_auf_abnahme"
  | "fertig"
  | "abgebrochen"
  | "gescheitert";

export interface AbnahmeLeisteZustand {
  text: string;
  abnehmen: boolean;
  zurueckgeben: boolean;
}

/**
 * Was die Leiste zeigt; `undefined`, solange ein Bot arbeitet oder der Baum gestoppt ist. Nach drei
 * Aufträgen der Leitung an ein Mitglied heißt es „Abnahme wartet auf dich“; eine fertige Wurzel
 * lässt sich nur noch zurückgeben. Das Wort ist „abnehmen“, nie „freigeben“.
 *
 * `begonnen: false` heißt: Im Faden gibt es noch keinen Auftrag. Ein frischer Faden steht auf
 * `wartet_auf_dich`, weil er auf deine erste Nachricht wartet – dann gibt es nichts abzunehmen.
 */
export function abnahmeLeiste(
  stand: FadenStandWert,
  { begonnen = true }: { begonnen?: boolean } = {},
): AbnahmeLeisteZustand | undefined {
  switch (stand) {
    case "wartet_auf_abnahme":
      return { text: t("faden.abnahme.wartet"), abnehmen: true, zurueckgeben: true };
    case "wartet_auf_dich":
      if (!begonnen) return undefined;
      return { text: t("faden.abnahme.ergebnis_wartet"), abnehmen: true, zurueckgeben: true };
    case "fertig":
      return { text: t("faden.abnahme.fertig"), abnehmen: false, zurueckgeben: true };
    default:
      return undefined;
  }
}
