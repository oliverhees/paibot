/**
 * PaiBot – Aktion der Route „Budget erhöhen“: Der Besitzer gibt dem offenen Auftragsbaum eines
 * Fadens 10 000 Token mehr. Nur bei ausgeschöpftem Budget und höchstens fünfmal je Baum; das
 * entscheidet das Tor (`auftrag.budget_erhoehen`) aus Fakten, die der Server selbst liest. Das
 * Tagesbudget bleibt, wie es ist. Weiter geht es erst mit deiner nächsten Nachricht: Nichts
 * startet von selbst.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type ConversationId, isId } from "@paibot/shared/ids";
import { MAX_ZUSCHLAEGE, ZUSCHLAG_TOKENS } from "@paibot/shared/tor-fassung-5";
import type { RoutenAktion } from "../api/route";

function fadenId(params: Readonly<Record<string, string>>): ConversationId {
  const id = params.id;
  if (!isId("conversation", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/**
 * `POST /api/unterhaltungen/:id/budget`. Ohne Wurzel gibt es nichts zu erhöhen
 * (`nicht_gefunden`, vor dem Tor – wie beim Stoppen). Ist die Wurzel beendet, meldet die Route
 * das dem Tor als `auftragOffen = false`, und das Tor lehnt mit Beleg ab.
 */
export const fadenBudgetErhoehen: RoutenAktion<"fadenBudgetErhoehen"> = async (k) => {
  const id = fadenId(k.params);
  const faden = await repo.faeden.get(k.db, id);
  if (faden === undefined) throw new PaiBotError("nicht_gefunden");
  const wurzel = await repo.auftraege.letzteWurzel(k.db, id);
  if (wurzel === undefined) throw new PaiBotError("nicht_gefunden");
  const einstellungen = await repo.settings.auftragsEinstellungen(k.db);
  if (einstellungen === undefined) throw new PaiBotError("nicht_gefunden");
  const [baumTokens, zuschlag] = await Promise.all([
    repo.auftraege.baumTokens(k.db, wurzel.rootId),
    repo.auftraege.zuschlaege(k.db, wurzel.rootId),
  ]);
  const offen =
    wurzel.status === "gefragt" ||
    wurzel.status === "arbeitet" ||
    wurzel.status === "wartet_auf_dich";
  const ergebnis = await k.tor(
    k.nachweis,
    {
      type: "auftrag.budget_erhoehen",
      target: { conversationId: id, auftragId: wurzel.rootId },
    },
    {
      auftragOffen: offen,
      baumTokens,
      maxBaumTokens: einstellungen.maxTokens,
      baumZuschlagTokens: zuschlag.tokens,
      zuschlagTokens: ZUSCHLAG_TOKENS,
      zuschlaege: zuschlag.anzahl,
      maxZuschlaege: MAX_ZUSCHLAEGE,
    },
    async (entscheidung) => {
      const neu = await repo.auftraege.zuschlagAnhaengen(
        k.db,
        wurzel.rootId,
        entscheidung.actionId,
      );
      return { value: neu, result: { status: "ok" } };
    },
  );
  return {
    daten: {
      zuschlag: {
        nr: ergebnis.value.nr,
        tokens: ergebnis.value.tokens,
        maxZuschlaege: MAX_ZUSCHLAEGE,
      },
    },
  };
};
