/**
 * PaiBot – einen Faden stoppen: Du nimmst den Staffelstab zurück. Der ganze Auftragsbaum dieses
 * Fadens endet `abgebrochen`, ein laufender Lauf wird zum Abbruch vorgemerkt – andere Fäden laufen
 * weiter. Dafür gibt es keinen Not-Aus und keinen zweiten Weg: eine Entscheidung, ein Baum.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type ConversationId, isId } from "@paibot/shared/ids";
import type { RoutenAktion } from "../api/route";

/**
 * Grund, mit dem die Aufträge eines gestoppten Fadens enden („du hast den Faden gestoppt“). Fester
 * Code im Format der Fehlercodes, wie `auftraege.end_grund` ihn verlangt; nie aus einem Modell.
 */
export const GRUND_GESTOPPT = "besitzer_stoppt";

function fadenId(params: Readonly<Record<string, string>>): ConversationId {
  const id = params.id;
  if (!isId("conversation", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/**
 * `POST /api/unterhaltungen/:id/stoppen`: Stoppt den Faden und holt den Stab zurück.
 *
 * Reihenfolge in der Transaktion: erst alle offenen Aufträge des Baums beenden, dann den Kopf auf
 * `abgebrochen` setzen. Danach erst wird der laufende Lauf vorgemerkt – er endet von selbst, und
 * ein Folge-Lauf kann nicht mehr entstehen, weil die Wurzel nicht mehr offen ist
 * (`folgeAnlegenBedingt` prüft genau das in derselben Anweisung, die den Folge-Auftrag anlegt).
 *
 * Gibt es gerade keinen offenen Baum, meldet die Route `nicht_gefunden`, bevor das Tor entscheidet:
 * Das Ziel einer Entscheidung ist ein bestimmter Auftrag (`auftrag.abbrechen`), und ohne offene
 * Wurzel gibt es keinen. Der Faden war dann schon ruhig und der Stab liegt bereits bei dir – es
 * gäbe nichts zu entscheiden und nichts zu ändern.
 */
export const fadenStoppen: RoutenAktion<"fadenStoppen"> = async (k) => {
  const id = fadenId(k.params);
  const faden = await repo.faeden.get(k.db, id);
  if (faden === undefined) throw new PaiBotError("nicht_gefunden");
  const wurzel = await repo.auftraege.offeneWurzel(k.db, id);
  if (wurzel === undefined) throw new PaiBotError("nicht_gefunden");
  const aktiv = await repo.runs.getActive(k.db, id);
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "auftrag.abbrechen", target: { conversationId: id, auftragId: wurzel.id } },
    { auftragOffen: true },
    async () => {
      const now = k.dienste.uhr.now();
      const beendet = await k.db.transaction(async (tx) => {
        const ids = await repo.auftraege.offeneAbbrechen(tx, {
          grund: GRUND_GESTOPPT,
          rootId: wurzel.rootId,
          now,
        });
        await repo.faeden.standSetzen(tx, id, {
          stand: "abgebrochen",
          stabBei: repo.faeden.STAB_PERSON,
        });
        return ids;
      });
      if (aktiv !== undefined) await repo.runs.requestCancel(k.db, aktiv.id, { now });
      return { value: beendet, result: { status: "ok" } };
    },
  );
  return {
    daten: {
      wurzelId: wurzel.rootId,
      beendet: ergebnis.value.length,
      laufVorgemerkt: aktiv?.id,
    },
  };
};
