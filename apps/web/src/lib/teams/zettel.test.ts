/**
 * PaiBot – prüft, wie der Zettel „Neuer Team-Chat“ zum Körper der Route „Faden anlegen“ wird.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { fadenCreateInput } from "@paibot/shared/eingaben";
import { LIMITS } from "@paibot/shared/konstanten";
import { describe, expect, it } from "vitest";
import { fertigWennPunkte, zettelKoerper } from "./zettel";

describe("fertigWennPunkte", () => {
  it("macht aus jeder nicht leeren Zeile einen Punkt", () => {
    expect(fertigWennPunkte("  Text steht \n\n- Bild gewählt\r\n* geprüft  ")).toEqual([
      "Text steht",
      "Bild gewählt",
      "geprüft",
    ]);
  });
});

describe("zettelKoerper", () => {
  it("baut einen gültigen Körper mit Titel, Ziel und Punkten", () => {
    const e = zettelKoerper({ titel: "Wiese", ziel: "Text über Wiesen", fertigWenn: "a\nb" });
    expect(e).toEqual({
      ok: true,
      koerper: { title: "Wiese", ziel: "Text über Wiesen", fertigWenn: ["a", "b"] },
    });
    if (e.ok) expect(fadenCreateInput.safeParse(e.koerper).success).toBe(true);
  });

  it("nimmt ohne Titel die erste Zeile des Ziels, gekürzt", () => {
    const e = zettelKoerper({ titel: " ", ziel: `${"x".repeat(150)}\nmehr`, fertigWenn: "" });
    expect(e.ok && e.koerper.title).toBe(`${"x".repeat(79)}…`);
    expect(e.ok && e.koerper.fertigWenn).toBeUndefined();
  });

  // Gegenprobe: die Prüfung auf ein leeres Ziel entfernen → die Route bekäme ein leeres Ziel.
  it("lehnt ein leeres Ziel ab", () => {
    expect(zettelKoerper({ titel: "x", ziel: "  \n ", fertigWenn: "" })).toEqual({
      ok: false,
      feld: "ziel",
    });
  });

  // Gegenprobe: die Höchstzahl entfernen → 13 Punkte gingen an die Route und die lehnte ab.
  it("lehnt mehr Punkte ab, als die Route annimmt", () => {
    const zuViele = Array.from({ length: LIMITS.fertigWennPunkte + 1 }, (_, i) => `p${i}`);
    expect(zettelKoerper({ titel: "", ziel: "z", fertigWenn: zuViele.join("\n") })).toEqual({
      ok: false,
      feld: "fertigWenn",
    });
  });
});
