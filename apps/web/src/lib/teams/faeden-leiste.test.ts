/**
 * PaiBot – prüft, wie die Fäden eines Teams in der Seitenleiste und auf der Team-Seite stehen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { describe, expect, it } from "vitest";
import {
  type FadenKurz,
  FERTIGE_IN_DER_LEISTE,
  fadenArt,
  fadenGruppen,
  leistenFaeden,
} from "./faeden-leiste";

function faden(id: string, stand: FadenKurz["stand"], titel = id): FadenKurz {
  return { id, titel, stand };
}

describe("fadenArt", () => {
  // Gegenprobe: „wartet_auf_abnahme“ aus der Zuordnung nehmen → die Abnahme stünde als „läuft“ da.
  it.each([
    ["laufend", false, "laufend"],
    ["wartet_auf_dich", false, "wartet"],
    ["wartet_auf_abnahme", false, "wartet"],
    ["fertig", false, "fertig"],
    ["abgebrochen", false, "fertig"],
    ["gescheitert", false, "fertig"],
    ["laufend", true, "angehalten"],
    ["wartet_auf_dich", true, "wartet"],
    ["fertig", true, "fertig"],
  ] as const)("Stand %s, Not-Aus %s → %s", (stand, notAus, art) => {
    expect(fadenArt(stand, notAus)).toBe(art);
  });
});

describe("leistenFaeden", () => {
  it("ordnet laufend, dann wartet auf dich, dann fertig – in der Reihenfolge des Servers", () => {
    const liste = [
      faden("f1", "fertig"),
      faden("w1", "wartet_auf_dich"),
      faden("l1", "laufend"),
      faden("w2", "wartet_auf_abnahme"),
      faden("l2", "laufend"),
    ];
    const nav = leistenFaeden(liste, { notAus: false, pfad: "/" });
    expect(nav.map((f) => f.id)).toEqual(["l1", "l2", "w1", "w2", "f1"]);
    expect(nav.map((f) => f.art)).toEqual(["laufend", "laufend", "wartet", "wartet", "fertig"]);
  });

  // Gegenprobe: die Grenze von fünf entfernen → sieben fertige stehen da, der Test wird rot.
  it("zeigt höchstens die letzten fünf fertigen, aber alle laufenden und wartenden", () => {
    const liste = [
      ...Array.from({ length: 7 }, (_, i) => faden(`f${i}`, "fertig")),
      ...Array.from({ length: 6 }, (_, i) => faden(`l${i}`, "laufend")),
      faden("w", "wartet_auf_dich"),
    ];
    const nav = leistenFaeden(liste, { notAus: false, pfad: "/" });
    expect(FERTIGE_IN_DER_LEISTE).toBe(5);
    expect(nav.filter((f) => f.art === "fertig").map((f) => f.id)).toEqual([
      "f0",
      "f1",
      "f2",
      "f3",
      "f4",
    ]);
    expect(nav.filter((f) => f.art === "laufend")).toHaveLength(6);
    expect(nav.filter((f) => f.art === "wartet")).toHaveLength(1);
  });

  it("markiert den offenen Faden und führt zu seiner Seite", () => {
    const nav = leistenFaeden([faden("conv_a", "laufend"), faden("conv_b", "fertig")], {
      notAus: false,
      pfad: "/chat/conv_b",
    });
    expect(nav[0]).toMatchObject({ href: "/chat/conv_a", aktiv: false });
    expect(nav[1]).toMatchObject({ href: "/chat/conv_b", aktiv: true });
  });

  // Not-Aus: Was lief, steht als „angehalten“ da – nicht mehr als „läuft“.
  it("zeigt beim Not-Aus laufende Fäden als angehalten", () => {
    const nav = leistenFaeden([faden("l", "laufend")], { notAus: true, pfad: "/" });
    expect(nav[0]).toMatchObject({ art: "angehalten", standText: "angehalten" });
  });

  it("nennt den Stand in festen Worten, nie mit Text eines Bots", () => {
    const nav = leistenFaeden(
      [
        faden("a", "laufend"),
        faden("b", "wartet_auf_dich"),
        faden("c", "wartet_auf_abnahme"),
        faden("d", "fertig"),
        faden("e", "abgebrochen"),
      ],
      { notAus: false, pfad: "/" },
    );
    expect(nav.map((f) => f.standText)).toEqual([
      "läuft",
      "wartet auf dich",
      "Abnahme wartet",
      "abgenommen",
      "gestoppt",
    ]);
  });

  it("entschärft den Titel (Steuer- und Richtungszeichen, Länge)", () => {
    const nav = leistenFaeden([faden("a", "laufend", `Plan‮b${"x".repeat(300)}`)], {
      notAus: false,
      pfad: "/",
    });
    expect(nav[0]?.titel).not.toContain("‮");
    expect(nav[0]?.titel.length).toBeLessThanOrEqual(80);
  });
});

describe("fadenGruppen", () => {
  it("teilt für die Team-Seite in laufend, wartet auf dich und fertig (alle fertigen)", () => {
    const liste = [
      ...Array.from({ length: 7 }, (_, i) => faden(`f${i}`, "fertig")),
      faden("l", "laufend"),
      faden("w", "wartet_auf_abnahme"),
    ];
    const g = fadenGruppen(liste, { notAus: false, pfad: "/" });
    expect(g.laufend.map((f) => f.id)).toEqual(["l"]);
    expect(g.wartet.map((f) => f.id)).toEqual(["w"]);
    expect(g.fertig).toHaveLength(7);
  });

  it("legt beim Not-Aus angehaltene Fäden zu den laufenden", () => {
    const g = fadenGruppen([faden("l", "laufend")], { notAus: true, pfad: "/" });
    expect(g.laufend.map((f) => f.art)).toEqual(["angehalten"]);
  });
});
