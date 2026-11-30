/**
 * PaiBot – Render-Tests der Seite „Team aus Vorlage“: ohne Entwurf stehen die Vorlagen da, mit
 * offenem Entwurf die Vorschau, nach dem Anlegen die kleine Karte mit „Rückgängig“ und „Zum Team“
 * über den Vorlagen, und der Not-Aus sperrt das Anlegen. Ein Fall je Stand, jeder mit Gegenprobe.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { readFileSync } from "node:fs";
import { newId } from "@paibot/shared/ids";
import { t } from "@paibot/shared/texte";
import type { Vorlage } from "@paibot/ui";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TeamEntwurf } from "../../../lib/team/entwurf/format";
import type { EntwurfSeiteDaten, EntwurfSeiteEintrag } from "../../../lib/team/entwurf/seite";
import { PaiFehler, paiNachricht, TeamEntwurfSeite } from "./TeamEntwurfSeite";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined, refresh: () => undefined }),
  usePathname: () => "/team-entwurf",
}));

const VORLAGE: Vorlage = {
  titel: "Content-Team",
  beschreibung: "Vier Bots für Texte.",
  team: {
    name: "Content",
    leitung: { name: "Redaktion" },
    zusammenarbeit: "leitung_fuehrt",
    abnahme: "leitung",
  },
  bots: [
    {
      name: "Redaktion",
      aufgabe: "Leitet",
      anweisung: "Wortlaut der Redaktion.",
      modell: "Wie Pai",
      form: "blatt",
      farbe: "blau",
    },
    {
      name: "Ideen",
      aufgabe: "Sammelt",
      anweisung: "Wortlaut der Ideen.",
      modell: "Wie Pai",
      form: "wabe",
      farbe: "gruen",
    },
  ],
};

const INHALT = {
  format: "pb-teamentwurf/v2",
  titel: VORLAGE.titel,
  team: VORLAGE.team,
  bots: VORLAGE.bots,
} as unknown as TeamEntwurf;

function eintrag(teil: Partial<EntwurfSeiteEintrag> = {}): EntwurfSeiteEintrag {
  return {
    id: newId("entwurf"),
    stand: "offen",
    herkunft: "vorlage",
    fremdeInhalte: false,
    abdruck: "a".repeat(64),
    vorlage: VORLAGE,
    inhalt: INHALT,
    ...teil,
  };
}

const seite = (teil: Partial<EntwurfSeiteDaten> = {}) =>
  renderToStaticMarkup(
    h(TeamEntwurfSeite, {
      daten: {
        vorlagen: [{ kennung: "content-team", titel: VORLAGE.titel, vorlage: VORLAGE }],
        entwuerfe: [],
        notAus: false,
        schleuseStandard: "off",
        ...teil,
      },
    }),
  );

describe("Seite „Team aus Vorlage“", () => {
  it("ohne Entwurf stehen die Vorlagen aus dem Image da", () => {
    const html = seite();
    expect(html).toContain('data-baustein="vorlage"');
    expect(html).toContain("Content-Team");
    expect(html).toContain(t("teams.entwurf.vorlage_oeffnen"));
    // Ohne Entwurf gibt es nichts anzulegen.
    expect(html).not.toContain(t("teams.entwurf.anlegen"));
  });

  it("die Seite hat genau eine Hauptüberschrift – mit und ohne Entwurf", () => {
    // Die Vorschau bringt ihre eigene („Entwurf: Team …“). Stünde der Seitentitel immer da,
    // hätte die Seite zwei, und der Vorspann erklärte etwas, das schon auf dem Schirm liegt.
    const zaehle = (html: string) => (html.match(/<h1\b/gu) ?? []).length;
    const liste = seite();
    expect(zaehle(liste)).toBe(1);
    expect(liste).toContain(t("teams.entwurf.seite_titel"));
    const vorschau = seite({ entwuerfe: [eintrag()] });
    expect(zaehle(vorschau)).toBe(1);
    expect(vorschau).not.toContain(t("teams.entwurf.seite_vorspann"));
  });

  it("ohne Vorlagen sagt die Seite das, statt einen leeren Kasten zu zeigen", () => {
    expect(seite({ vorlagen: [] })).toContain(t("teams.entwurf.keine_vorlagen"));
  });

  it("mit offenem Entwurf steht die Vorschau da: voller Wortlaut, änderbar, Kosten-Hinweis", () => {
    const html = seite({ entwuerfe: [eintrag()] });
    expect(html).toContain(t("teams.entwurf.anlegen"));
    for (const b of VORLAGE.bots) expect(html, b.name).toContain(b.anweisung);
    expect(html).toContain("<textarea");
    expect(html).toContain(t("teams.entwurf.verwerfen"));
    // Die Vorlagen-Liste weicht, solange ein Entwurf offen ist.
    expect(html).not.toContain('data-baustein="vorlage"');
  });

  it("nach dem Anlegen steht „Rückgängig“ da und kein Feld mehr", () => {
    const html = seite({ entwuerfe: [eintrag({ stand: "angelegt", rueckgaengig: true })] });
    expect(html).toContain(t("teams.entwurf.rueckgaengig"));
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain(t("teams.entwurf.anlegen"));
  });

  it("der Not-Aus sperrt den Knopf zum Anlegen und sagt, warum", () => {
    const html = seite({ entwuerfe: [eintrag()], notAus: true });
    expect(html).toContain(t("teams.entwurf.gesperrt"));
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(<svg.*?<\/svg>)?Team anlegen/);
    // Gegenprobe: ohne Not-Aus ist der Knopf frei und der Hinweis weg.
    const frei = seite({ entwuerfe: [eintrag()] });
    expect(frei).not.toContain(t("teams.entwurf.gesperrt"));
    expect(frei).not.toMatch(/<button[^>]*disabled=""[^>]*>(<svg.*?<\/svg>)?Team anlegen/);
  });

  it("der offene Entwurf gewinnt gegen einen älteren, auch wenn der neuer in der Liste steht", () => {
    const html = seite({
      entwuerfe: [eintrag({ stand: "verworfen" }), eintrag({ stand: "offen" })],
    });
    expect(html).toContain(t("teams.entwurf.anlegen"));
  });
});

describe("Was die Seite je Stand zeigt", () => {
  const PAI = newId("bot");
  const mit = (teil: Partial<EntwurfSeiteEintrag>) =>
    seite({ paiBotId: PAI, entwuerfe: [eintrag(teil)] });
  /** Steht die Vorlagen-Liste da? Sie ist das Tor zu einem neuen Entwurf. */
  const zeigtVorlagen = (html: string) => html.includes('data-baustein="vorlage"');
  /** Steht der Abschnitt „Mit Pai entwerfen“ da? */
  const zeigtPai = (html: string) => html.includes('data-baustein="mit-pai"');
  /** Steht die große Vorschau da (nicht die kleine Karte)? */
  const zeigtVorschau = (html: string) => html.includes('data-baustein="entwurf"');
  /** Steht die kleine Karte „Team … angelegt“ da? */
  const zeigtKarte = (html: string) => html.includes('data-baustein="entwurf-angelegt-karte"');

  it("kein Entwurf: Vorlagen und Pai-Abschnitt, keine Karte, keine Vorschau", () => {
    const html = seite({ paiBotId: PAI });
    expect(zeigtVorlagen(html)).toBe(true);
    expect(zeigtPai(html)).toBe(true);
    expect(zeigtKarte(html)).toBe(false);
    expect(zeigtVorschau(html)).toBe(false);
  });

  it("offen: nur die Vorschau; sie verdeckt Vorlagen, Pai-Abschnitt und Karte weiter", () => {
    const html = mit({ stand: "offen" });
    expect(zeigtVorschau(html)).toBe(true);
    expect(html).toContain(t("teams.entwurf.anlegen"));
    expect(zeigtVorlagen(html)).toBe(false);
    expect(zeigtPai(html)).toBe(false);
    expect(zeigtKarte(html)).toBe(false);
  });

  // Der Fall dieser Aufgabe. Gegenprobe: in `TeamEntwurfSeite.tsx` `zeigeVorlagen` auf
  // `letzter === undefined` zurückstellen → Vorlagen und Pai-Abschnitt fehlen, rot.
  it("angelegt: kleine Karte mit Rückgängig und Zum Team, darunter Vorlagen und Pai-Abschnitt", () => {
    const html = mit({ stand: "angelegt", rueckgaengig: true, teamId: "team_abc" });
    expect(zeigtKarte(html)).toBe(true);
    expect(html).toContain(t("teams.entwurf.angelegt", { name: VORLAGE.team.name }));
    expect(html).toContain(`<span>${t("teams.entwurf.rueckgaengig")}</span>`);
    expect(html).toContain(t("teams.entwurf.zum_team"));
    expect(html).toContain('href="/teams/team_abc"');
    expect(zeigtVorlagen(html)).toBe(true);
    expect(zeigtPai(html)).toBe(true);
    // Die große Vorschau ist weg: Das Team steht schon, da gibt es nichts mehr abzuhaken.
    expect(zeigtVorschau(html)).toBe(false);
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain(t("teams.entwurf.anlegen"));
    // „Entwurf wieder öffnen“ gibt es hier nicht: Das Team existiert schon.
    expect(html).not.toContain(t("teams.entwurf.wieder_oeffnen"));
  });

  // Gegenprobe im Fall selbst: Mit `rueckgaengig: true` steht der Knopf da (Fall oben).
  it("angelegt, aber schon benutzt: kein Knopf „Rückgängig“, der Hinweis sagt warum", () => {
    const html = mit({ stand: "angelegt", rueckgaengig: false, teamId: "team_abc" });
    expect(zeigtKarte(html)).toBe(true);
    // Nicht am Wort, sondern am Knopf geprüft: Der Hinweis nennt „Rückgängig“ selbst.
    expect(html).not.toContain(`<span>${t("teams.entwurf.rueckgaengig")}</span>`);
    expect(html).toContain(t("teams.entwurf.rueckgaengig_hinweis"));
    // Der Weg zum Team bleibt, und die Vorlagen stehen auch hier da.
    expect(html).toContain(t("teams.entwurf.zum_team"));
    expect(zeigtVorlagen(html)).toBe(true);
  });

  // Ohne Team-Kennung (alte Zeile in `team_anlagen` fehlt) steht der Verweis nicht da, statt auf
  // eine halbe Adresse zu führen. Gegenprobe: der Fall oben hat die Kennung und den Verweis.
  it("angelegt ohne Team-Kennung: kein „Zum Team“, aber Karte und Vorlagen", () => {
    const html = mit({ stand: "angelegt", rueckgaengig: true });
    expect(zeigtKarte(html)).toBe(true);
    expect(html).not.toContain(t("teams.entwurf.zum_team"));
    expect(zeigtVorlagen(html)).toBe(true);
  });

  it("zurückgenommen: die Vorschau mit „Entwurf wieder öffnen“, wie bisher", () => {
    const html = mit({ stand: "zurueck" });
    expect(zeigtVorschau(html)).toBe(true);
    expect(html).toContain(t("teams.entwurf.wieder_oeffnen"));
    expect(zeigtKarte(html)).toBe(false);
    expect(zeigtVorlagen(html)).toBe(false);
  });

  // `verfallen` zeigt die Seite als `verworfen` (`lib/team/entwurf/seite.ts`, `STAND`): Es wurde
  // nichts angelegt, und anlegen geht nicht mehr. Die Abbildung selbst prüft `seite.test.ts` dort.
  it("verfallen (als verworfen): die Vorschau mit „Entwurf wieder öffnen“", () => {
    const html = mit({ stand: "verworfen" });
    expect(zeigtVorschau(html)).toBe(true);
    expect(html).toContain(t("teams.entwurf.verworfen"));
    expect(html).toContain(t("teams.entwurf.wieder_oeffnen"));
    expect(zeigtKarte(html)).toBe(false);
    expect(zeigtVorlagen(html)).toBe(false);
  });

  it("ein offener Entwurf gewinnt gegen einen angelegten, auch wenn der angelegte älter ist", () => {
    const html = seite({
      paiBotId: PAI,
      entwuerfe: [eintrag({ stand: "offen" }), eintrag({ stand: "angelegt", rueckgaengig: true })],
    });
    expect(zeigtVorschau(html)).toBe(true);
    expect(zeigtKarte(html)).toBe(false);
    expect(zeigtVorlagen(html)).toBe(false);
  });
});

