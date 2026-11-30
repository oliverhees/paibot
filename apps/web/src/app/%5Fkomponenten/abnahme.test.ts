/**
 * PaiBot – Tests der Vorschau der Übergaben und der Abnahme: rendert ohne Abruf, zeigt die festen
 * Zeilen, Grenzen eines Bots nur als Vorschlag und das Wort „abnehmen“.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AbnahmeVorschau } from "./abnahme/vorschau";

afterEach(() => vi.unstubAllGlobals());

describe("Vorschau der Übergaben und der Abnahme", () => {
  it("rendert ohne einen Abruf", () => {
    const fetchWirft = vi.fn(() => {
      throw new Error("kein Server in der Vorschau");
    });
    vi.stubGlobal("fetch", fetchWirft);
    const html = renderToStaticMarkup(h(AbnahmeVorschau));
    expect(html).toContain('data-baustein="abnahme-vorschau"');
    expect(fetchWirft).not.toHaveBeenCalled();
  });

  it("zeigt erlaubt, abgelehnt und unklar, Grenzen nur als Vorschlag, und die Abnahme", () => {
    const html = renderToStaticMarkup(h(AbnahmeVorschau));
    expect(html).toContain("vom Tor erlaubt");
    expect(html).toContain("vom Tor abgelehnt");
    expect(html).toContain("Unklare Anweisung, nichts übergeben");
    expect(html).toContain("Vorschlag des Bots, ohne Wirkung");
    expect(html).toContain("Abnahme wartet auf dich");
    expect(html).toContain("Abnehmen");
    expect(html).not.toMatch(/freigegeben|freigeben/iu);
  });
});
