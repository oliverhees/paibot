/**
 * PaiBot – wann der feste Rahmen-Text zur Zeilen-Form in die Anweisung kommt: nur, wenn eine
 * Übergabe überhaupt gehen kann. Sonst lernte ein Modell eine Form, die ihm nie etwas bringt, und
 * jede Zeile endete mit einer Ablehnung.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import type { ZeilenRahmen } from "../prompt";
import type { FadenKontext } from "./kontext";

/** Auftragsarten, aus denen eine Leitung weitergeben darf (wie der Weg `leitung_an_mitglied`). */
const LEITUNG_GIBT_AUS: ReadonlySet<string> = new Set([
  "wurzel",
  "uebergabe",
  "rueckkehr",
  "sammeln",
]);

/**
 * Der Rahmen-Text für diesen Lauf oder `undefined`. Er kommt nur, wenn alles zutrifft:
 * Lauf im Faden, der Bot ist die Leitung, Zusammenarbeit „Leitung führt“, sein Auftrag erlaubt das
 * Weitergeben, der Faden ist nicht belastet (nach fremden Inhalten gibt es keine Übergabe), Tiefe
 * und Anzahl des Baums sind frei und es gibt mindestens ein Mitglied, das nicht angehalten ist.
 * Entschieden wird die Übergabe trotzdem allein vom Tor; das hier ist nur die Anleitung.
 */
export function zeilenRahmen(
  faden: FadenKontext | undefined,
  botId: string,
): ZeilenRahmen | undefined {
  if (faden === undefined) return undefined;
  const { raum } = faden;
  if (raum.rolle !== "leitung" || raum.leitungId !== botId) return undefined;
  if (raum.zusammenarbeit !== "leitung_fuehrt") return undefined;
  if (!LEITUNG_GIBT_AUS.has(faden.auftrag.art)) return undefined;
  if (faden.vorbelastet || !raum.baumFrei) return undefined;
  const mitglieder = raum.bots.filter((bot) => bot.id !== botId && !bot.pausiert);
  if (mitglieder.length === 0) return undefined;
  return { mitglieder: mitglieder.map((bot) => bot.name) };
}
