/**
 * PaiBot – Nachholen nach einem Absturz: Stirbt der Worker zwischen dem Ende eines Laufs und dem
 * Folge-Lauf, ist der Lauf schon beendet und steht in keiner Warteschlange mehr. Das Aufräumen
 * hängender Läufe findet ihn nie (es sucht `running` und `queued`). Ohne diesen Takt bliebe der
 * Faden für immer stehen.
 *
 * Nachgeholt wird nichts Eigenes: Für jeden unterbrochenen Faden läuft genau dasselbe
 * `fadenWeiter` wie im Handler. Dass daraus **ein** Folge-Lauf wird und kein zweiter, trägt die
 * abgeleitete Kennung der Entscheidung (`weiter.ts`), nicht dieser Auslöser.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import type { ConversationId, RunId } from "@paibot/shared/ids";
import { RUN_TUNING } from "../run/vertrag";
import type { FadenWeiterDeps, FadenWeiterErgebnis } from "./weiter";
import { fadenWeiter } from "./weiter";

export interface FadenNachholenOptions {
  /**
   * Ein Faden, dessen letzter Lauf seit so vielen Millisekunden beendet ist, ohne dass etwas
   * folgte, gilt als unterbrochen. Vorgabe: dieselbe Minute, nach der auch ein Lauf ohne
   * Herzschlag als hängend gilt (`RUN_TUNING.staleAfterMs`) – es ist dieselbe Frage („hier
   * arbeitet niemand mehr“), also dieselbe Zahl.
   */
  stillSeitMs?: number;
  /** Höchstzahl der Fäden je Durchgang. */
  limit?: number;
}

/** Was mit einem unterbrochenen Faden geschehen ist. */
export interface FadenNachgeholt {
  conversationId: ConversationId;
  /** Der beendete Lauf, an dem das Nachholen ansetzte. */
  runId: RunId;
  /** Das Ergebnis von `fadenWeiter`; fehlt, wenn der Versuch mit einem Fehler endete. */
  ergebnis?: FadenWeiterErgebnis;
  /** Der Fehler dieses einen Fadens. Die anderen laufen trotzdem weiter. */
  fehler?: unknown;
}

/**
 * Setzt jeden unterbrochenen Faden fort. Ein Faden gilt als unterbrochen, wenn sein Kopf auf
 * `laufend` steht, seine Wurzel offen ist, kein Lauf des Baums mehr aktiv ist und der letzte Lauf
 * seit `stillSeitMs` beendet ist (`repo.faeden.unterbrochene`).
 *
 * Wirft nie: Ein Faden, der nicht weitergeht, darf die anderen nicht aufhalten. Sein Fehler steht
 * im Ergebnis, und der Aufrufer protokolliert ihn.
 */
export async function fadenNachholen(
  deps: FadenWeiterDeps,
  options: FadenNachholenOptions = {},
): Promise<FadenNachgeholt[]> {
  const vor = new Date(deps.now().getTime() - (options.stillSeitMs ?? RUN_TUNING.staleAfterMs));
  const offen = await repo.faeden.unterbrochene(deps.db, {
    vor,
    ...(options.limit === undefined ? {} : { limit: options.limit }),
  });
  const erledigt: FadenNachgeholt[] = [];
  for (const faden of offen) {
    try {
      erledigt.push({
        conversationId: faden.conversationId,
        runId: faden.runId,
        ergebnis: await fadenWeiter(deps, faden.runId),
      });
    } catch (fehler) {
      erledigt.push({ conversationId: faden.conversationId, runId: faden.runId, fehler });
    }
  }
  return erledigt;
}
