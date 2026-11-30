/**
 * PaiBot – Render-Tests der Seite „Datenschleuse“: Im Zustand „nicht eingerichtet“ stehen beide
 * Wege da (Coolify und Docker Compose), und zwar ohne Konfig-Dateien von Hand. Ist sie
 * eingerichtet, antwortet aber nicht, nennt die Karte den Anlauf. Jeder Fall mit Gegenprobe.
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
import type { WorkerMeldung } from "../../../lib/schleuse/schleuse";
import { SchleuseAnsicht, type SchleuseAnsichtProps } from "./SchleuseAnsicht";

const DOKU = "https://github.com/oliverhees/paibot/blob/main/docs/funktion-datenschleuse.md";

function markupVon(props: Partial<SchleuseAnsichtProps> = {}): string {
  return renderToStaticMarkup(
    h(SchleuseAnsicht, {
      eingerichtet: false,
      standard: "off",
      dokuUrl: DOKU,
      ...props,
    }),
  );
}

/** Nur Text, ohne Markup und ohne HTML-Maskierung („&quot;“ und Freunde). */
function text(props: Partial<SchleuseAnsichtProps> = {}): string {
  return markupVon(props)
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#x2F;/g, "/")
    .replace(/\s+/g, " ");
}

const WORKER_NICHT_ERREICHBAR: WorkerMeldung = {
  zustand: "nicht_erreichbar",
  geprueft: "2026-11-30T09:00:00.000Z",
  veraltet: false,
};

describe("Seite Datenschleuse", () => {
  it("nicht eingerichtet: beide Wege stehen da, Coolify zuerst", () => {
    const inhalt = text();
    expect(inhalt).toContain(t("datenschleuse.anleitung.coolify.titel"));
    expect(inhalt).toContain(t("datenschleuse.anleitung.compose.titel"));
    expect(inhalt.indexOf(t("datenschleuse.anleitung.coolify.titel"))).toBeLessThan(
      inhalt.indexOf(t("datenschleuse.anleitung.compose.titel")),
    );
    // Der Coolify-Weg: vier Werte setzen und neu deployen.
    expect(inhalt).toContain("COMPOSE_PROFILES=schleuse");
    expect(inhalt).toContain("SCHLEUSE_URL=http://datenschleuse:4000/v1");
    expect(inhalt).toContain("SCHLEUSE_STATE_KEY");
    expect(inhalt).toContain("Environment Variables");
    // Der Compose-Weg: deploy/.env und neu starten.
    expect(inhalt).toContain("deploy/.env");
    expect(inhalt).toContain("docker compose -f deploy/docker-compose.yml");
    // Konfig-Dateien von Hand gibt es nicht mehr; der alte Schritt ist weg.
    expect(inhalt).not.toContain("pnpm schleuse:config");
    // Der Link auf die ausführliche Anleitung bleibt.
    expect(markupVon()).toContain(`href="${DOKU}"`);
    expect(inhalt).not.toContain("config.yaml");
  });

  it("eingerichtet: keine Anleitung mehr, kein Weg", () => {
    const inhalt = text({ eingerichtet: true });
    expect(inhalt).toContain(t("datenschleuse.eingerichtet.text"));
    expect(inhalt).not.toContain(t("datenschleuse.anleitung.coolify.titel"));
    expect(inhalt).not.toContain(t("datenschleuse.anleitung.compose.titel"));
    expect(inhalt).not.toContain("COMPOSE_PROFILES=schleuse");
  });

  it("eingerichtet, aber nicht erreichbar: Zustand und Anlauf stehen in der Karte", () => {
    const inhalt = text({
      eingerichtet: true,
      worker: WORKER_NICHT_ERREICHBAR,
      workerZeit: "30.11.2026, 10:00",
    });
    expect(inhalt).toContain(t("datenschleuse.worker.chip.nicht_erreichbar"));
    expect(inhalt).toContain(t("datenschleuse.zustand.nicht_erreichbar"));
    // „noch nicht erreichbar“ ist benannt: Nach dem Start dauert es bis zu drei Minuten.
    expect(t("datenschleuse.zustand.nicht_erreichbar.ausweg")).toContain("drei Minuten");
    expect(inhalt).toContain(t("datenschleuse.zustand.nicht_erreichbar.ausweg"));
    expect(inhalt).toContain("30.11.2026, 10:00");
    // Gegenprobe: Der Zustand „bereit“ nennt den Anlauf nicht.
    const bereit = text({
      eingerichtet: true,
      worker: { ...WORKER_NICHT_ERREICHBAR, zustand: "bereit" },
      workerZeit: "30.11.2026, 10:00",
    });
    expect(bereit).toContain(t("datenschleuse.zustand.bereit"));
    expect(bereit).not.toContain("drei Minuten");
  });
});