describe("Mit Pai entwerfen", () => {
  const PAI = newId("bot");

  it("ohne offenen Entwurf steht der Abschnitt da: Feld und Knopf", () => {
    const html = seite({ paiBotId: PAI });
    expect(html).toContain(t("teams.entwurf.mit_pai"));
    expect(html).toContain(t("teams.entwurf.mit_pai_feld"));
    expect(html).toContain(t("teams.entwurf.mit_pai_knopf"));
    expect(html).toContain(t("teams.entwurf.mit_pai_hinweis"));
  });

  // Gegenprobe: `daten.paiBotId !== undefined` aus der Abfrage entfernen → der Abschnitt stünde
  // ohne Bot da, rot.
  it("ohne Standard-Bot fehlt der Abschnitt", () => {
    expect(seite({})).not.toContain(t("teams.entwurf.mit_pai_knopf"));
  });

  it("mit offenem Entwurf weicht der Abschnitt der Vorschau", () => {
    const html = seite({ paiBotId: PAI, entwuerfe: [eintrag()] });
    expect(html).not.toContain(t("teams.entwurf.mit_pai_knopf"));
    expect(html).toContain(t("teams.entwurf.anlegen"));
  });

  it("das Fehlerbild sagt den Satz und bietet „Nochmal“ und „Leer von Hand“", () => {
    const html = renderToStaticMarkup(
      h(PaiFehler, {
        text: t("teams.entwurf.pai_unlesbar"),
        laeuft: false,
        nochmal: () => undefined,
      }),
    );
    expect(html).toContain(t("teams.entwurf.pai_unlesbar"));
    expect(html).toContain(t("teams.entwurf.nochmal"));
    expect(html).toContain(t("teams.entwurf.leer_von_hand"));
    expect(html).toContain('role="alert"');
  });
});

