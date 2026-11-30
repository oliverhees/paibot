/**
 * PaiBot – freie Namen für einen Team-Entwurf: schlägt für einen vergebenen Team- oder Bot-Namen
 * den nächsten freien Namen vor („Content“ → „Content 2“) und findet den ersten Namen eines
 * Entwurfs, der schon vergeben ist. Reine Funktionen ohne Datenbank; die bestehenden Namen kommen
 * als Liste herein.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { neuerNameUnzulaessig } from "@paibot/shared/namen";
import { ENTWURF_GRENZEN, type TeamEntwurf } from "./format";

/** So oft wird höchstens eine Zahl angehängt, bevor aufgegeben wird – weit über jeder möglichen Zahl an Teams oder Bots. */
const VORSCHLAG_MAX = 1000;

/** Bestehende Namen, gegen die ein Entwurf abgeglichen wird. */
export interface VorhandeneNamen {
  readonly teamNamen: readonly string[];
  readonly botNamen: readonly { readonly id: string; readonly name: string }[];
}

/** Zahl der Unicode-Codepoints, wie die Grenzen des Entwurfs sie zählen (`format.ts`). */
function zeichenZahl(text: string): number {
  let anzahl = 0;
  for (const _zeichen of text) anzahl += 1;
  return anzahl;
}

/** Hängt " <Zahl>" an, gekürzt auf `max` Zeichen – der Wunsch-Name weicht nur, wenn er sonst nicht passt. */
function mitZahl(gewuenscht: string, zahl: number, max: number): string {
  const anhang = ` ${zahl}`;
  const erlaubt = Math.max(max - zeichenZahl(anhang), 0);
  const zeichen = [...gewuenscht];
  const basis = zeichen.length <= erlaubt ? gewuenscht : zeichen.slice(0, erlaubt).join("");
  return `${basis}${anhang}`;
}

/**
 * Der gewünschte Name, oder – ist er vergeben – der erste mit angehängter Zahl, der es nicht ist
 * (`Content` → `Content 2` → `Content 3` …). `istVergeben` entscheidet, was als vergeben gilt; für
 * ein Team ist das die genaue Schreibweise, für einen Bot dieselbe Prüfung wie beim Anlegen von
 * Hand (`neuerNameUnzulaessig`).
 */
export function freierName(
  gewuenscht: string,
  max: number,
  istVergeben: (kandidat: string) => boolean,
): string {
  if (!istVergeben(gewuenscht)) return gewuenscht;
  for (let zahl = 2; zahl <= VORSCHLAG_MAX; zahl += 1) {
    const kandidat = mitZahl(gewuenscht, zahl, max);
    if (!istVergeben(kandidat)) return kandidat;
  }
  // Praktisch unerreichbar (höchstens `LIMITS.bots` Bots gibt es insgesamt); kein stiller Fehlschlag.
  throw new Error(`freierName: kein freier Name für „${gewuenscht}“ gefunden`);
}

/**
 * Der Entwurf mit freien Namen: Ist der Team-Name vergeben, trägt das Ergebnis den nächsten freien
 * („Content 2“); dasselbe gilt für jeden Bot-Namen. Die Leitung folgt dem umbenannten Bot – es
 * bleibt nie ein Verweis auf einen Namen stehen, den der Entwurf nicht mehr trägt. Der Entwurf, aus
 * dem dies gebaut wird (etwa die Vorlage selbst), bleibt unverändert.
 */
export function freieNamenVorschlagen(
  inhalt: TeamEntwurf,
  bestehende: VorhandeneNamen,
): TeamEntwurf {
  const teamName = freierName(inhalt.team.name, ENTWURF_GRENZEN.teamNameZeichen, (kandidat) =>
    bestehende.teamNamen.includes(kandidat),
  );
  let gesehen: { id: string; name: string }[] = [...bestehende.botNamen];
  let leitungName = inhalt.team.leitung.name;
  const bots = inhalt.bots.map((bot) => {
    const neuerName = freierName(
      bot.name,
      ENTWURF_GRENZEN.botNameZeichen,
      (kandidat) => neuerNameUnzulaessig(kandidat, gesehen) !== undefined,
    );
    gesehen = [...gesehen, { id: `\u0000entwurf:${bot.name}`, name: neuerName }];
    if (bot.name === inhalt.team.leitung.name) leitungName = neuerName;
    return neuerName === bot.name ? bot : { ...bot, name: neuerName };
  });
  return {
    ...inhalt,
    team: { ...inhalt.team, name: teamName, leitung: { name: leitungName } },
    bots,
  };
}

/**
 * Der erste Name im Entwurf, der schon vergeben ist – der Team-Name zuerst, dann die Bots in der
 * Reihenfolge des Entwurfs; `undefined`, wenn alle frei sind. Dieselbe Prüfung wie `namesFree` im
 * Vorhaben (`verwaltung.ts`), nur dass sie sagt, **welcher** Name es ist.
 */
export function ersterVergebenerName(
  inhalt: TeamEntwurf,
  bestehende: VorhandeneNamen,
): string | undefined {
  if (bestehende.teamNamen.includes(inhalt.team.name)) return inhalt.team.name;
  let gesehen: { id: string; name: string }[] = [...bestehende.botNamen];
  for (const bot of inhalt.bots) {
    if (neuerNameUnzulaessig(bot.name, gesehen) !== undefined) return bot.name;
    gesehen = [...gesehen, { id: `\u0000entwurf:${bot.name}`, name: bot.name }];
  }
  return undefined;
}
