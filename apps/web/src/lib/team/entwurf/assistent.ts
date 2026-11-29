/**
 * PaiBot – Entwürfe, die Pai schreibt: die Antwort des Modells als Team-Entwurf lesen und prüfen.
 * Reine Funktionen ohne Datenbank und ohne Netz.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import {
  ENTWURF_GRENZEN,
  type EntwurfFehler,
  type ModellEintrag,
  type PruefErgebnis,
  pruefeEntwurfText,
} from "./format";

/**
 * Ein Zaun um genau einen JSON-Block: ```json … ``` oder ``` … ```. Die Anweisung verbietet Zäune
 * (`ENTWURFS_ANWEISUNG` in `packages/agents/src/prompt.ts`), aber Modelle setzen sie trotzdem, und
 * ein Zaun ist nichts, worüber ein Besitzer nachdenken müsste.
 *
 * Genau einer: Zwei Blöcke heißen, dass die Antwort mehr als einen Entwurf anbietet. Welcher
 * gemeint ist, wüsste nur das Modell – also wird keiner genommen.
 */
const ZAUN = /```[ \t]*(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n?```/giu;

/** Was `nimmJsonText` aus einer Antwort holt, oder warum nicht. */
export type AntwortText =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly fehler: readonly EntwurfFehler[] };

/**
 * Holt den Text, der der Entwurf sein soll, aus der Antwort des Modells: die ganze Antwort (ohne
 * Leerraum an den Enden) oder, wenn sie genau einen Zaun enthält, dessen Inhalt.
 *
 * Es wird **nichts** repariert: kein fehlendes Komma ergänzt, keine Klammer geschlossen, kein
 * Fließtext um ein Objekt herum weggeschnitten. Was kein JSON ist, ist kein Entwurf – dann sagt
 * die Seite es und bietet „Nochmal“ und „Leer von Hand“ an. Ein stilles Reparieren würde einen
 * Entwurf anlegen, den so niemand geschrieben hat.
 */
export function nimmJsonText(antwort: string): AntwortText {
  const ganz = antwort.trim();
  if (ganz === "") return { ok: false, fehler: [{ pfad: "", code: "leer" }] };
  const bloecke = [...ganz.matchAll(ZAUN)];
  if (bloecke.length > 1) return { ok: false, fehler: [{ pfad: "", code: "kein_json" }] };
  const block = bloecke[0]?.[1];
  if (block === undefined) return { ok: true, text: ganz };
  const innen = block.trim();
  if (innen === "") return { ok: false, fehler: [{ pfad: "", code: "leer" }] };
  return { ok: true, text: innen };
}

export interface AssistentOptionen {
  /** Eigene Modelle; ohne Angabe bleiben Modelle, wie sie im Entwurf stehen. */
  readonly modelle?: readonly ModellEintrag[];
}

/**
 * Prüft die Antwort von Pai als Team-Entwurf: Text holen (`nimmJsonText`), dann dieselbe Prüfung
 * wie für eine Vorlage oder eine Datei – mit `quelle: "assistent"`. Damit gilt die Zusammenarbeit
 * immer als `aus`, auch wenn im Entwurf etwas anderes steht; ein Hinweis
 * (`zusammenarbeit_auf_aus`) sagt es (`format.ts`).
 *
 * Zu große Antworten weist `pruefeEntwurfText` ab (`ENTWURF_GRENZEN.textBytesMax`).
 */
export async function pruefeAntwortVonPai(
  antwort: string,
  optionen: AssistentOptionen = {},
): Promise<PruefErgebnis> {
  if (antwort.length > ENTWURF_GRENZEN.textBytesMax) {
    return { ok: false, fehler: [{ pfad: "", code: "zu_gross" }] };
  }
  const text = nimmJsonText(antwort);
  if (!text.ok) return text;
  return pruefeEntwurfText(text.text, {
    quelle: "assistent",
    ...(optionen.modelle === undefined ? {} : { modelle: optionen.modelle }),
  });
}
