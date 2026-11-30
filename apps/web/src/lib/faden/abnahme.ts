/**
 * PaiBot – du bleibst die letzte Instanz einer Abnahme: „Abnehmen“ schließt den Baum eines Fadens
 * als fertig, „Zurückgeben“ öffnet ihn mit deinem Grund wieder – auch einen schon fertigen. Beides
 * sind Besitzer-Aktionen mit einer Entscheidung des Tors und einem Beleg; kein Bot löst sie aus.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type Auftrag, type AuftragId, repo } from "@paibot/db";
import { botActor } from "@paibot/shared/aktionen";
import { PaiBotError } from "@paibot/shared/fehler";
import { type ConversationId, isId, newId } from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { zettelAbdruck, zettelBereinigen } from "@paibot/shared/zettel";
import type { RoutenAktion } from "../api/route";
import type { Einreihen } from "../warteschlange";

/** Grund, mit dem offene Unter-Aufträge enden, wenn du abnimmst („du hast abgenommen“). */
export const GRUND_ABGENOMMEN = "besitzer_nimmt_ab";

/** Grund, mit dem offene Unter-Aufträge enden, wenn du das Ergebnis zurückgibst. */
export const GRUND_ZURUECKGEGEBEN = "besitzer_gibt_zurueck";

function fadenId(params: Readonly<Record<string, string>>): ConversationId {
  const id = params.id;
  if (!isId("conversation", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/** Stände der Wurzel, in denen der Stab bei dir liegt und du zurückgeben kannst. */
function zurueckgebbar(wurzel: Auftrag): wurzel is Auftrag & {
  status: "wartet_auf_dich" | "fertig";
} {
  return wurzel.status === "wartet_auf_dich" || wurzel.status === "fertig";
}

/**
 * `POST /api/unterhaltungen/:id/abnehmen`: Du nimmst das Ergebnis des offenen Baums ab.
 *
 * Abnehmen geht nur, solange kein Lauf arbeitet (`lauf_aktiv`): Das Ergebnis, das du abnimmst,
 * soll das sein, das du gesehen hast. Ohne offenen Baum gibt es nichts abzunehmen
 * (`nicht_gefunden`, vor dem Tor – wie beim Stoppen). In EINER Transaktion enden die offenen
 * Unter-Aufträge, die Wurzel wird `fertig`, und der Faden steht auf `fertig` mit dem Stab bei dir.
 */
export const fadenAbnehmen: RoutenAktion<"fadenAbnehmen"> = async (k) => {
  const id = fadenId(k.params);
  const faden = await repo.faeden.get(k.db, id);
  if (faden === undefined) throw new PaiBotError("nicht_gefunden");
  const wurzel = await repo.auftraege.offeneWurzel(k.db, id);
  if (wurzel === undefined) throw new PaiBotError("nicht_gefunden");
  if ((await repo.runs.getActive(k.db, id)) !== undefined) throw new PaiBotError("lauf_aktiv");
  await k.tor(
    k.nachweis,
    { type: "auftrag.abnehmen", target: { conversationId: id, auftragId: wurzel.id } },
    { auftragOffen: true },
    async () => {
      const now = k.dienste.uhr.now();
      await k.db.transaction(async (tx) => {
        await repo.auftraege.offeneAbbrechen(tx, {
          grund: GRUND_ABGENOMMEN,
          rootId: wurzel.rootId,
          ohneWurzel: true,
          now,
        });
        await repo.auftraege.statusSetzen(tx, wurzel.id, {
          von: wurzel.status,
          nach: "fertig",
          grund: GRUND_ABGENOMMEN,
          now,
        });
        await repo.faeden.standSetzen(tx, id, {
          stand: "fertig",
          stabBei: repo.faeden.STAB_PERSON,
        });
      });
      return { value: undefined, result: { status: "ok" } };
    },
  );
  return { daten: { wurzelId: wurzel.rootId, stand: "fertig" as const } };
};

/**
 * `POST /api/unterhaltungen/:id/zurueckgeben`: Du gibst das Ergebnis mit einem Grund zurück.
 *
 * Gilt für die letzte Wurzel des Fadens, wenn der Stab bei dir liegt: Sie wartet auf dich (etwa
 * „Abnahme wartet auf dich“) oder ist schon `fertig` – auch eine erteilte Abnahme lässt sich so
 * überstimmen. Arbeitet gerade ein Bot, `lauf_aktiv`; ist der Baum abgebrochen oder gescheitert,
 * gibt es kein Ergebnis zurückzugeben (`nicht_gefunden`).
 *
 * Empfänger ist der Bot der Wurzel (in der Regel die Leitung). Dein Grund steht als deine
 * Nachricht im Faden und ist der Anlass seines neuen Laufs unter derselben Wurzel; einen neuen
 * Auftrag gibt es nicht, also zählt die Rückgabe auch nicht als Auftrag der Leitung (G-43).
 */
export function fadenZurueckgeben(einreihen: Einreihen): RoutenAktion<"fadenZurueckgeben"> {
  return async (k) => {
    const id = fadenId(k.params);
    const faden = await repo.faeden.get(k.db, id);
    if (faden === undefined) throw new PaiBotError("nicht_gefunden");
    const wurzel = await repo.auftraege.letzteWurzel(k.db, id);
    if (wurzel === undefined) throw new PaiBotError("nicht_gefunden");
    const aktiv = await repo.runs.getActive(k.db, id);
    if (aktiv !== undefined || wurzel.status === "arbeitet" || wurzel.status === "gefragt") {
      throw new PaiBotError("lauf_aktiv");
    }
    if (!zurueckgebbar(wurzel)) throw new PaiBotError("nicht_gefunden");
    const settings = await repo.settings.get(k.db);
    const grund = k.eingabe.grund;
    // Bereinigt, bevor der Abdruck entsteht, und genau so gespeichert: Beleg und gespeicherter
    // Grund sollen nie auseinandergehen.
    const zettel = zettelBereinigen(grund);
    // Bleibt nach dem Bereinigen nichts übrig, stand im Grund nur Unsichtbares: ungültige Eingabe,
    // bevor das Tor entscheidet und bevor ein Lauf ohne Anlass startet.
    if (zettel === "") {
      throw new PaiBotError("eingabe_ungueltig", { felder: [{ feld: "grund", code: "zu_kurz" }] });
    }
    const messageId = newId("message");
    await einreihen.bereit();
    const ergebnis = await k.tor(
      k.nachweis,
      {
        type: "auftrag.zurueckgeben",
        target: {
          conversationId: id,
          auftragId: wurzel.id as AuftragId,
          toBotId: wurzel.botId,
          zettelDigest: await zettelAbdruck(zettel),
        },
      },
      {
        zettelChars: Array.from(zettel).length,
        maxZettelChars: LIMITS.zettelChars,
        // Ohne Einstellungs-Zeile gilt der Not-Aus als eingeschaltet: Ein unbekannter Stand darf
        // beim Ausschalter nie „frei“ heißen.
        killSwitch: settings?.killSwitch ?? true,
      },
      async () => {
        const now = k.dienste.uhr.now();
        const value = await k.db.transaction(async (tx) => {
          await repo.auftraege.offeneAbbrechen(tx, {
            grund: GRUND_ZURUECKGEGEBEN,
            rootId: wurzel.rootId,
            ohneWurzel: true,
            now,
          });
          const nachricht = await repo.messages.insert(tx, {
            id: messageId,
            conversationId: id,
            role: "user",
            content: zettel,
          });
          await repo.events.append(tx, {
            conversationId: id,
            type: "message.created",
            data: { messageId: nachricht.id, role: "user", text: zettel },
          });
          const lauf = await repo.runs.createFuerAuftrag(tx, {
            conversationId: id,
            triggerMessageId: nachricht.id,
            botId: wurzel.botId,
            auftrag: { id: wurzel.id, rootId: wurzel.rootId, untrustedInput: wurzel.belastet },
            von: wurzel.status,
          });
          await repo.faeden.standSetzen(tx, id, {
            stand: "laufend",
            stabBei: botActor(wurzel.botId),
          });
          await repo.events.append(tx, {
            conversationId: id,
            type: "run.queued",
            data: { runId: lauf.id },
          });
          await einreihen.lauf({ runId: lauf.id, conversationId: id }, tx);
          return { messageId: nachricht.id, runId: lauf.id };
        });
        return { value, result: { status: "ok" } };
      },
    );
    return {
      daten: {
        wurzelId: wurzel.rootId,
        warFertig: wurzel.status === "fertig",
        ...ergebnis.value,
      },
      status: 202,
    };
  };
}
