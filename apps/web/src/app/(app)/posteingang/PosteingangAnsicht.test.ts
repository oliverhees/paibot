/**
 * PaiBot – Render-Tests der Seite „Wartet auf dich“: Fragen und Abnahmen mit Weg in den Faden,
 * Bot-Text nur als reiner Text, Not-Aus sichtbar.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { t } from "@paibot/shared/texte";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Posteingang } from "../../../lib/teams/posteingang";
import { PosteingangAnsicht } from "./PosteingangAnsicht";

const leer: Posteingang = { fragen: [], abnahmen: [], notAus: false };

const frage = {
  fadenId: "cnv_frage",
  fadenTitel: "Kampagne",
  teamName: "Studio",
  messageId: "msg_1",
  botName: "Lea",
  text: "Welcher Ton?",
  untrusted: false,
  zeit: "2026-11-30T10:00:00.000Z",
};

const zeige = (p: Posteingang) => renderToStaticMarkup(h(PosteingangAnsicht, { posteingang: p }));

describe("Seite „Wartet auf dich“", () => {
  it("sagt, wenn nichts wartet", () => {
    const html = zeige(leer);
    expect(html).toContain(t("teamchat.posteingang.leer"));
    expect(html).not.toContain("data-posteingang=");
  });

  it("zeigt Fragen und Abnahmen mit dem Weg in ihren Faden", () => {
    const html = zeige({
      ...leer,
      fragen: [frage],
      abnahmen: [{ fadenId: "cnv_abnahme", fadenTitel: "Bericht", teamName: "Studio" }],
    });
    expect(html).toContain('data-posteingang="frage"');
    expect(html).toContain('data-posteingang="abnahme"');
    expect(html).toContain("Welcher Ton?");
    expect(html).toContain('href="/chat/cnv_frage"');
    expect(html).toContain('href="/chat/cnv_abnahme"');
    expect(html).not.toContain(t("teamchat.posteingang.leer"));
  });

  // Gegenprobe: in `PosteingangAnsicht.tsx` `reinerText(f.text, …)` durch `f.text` ersetzen → rot.
  it("zeigt Bot-Text nur entschärft und gekürzt, fremde Inhalte gekennzeichnet", () => {
    const html = zeige({
      ...leer,
      fragen: [{ ...frage, text: `Hallo‮${"x".repeat(1000)}`, untrusted: true }],
    });
    expect(html).not.toContain("‮");
    expect(html).not.toContain("x".repeat(500));
    expect(html).toContain(t("teamchat.posteingang.fremd"));
  });

  it("zeigt den Not-Aus", () => {
    expect(zeige({ ...leer, notAus: true })).toContain("data-posteingang-halt");
    expect(zeige(leer)).not.toContain("data-posteingang-halt");
  });
});
