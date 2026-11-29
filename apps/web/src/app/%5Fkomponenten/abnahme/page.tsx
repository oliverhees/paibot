/**
 * PaiBot – Beispielseite der Übergaben und der Abnahme im Faden, nur in der Entwicklung.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import type { Metadata } from "next";
import { nurInEntwicklung } from "../nur-entwicklung";
import { AbnahmeVorschau } from "./vorschau";

export const metadata: Metadata = { title: "Übergaben und Abnahme – Vorschau" };

/** Erkannte Zeilen unter Antworten und die Leiste der Abnahme, mit Beispiel-Daten. */
export default function AbnahmeSeite() {
  nurInEntwicklung();
  return <AbnahmeVorschau />;
}
