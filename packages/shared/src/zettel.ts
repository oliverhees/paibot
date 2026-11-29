/**
 * PaiBot – Abdruck eines Auftragszettels für die Belege des Tors.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { LIMITS } from "./constants";
import type { Sha256Digest } from "./grundtypen";

/**
 * Vorsatz vor dem Text, damit derselbe Abdruck nie aus einer anderen Quelle entstehen kann (wie
 * beim Abdruck eines Entwurfs und einer Werkzeug-Beschreibung).
 */
export const ZETTEL_ABDRUCK_VORSATZ = "paibot.zettel.v1\n";

/**
 * Bereiche der Zeichen, die in einem Zettel nicht stehen dürfen: Steuerzeichen außer Tabulator und
 * Zeilenwechsel, dazu unsichtbare Format- und Richtungszeichen. Zeichen für Zeichen dieselbe Menge,
 * die die Datenbank als `auftraege_zettel_bereinigt` prüft
 * (`packages/db/drizzle/0020_auftraege.sql`); hier wird sie entfernt, statt die Zeile abzuweisen.
 *
 * Als Zahlenpaare und nicht als Zeichenklasse im Quelltext: Die Zeichen selbst sind unsichtbar,
 * eine Zeile voll davon kann niemand nachlesen oder in einer Prüfung vergleichen.
 */
export const UNERLAUBTE_BEREICHE: readonly (readonly [number, number])[] = [
  [0x01, 0x08],
  [0x0b, 0x1f],
  [0x7f, 0x9f],
  [0xad, 0xad],
  [0x61c, 0x61c],
  [0x180e, 0x180e],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x2064],
  [0x2066, 0x206f],
  [0xfeff, 0xfeff],
  [0xfff9, 0xfffb],
];

const UNERLAUBT = new RegExp(
  `[${UNERLAUBTE_BEREICHE.map(([von, bis]) => `\\u{${von.toString(16)}}-\\u{${bis.toString(16)}}`).join("")}]`,
  "gu",
);

/**
 * Bringt einen Zettel in die Form, die gespeichert und entschieden wird: Zeilenenden als `\n`,
 * Unicode in NFC, ohne unsichtbare Steuer- und Richtungszeichen, an den Enden gekürzt und auf
 * `LIMITS.zettelChars` Zeichen begrenzt. Zeilenwechsel bleiben – anders als beim Anzeigetext ist
 * ein Zettel mehrzeilig.
 *
 * Der Abdruck für das Tor entsteht immer aus dem **bereinigten** Text: Beleg und gespeicherter
 * Zettel sollen nie auseinanderlaufen.
 */
export function zettelBereinigen(text: string, maxZeichen: number = LIMITS.zettelChars): string {
  const sauber = text.replace(/\r\n?/gu, "\n").normalize("NFC").replace(UNERLAUBT, "").trim();
  const zeichen = Array.from(sauber);
  return zeichen.length > maxZeichen ? zeichen.slice(0, maxZeichen).join("").trimEnd() : sauber;
}

/**
 * Abdruck eines Auftragszettels: `sha256:` + Hex klein über die UTF-8-Bytes von Vorsatz und Text.
 * Im Ziel einer Entscheidung (`faden.anlegen`, `auftrag.uebergeben`, `auftrag.zurueckgeben`) steht
 * nur dieser Abdruck, nie der Text selbst – der Beleg verrät so den Inhalt nicht, belegt aber, dass
 * genau dieser Zettel entschieden wurde.
 *
 * Gerechnet wird mit Web Crypto (`globalThis.crypto.subtle`), damit Server und Browser denselben
 * Weg gehen; deshalb ist die Funktion asynchron.
 */
export async function zettelAbdruck(text: string): Promise<Sha256Digest> {
  const bytes = new TextEncoder().encode(`${ZETTEL_ABDRUCK_VORSATZ}${text}`);
  const summe = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(summe), (byte) => byte.toString(16).padStart(2, "0"));
  return `sha256:${hex.join("")}` as Sha256Digest;
}
