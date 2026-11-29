/**
 * PaiBot – Vorschau der Übergaben und der Abnahme: dieselben Bausteine wie im Chat eines Fadens
 * (erkannte Zeilen unter der Antwort, Leiste der Abnahme), mit erfundenen Beispiel-Daten.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

"use client";

import { t } from "@paibot/shared/texte";
import { ErkannteZeileAnsicht } from "@paibot/ui";
import { useEffect, useState } from "react";
import type { ZeileAnzeige } from "../../../lib/chat/typen";
import { abnahmeLeiste, type FadenStandWert } from "../../../lib/faden/abnahme-leiste";
import { erkannteZeile } from "../../../lib/faden/zeilen-anzeige";
import { AbnahmeLeiste } from "../../(app)/chat/AbnahmeLeiste";
import styles from "./vorschau.module.css";

/** Szenen der Vorschau: Stand des Fadens, nach dem sich die Leiste richtet. */
export const ABNAHME_SZENEN = ["wartet_auf_abnahme", "fertig"] as const;
export type AbnahmeSzene = (typeof ABNAHME_SZENEN)[number];

const TEXTE = {
  naechsteStufe: t("faden.zeile.naechste_stufe"),
  ohneZiel: t("faden.zeile.ohne_ziel"),
  offen: t("faden.zeile.tor_offen"),
} as const;

const ZEIT = "2026-11-29T09:41:00.000Z";

/** Beispiel-Antworten der Leitung mit den Zeilen, die der Server darin erkannt hat. */
export const BEISPIEL_ANTWORTEN: { id: string; von: string; text: string; zeile: ZeileAnzeige }[] =
  [
    {
      id: "a1",
      von: "Lotte",
      text: "Ich verteile die Arbeit.\n@Ideen: Sammle fünf Blickwinkel. Grenzen: höchstens zwei Stunden. Fertig, wenn: fünf Stichpunkte",
      zeile: {
        art: "uebergabe",
        stand: "erlaubt",
        an: "Ideen",
        von: "Lotte",
        zettelText: "Sammle fünf Blickwinkel. Grenzen: höchstens zwei Stunden.",
        fertigWenn: "fünf Stichpunkte",
        weg: "leitung → mitglied",
        beleg: {
          id: "beleg-1",
          vollstaendig: true,
          aktion: "auftrag.uebergeben",
          zeit: ZEIT,
          seq: 41,
        },
      },
    },
    {
      id: "a2",
      von: "Lotte",
      text: "Noch zu allgemein.\nZurück an @Ideen: Bitte konkreter, mit einem Beispiel je Blickwinkel.",
      zeile: {
        art: "zurueck",
        stand: "abgelehnt",
        an: "Ideen",
        von: "Lotte",
        zettelText: "Bitte konkreter, mit einem Beispiel je Blickwinkel.",
        grund: "drei Aufträge an dieses Mitglied erreicht",
        weg: "leitung → mitglied",
        beleg: {
          id: "beleg-2",
          vollstaendig: true,
          aktion: "auftrag.uebergeben",
          zeit: ZEIT,
          seq: 47,
        },
      },
    },
    {
      id: "a3",
      von: "Lotte",
      text: "<b>Wichtig</b>\n@Ideen: Noch einmal.",
      zeile: { art: "unklar", stand: "unklar" },
    },
  ];

/**
 * Erkannte Zeilen unter drei Antworten (erlaubt mit aufgeklapptem Zettel und Grenzen als Vorschlag,
 * abgelehnt, unklar) und darunter die Leiste der Abnahme. Es gibt keine Abrufe: Die Knöpfe der
 * Leiste rufen hier nichts auf.
 */
export function AbnahmeVorschau() {
  const [szene, setSzene] = useState<AbnahmeSzene>("wartet_auf_abnahme");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("szene");
    if (s === "fertig" || s === "wartet_auf_abnahme") setSzene(s);
    document.documentElement.setAttribute(
      "data-theme",
      q.get("thema") === "hell" ? "light" : "dark",
    );
  }, []);
  const leiste = abnahmeLeiste(szene satisfies FadenStandWert);
  return (
    <main className={styles.seite} data-baustein="abnahme-vorschau">
      {BEISPIEL_ANTWORTEN.map((a, i) => (
        <article key={a.id} className={styles.antwort}>
          <p className={styles.von}>{a.von}</p>
          <p className={styles.text}>{a.text}</p>
          <ErkannteZeileAnsicht
            zeile={erkannteZeile(a.zeile, "Europe/Berlin", TEXTE)}
            offen={i === 0}
          />
        </article>
      ))}
      {leiste && (
        <AbnahmeLeiste
          zustand={leiste}
          belegePfad="/belege?wurzel=beispiel"
          onAbnehmen={async () => {}}
          onZurueckgeben={async () => false}
        />
      )}
    </main>
  );
}