describe("Vorschau eines Entwurfs von Pai", () => {
  // Gegenprobe: in `Entwurf.tsx` `vonPai` auf `false` festnageln → der Kopfsatz und die Marke
  // sagen „aus einer Vorlage“, rot.
  it("sagt, dass der Entwurf von Pai kommt, und nennt ihn einen Vorschlag", () => {
    const html = seite({ entwuerfe: [eintrag({ herkunft: "pai" })] });
    expect(html).toContain(t("teams.entwurf.kopf_pai"));
    expect(html).toContain(t("teams.entwurf.von_pai"));
    expect(html).not.toContain(t("teams.entwurf.kopf"));
    expect(html).toContain('data-herkunft="pai"');
  });

  it("aus einer Vorlage bleibt es beim alten Satz", () => {
    const html = seite({ entwuerfe: [eintrag()] });
    expect(html).toContain(t("teams.entwurf.kopf"));
    expect(html).not.toContain(t("teams.entwurf.kopf_pai"));
    expect(html).not.toContain(t("teams.entwurf.von_pai"));
    expect(html).toContain('data-herkunft="vorlage"');
  });

  // Gegenprobe: die Zeile `p.fremdeInhalte === true && …` entfernen → der Hinweis fehlt, rot.
  it("waren fremde Inhalte im Spiel, steht der Hinweis in der Vorschau", () => {
    const html = seite({ entwuerfe: [eintrag({ herkunft: "pai", fremdeInhalte: true })] });
    expect(html).toContain(t("teams.entwurf.fremde_inhalte"));
    expect(html).toContain('data-baustein="entwurf-fremde-inhalte"');
    // Gegenprobe im Fall selbst: ohne das Kennzeichen fehlt der Hinweis.
    expect(seite({ entwuerfe: [eintrag({ herkunft: "pai" })] })).not.toContain(
      t("teams.entwurf.fremde_inhalte"),
    );
  });

  it("zeigt die Zusammenarbeit; in einem Entwurf von Pai steht dort `aus`", () => {
    const html = seite({
      entwuerfe: [
        eintrag({
          herkunft: "pai",
          vorlage: { ...VORLAGE, team: { ...VORLAGE.team, zusammenarbeit: "aus" } },
        }),
      ],
    });
    expect(html).toContain(
      t("teams.entwurf.teil_team_text", {
        name: VORLAGE.team.name,
        zusammenarbeit: t("teams.verwaltung.aus"),
        abnahme: t("teams.entwurf.abnahme_leitung"),
      }),
    );
    // Gegenprobe: Mit `leitung_fuehrt` in der Vorlage stünde dort der andere Wert.
    expect(seite({ entwuerfe: [eintrag()] })).toContain(t("teams.verwaltung.fuehrt"));
  });
});

