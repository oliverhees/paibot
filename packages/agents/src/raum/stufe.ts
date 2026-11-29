/**
 * PaiBot – wie eine erkannte Zeile in dieser Stufe wirkt und unter welcher Kennung ihre Entscheidung
 * steht. Reine Funktionen: Der Faden-Lauf entscheidet damit, die Anzeige findet damit den Beleg.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type ActionId, abgeleiteteId } from "@paibot/shared/ids";

/** Was die Stufe von einer gespeicherten Zeile braucht (Teil von `messages.zeilen`). */
export interface ZeileFuerStufe {
  readonly art: "uebergabe" | "bitte" | "team" | "rueckgabe" | "fertig" | "frage";
  readonly ziel: { readonly botId: string; readonly name: string } | null;
  readonly weg: { readonly inTabelle: boolean; readonly zielRolle: string } | null;
}

/** Wirkung einer Zeile in dieser Stufe. */
export type ZeilenStufe = "melden" | "uebergeben" | "spaeter" | "ohne_ziel";

/**
 * Wie eine gespeicherte Zeile in dieser Stufe wirkt. Bitte eines Mitglieds auf erlaubtem Weg und
 * `Frage an dich:` kommen mit der nächsten Stufe: Sie gehen nicht durchs Tor, legen keinen Auftrag
 * an und gelten als „keine Zeile“ (die Anzeige sagt das mit einem festen Hinweis). Eine Zeile
 * `@Team …:` im Faden hat kein Ziel (nur Pai erreicht Teams, und nur aus seinem Chat); ohne Ziel
 * gibt es keinen Auftrag, also auch nichts zu entscheiden.
 */
export function zeileInDieserStufe(wunsch: ZeileFuerStufe): ZeilenStufe {
  if (wunsch.art === "fertig") return "melden";
  if (wunsch.art === "frage") return "spaeter";
  if (wunsch.art === "bitte" && wunsch.weg?.inTabelle === true) return "spaeter";
  if (wunsch.weg === null || wunsch.ziel === null || wunsch.weg.zielRolle === "team_fremd") {
    return "ohne_ziel";
  }
  return "uebergeben";
}

/**
 * Kennung der Entscheidung zu einer Zeile. Sie ist **abgeleitet**, nicht gewürfelt: aus der
 * Nachricht, in der die Zeile steht, und ihrer Zeilennummer. Beides ist nach dem Abschluss
 * unveränderlich (Trigger `messages_unveraenderlich`). Läuft der Faden-Lauf nach einem Absturz noch
 * einmal über dieselbe Antwort, trägt die Aktion dieselbe Kennung und läuft in die eindeutigen
 * Indizes (`belege_aktion_einmal`, `auftraege_einmal_je_entscheidung`) – es entsteht nie eine
 * zweite. Die Anzeige findet über dieselbe Ableitung den Beleg zu jeder Zeile.
 */
export function zeilenAktionId(antwortId: string, zeile: number): Promise<ActionId> {
  return abgeleiteteId("action", antwortId, String(zeile));
}
