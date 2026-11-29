/**
 * PaiBot – der Kopf eines Fadens: Stand, Staffelstab und die Frage, ob eine Antwort unterwegs
 * hängen geblieben ist. Alles davon wird **gerechnet**, nicht gespeichert: Es gibt keinen zweiten
 * Ort, der vom Stand der Aufträge abweichen könnte.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type Database, type Faden, repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type ConversationId, isId } from "@paibot/shared/ids";
import type { RoutenAktion } from "../api/route";

/**
 * Fester Text, wenn der Worker zwischen dem Ende eines Laufs und dem Folge-Lauf gestorben ist.
 *
 * Die Minute darin ist keine eigene Zahl, sondern dieselbe, nach der der Aufräum-Takt des Workers
 * den Faden wirklich fortsetzt (`RUN_TUNING.staleAfterMs`, 60 000 ms). Weil der Text ein fester
 * Satz ist und keine gerechnete Zeichenkette, hält ein Test die beiden zusammen: Ändert jemand die
 * Schwelle, wird er rot, und der Satz muss mit.
 */
export const UNTERBROCHEN_TEXT = "Antwort unterbrochen, geht in einer Minute weiter.";

/**
 * Wie lange ein beendeter Lauf still sein muss, bevor der Kopf von „unterbrochen“ spricht. Exakt
 * die Schwelle des Nachholens (`RUN_TUNING.staleAfterMs` in
 * `packages/agents/src/run/vertrag.ts`): Was der Kopf anzeigt, holt derselbe Takt auch wirklich
 * nach. Wäre sie hier kleiner, meldete der Kopf eine Unterbrechung, während im Hintergrund noch die
 * ganz normale Übergabe läuft.
 *
 * Die Zahl steht hier noch einmal, statt importiert zu werden: Die Web-App darf `@paibot/agents`
 * nicht importieren (Abhängigkeits-Regeln in `biome.json`; erlaubt ist allein
 * `@paibot/agents/raum`). Damit die beiden Zahlen nicht auseinanderlaufen, liest ein Test den
 * Quelltext des Vertrags und vergleicht; weicht eine ab, wird er rot.
 */
export const UNTERBROCHEN_NACH_MS = 60_000;

/**
 * Der Kopf eines Fadens, so wie der Browser ihn bekommt. Nicht zu verwechseln mit `repo.faeden`s
 * `FadenKopf` (die Zeile der Datenbank) oder `FadenKopfDaten` in `@paibot/ui` (reine Anzeige-Daten,
 * die der Baustein daraus baut).
 */
export interface FadenKopfZustand {
  id: ConversationId;
  ziel: string;
  fertigWenn: readonly string[];
  abnahme: Faden["acceptance"];
  stand: Faden["stand"];
  /** Wer den Staffelstab hat: `bot:…`, `besitzer` oder niemand. */
  stabBei: string | null;
  /** Im Faden stand einmal fremder Inhalt; wird nie zurückgenommen. */
  belastet: boolean;
  /** Eine Antwort ist unterwegs hängen geblieben; der Worker holt sie nach. */
  unterbrochen: boolean;
  /** Fester Text dazu; fehlt, solange nichts hängt. */
  hinweis?: string;
  /** Kennung der letzten Wurzel (Filter der Belege je Auftragsbaum); fehlt ohne Auftrag. */
  wurzelId?: string;
}

function fadenId(params: Readonly<Record<string, string>>): ConversationId {
  const id = params.id;
  if (!isId("conversation", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/**
 * Hängt in diesem Faden eine Antwort? Die Frage beantwortet dieselbe Abfrage, die auch der
 * Aufräum-Takt des Workers stellt (`repo.faeden.unterbrochene`), nur auf einen Faden eingegrenzt:
 * Kopf auf `laufend`, Wurzel offen, kein Lauf des Baums mehr aktiv, und der letzte Lauf seit über
 * einer Minute beendet. So kann die Anzeige nie etwas anderes sagen als das, was gleich geschieht.
 */
export async function istUnterbrochen(
  db: Database,
  conversationId: ConversationId,
  jetzt: Date,
): Promise<boolean> {
  const offen = await repo.faeden.unterbrochene(db, {
    vor: new Date(jetzt.getTime() - UNTERBROCHEN_NACH_MS),
    conversationId,
    limit: 1,
  });
  return offen.length > 0;
}

/**
 * `GET /api/unterhaltungen/:id/faden`: der Kopf eines Fadens. Liest nur – keine Entscheidung des
 * Tors, kein Beleg. Für eine Unterhaltung ohne Faden (Zwiegespräch mit Pai) meldet die Route
 * `nicht_gefunden`: Sie hat keinen Kopf, nicht einen leeren.
 */
export const fadenKopf: RoutenAktion<"fadenKopf"> = async (k) => {
  const id = fadenId(k.params);
  const faden = await repo.faeden.get(k.db, id);
  if (faden === undefined) throw new PaiBotError("nicht_gefunden");
  const [unterbrochen, wurzel] = await Promise.all([
    istUnterbrochen(k.db, id, k.dienste.uhr.now()),
    repo.auftraege.letzteWurzel(k.db, id),
  ]);
  const kopf: FadenKopfZustand = {
    id: faden.conversationId,
    ziel: faden.goal,
    fertigWenn: faden.fertigWenn,
    abnahme: faden.acceptance,
    stand: faden.stand,
    stabBei: faden.stabBei ?? null,
    belastet: faden.belastet,
    unterbrochen,
    ...(unterbrochen ? { hinweis: UNTERBROCHEN_TEXT } : {}),
    ...(wurzel === undefined ? {} : { wurzelId: wurzel.id }),
  };
  return { daten: { faden: kopf } };
};