describe("Der Satz an Pai geht mit der Datenschleuse des Besitzers", () => {
  // Die Datenschleuse ist die Schutzschicht vor den Modellen. In dieses Feld schreibt die Person
  // Freitext, in dem typischerweise Namen und Kunden stehen. Wer sie als Standard „an“ hat, darf
  // sich darauf verlassen, dass auch dieser Weg maskiert — die Seite setzt den Modus nicht selbst.
  // Gegenprobe: in `paiNachricht` `schleuse: "off"` festnageln → der erste Fall ist rot.
  it("Standard „an“: der Körper der Nachricht trägt `on`", () => {
    expect(
      paiNachricht("Team für die Betreuung von Frau Berg", { schleuseStandard: "on" }),
    ).toEqual({ text: "Team für die Betreuung von Frau Berg", schleuse: "on" });
  });

  it("Standard „aus“: der Körper trägt `off`, nichts wird heimlich eingeschaltet", () => {
    expect(paiNachricht("Ein Team für Texte", { schleuseStandard: "off" })).toEqual({
      text: "Ein Team für Texte",
      schleuse: "off",
    });
  });

  // Der Fall oben prüft die Funktion; dieser prüft, dass die Seite sie auch benutzt und den Modus
  // nirgends als Festwert schreibt. Gegenprobe: `schleuse: "off"` in die Seite zurückschreiben →
  // rot.
  it("die Seite baut den Körper nur über `paiNachricht` und nennt keinen festen Modus", () => {
    const quelle = readFileSync(new URL("./TeamEntwurfSeite.tsx", import.meta.url), "utf8");
    expect(quelle).toContain("paiNachricht(text, daten)");
    expect(quelle).not.toMatch(/schleuse:\s*"(on|off)"/u);
  });
});
