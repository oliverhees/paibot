/**
 * PaiBot – Tests zur Leiste der Abnahme: „Abnahme wartet auf dich“ mit beiden Besitzer-Aktionen,
 * eine fertige Wurzel nur noch zurückgeben, solange ein Bot arbeitet nichts; nie „freigegeben“.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { describe, expect, it } from "vitest";
import { abnahmeLeiste, type FadenStandWert } from "./abnahme-leiste";

describe("Leiste der Abnahme", () => {
  it("wartet die Abnahme: der feste Hinweis und beide Aktionen", () => {
    expect(abnahmeLeiste("wartet_auf_abnahme")).toEqual({
      text: "Abnahme wartet auf dich",
      abnehmen: true,
      zurueckgeben: true,
    });
  });

  // Gegenprobe: `zurueckgeben` bei `fertig` auf false → rot, eine erteilte Abnahme ließe sich
  // nicht mehr überstimmen.
  it("eine fertige Wurzel lässt sich nur noch zurückgeben", () => {
    expect(abnahmeLeiste("fertig")).toMatchObject({ abnehmen: false, zurueckgeben: true });
  });

  it("solange ein Bot arbeitet oder der Baum gestoppt ist: keine Leiste", () => {
    for (const s of ["laufend", "abgebrochen", "gescheitert"] as const) {
      expect(abnahmeLeiste(s)).toBeUndefined();
    }
  });

  // Gegenprobe: die Abfrage auf `begonnen` entfernen → rot, ein frischer Team-Chat böte
  // „Abnehmen“ an, bevor irgendein Bot etwas geliefert hat.
  it("ein frischer Faden ohne Auftrag wartet auf deine erste Nachricht, nicht auf eine Abnahme", () => {
    expect(abnahmeLeiste("wartet_auf_dich", { begonnen: false })).toBeUndefined();
    expect(abnahmeLeiste("wartet_auf_dich", { begonnen: true })).toMatchObject({ abnehmen: true });
  });

  it("die Wortwahl ist „abnehmen“, nie „freigeben“", () => {
    const staende: FadenStandWert[] = ["wartet_auf_abnahme", "wartet_auf_dich", "fertig"];
    for (const s of staende) expect(abnahmeLeiste(s)?.text).not.toMatch(/freigeg|freigab/i);
  });
});
