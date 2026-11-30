/**
 * PaiBot – die festen Zeilen einer Antwort im Faden in die Form bringen, in der sie mit der
 * Antwort gespeichert werden. Erkannt wird genau einmal, beim Abschluss der Antwort, auf dem Text,
 * der gespeichert wird; danach liest `fadenWeiter` nur noch diese Wünsche. So hängt die
 * Entscheidung nie davon ab, ob sich zwischen dem Ende der Antwort und dem Handler (oder nach einem
 * Absturz) Namen, Mitglieder oder Aufträge geändert haben.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import type { GespeicherterWunsch, GespeicherteZeilen } from "@paibot/db";
import type { BotId } from "@paibot/shared/ids";
import { zettelBereinigen } from "@paibot/shared/zettel";
import { erkenneZeilen, type RaumBot, type Wunsch, type ZeilenErgebnis } from "../raum";

/** Was über den Faden bekannt sein muss, um die Zeilen einer Antwort zu erkennen. */
export interface ZeilenUmfeld {
  /** Der Bot, der die Antwort geschrieben hat. */
  readonly geberBotId: string;
  readonly rolle: "leitung" | "mitglied";
  /** Alle Bots des Teams (die Leitung eingeschlossen). */
  readonly bots: readonly RaumBot[];
  readonly leitungId: string | null;
  /** Art des Auftrags, unter dem die Antwort entstand. */
  readonly auftragArt: string;
  /** Bots, die in dieser Wurzel schon einen Auftrag haben. */
  readonly botIdsMitAuftrag: readonly string[];
}

/** Wie die Antwort zu Ende ging. */
export interface AntwortAbschluss {
  readonly text: string;
  /** `succeeded`, wenn der Lauf normal endet; sonst wie er endet. */
  readonly laufStatus: string;
  /** Abschluss-Grund des Motors (`stop`, `length`, …); leer, wenn er keinen meldete. */
  readonly finishReason: string;
}

/** Gründe, bei denen die Antwort gar nicht gelesen wurde. */
const NICHT_GELESEN = new Set(["nicht_normal_beendet", "antwort_zu_lang"]);

function erkenne(umfeld: ZeilenUmfeld, text: string, laufStatus: string, grund: string) {
  return erkenneZeilen({
    text,
    geber: { botId: umfeld.geberBotId, rolle: umfeld.rolle },
    mitglieder: umfeld.bots,
    leitungId: umfeld.leitungId,
    abschluss: { laufStatus, grund },
    auftragArt: umfeld.auftragArt,
    conversationKind: "faden",
    botIdsMitAuftrag: umfeld.botIdsMitAuftrag,
  });
}

function speicherform(wunsch: Wunsch): GespeicherterWunsch {
  return {
    art: wunsch.art,
    zeile: wunsch.zeile,
    ziel:
      wunsch.ziel === null ? null : { botId: wunsch.ziel.botId as BotId, name: wunsch.ziel.name },
    // Derselbe bereinigte Text, der später im Auftrag steht und aus dem der Abdruck im Beleg
    // entsteht: Was du unter der Antwort siehst, ist genau das, was weiterging.
    zettel: zettelBereinigen(wunsch.zettel),
    fertigWenn: wunsch.fertigWenn,
    weg:
      wunsch.weg === null
        ? null
        : {
            code: wunsch.weg.code,
            inTabelle: wunsch.weg.inTabelle,
            geberRolle: wunsch.weg.geberRolle,
            zielRolle: wunsch.weg.zielRolle,
            art: wunsch.weg.art,
            auftragArt: wunsch.weg.auftragArt,
            sameTeam: wunsch.weg.sameTeam,
            zielHatAuftrag: wunsch.weg.zielHatAuftrag,
          },
  };
}

/** Hätte die Antwort etwas weitergegeben, wenn sie normal zu Ende gegangen wäre? */
function haetteZeilen(probe: ZeilenErgebnis): boolean {
  return probe.unklar || probe.wuensche.length > 0 || probe.verworfen.length > 0;
}

/**
 * Die erkannten Zeilen einer Antwort, wie sie mit ihr gespeichert werden. Rein, wirft nie.
 *
 * - Normal beendet (`succeeded` und `stop`): das Ergebnis von `erkenneZeilen`.
 * - Nicht normal beendet oder zu lang: **keine** Wünsche. Stand im Text trotzdem etwas, das wie
 *   eine Zeile aussieht, kommt die feste Zeile „Unklare Anweisung, nichts übergeben“ darunter –
 *   du sollst sehen, dass nichts weiterging, obwohl es so aussah.
 */
export function zeilenFuerAntwort(
  umfeld: ZeilenUmfeld,
  abschluss: AntwortAbschluss,
): GespeicherteZeilen {
  const ergebnis = erkenne(umfeld, abschluss.text, abschluss.laufStatus, abschluss.finishReason);
  if (ergebnis.grund !== null && NICHT_GELESEN.has(ergebnis.grund)) {
    // Nur für die Anzeige: Ob die Antwort zeilenartige Stellen hatte. Wünsche entstehen daraus nie.
    const probe = erkenne(umfeld, abschluss.text, "succeeded", "stop");
    return { fassung: 1, grund: ergebnis.grund, unklar: haetteZeilen(probe), wuensche: [] };
  }
  return {
    fassung: 1,
    grund: ergebnis.grund,
    unklar: ergebnis.unklar,
    wuensche: ergebnis.wuensche.map(speicherform),
  };
}
