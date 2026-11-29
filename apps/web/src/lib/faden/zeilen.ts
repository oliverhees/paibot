/**
 * PaiBot – erkannte Zeilen unter den Antworten eines Fadens: je Zeile, was erkannt wurde, der
 * Zettel als reiner Text und das Ergebnis des Tors mit seinem Beleg. Gelesen wird nur, was mit der
 * Antwort gespeichert wurde (`messages.zeilen`), nie neu erkannt; den Beleg findet die Anzeige über
 * dieselbe abgeleitete Kennung wie der Faden-Lauf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { zeileInDieserStufe, zeilenAktionId } from "@paibot/agents/raum";
import { type Database, type GespeicherterWunsch, type GespeicherteZeilen, repo } from "@paibot/db";
import type { ReceiptEntry } from "@paibot/shared/belege";
import type { ActionId, BotId, ConversationId } from "@paibot/shared/ids";
import type { BelegKurz, ZeileAnzeige } from "../chat/typen";

function anzeigeArt(wunsch: GespeicherterWunsch): ZeileAnzeige["art"] {
  switch (wunsch.art) {
    case "rueckgabe":
      return "zurueck";
    case "team":
      return "uebergabe";
    default:
      return wunsch.art;
  }
}

/**
 * Die gespeicherten Zeilen einer Antwort für die Anzeige. `entscheidung` liefert den Beleg zu einer
 * Kennung (Tor-Entscheidung), `undefined`, wenn das Tor noch nicht entschieden hat.
 */
export async function zeilenAnzeige(
  antwortId: string,
  zeilen: GespeicherteZeilen,
  entscheidung: (actionId: string) => Promise<BelegKurz | undefined>,
): Promise<ZeileAnzeige[]> {
  if (zeilen.unklar) return [{ art: "unklar", stand: "unklar" }];
  const liste: ZeileAnzeige[] = [];
  for (const wunsch of zeilen.wuensche) {
    const basis = {
      art: anzeigeArt(wunsch),
      ...(wunsch.ziel === null ? {} : { an: wunsch.ziel.name }),
      ...(wunsch.zettel === "" ? {} : { zettelText: wunsch.zettel }),
      ...(wunsch.fertigWenn === null ? {} : { fertigWenn: wunsch.fertigWenn }),
    };
    const stufe = zeileInDieserStufe(wunsch);
    if (stufe === "spaeter" || stufe === "ohne_ziel") {
      liste.push({ ...basis, stand: stufe });
      continue;
    }
    const beleg = await entscheidung(await zeilenAktionId(antwortId, wunsch.zeile));
    const outcome = beleg?.entscheidung?.outcome;
    liste.push({
      ...basis,
      stand: outcome === undefined ? "offen" : outcome === "allow" ? "erlaubt" : "abgelehnt",
      ...(beleg === undefined ? {} : { beleg }),
      ...(outcome !== undefined && outcome !== "allow" && beleg?.entscheidung
        ? { grund: beleg.entscheidung.grund }
        : {}),
      ...(wunsch.weg === null ? {} : { weg: wunsch.weg.code }),
    });
  }
  return liste;
}

/**
 * Erkannte Zeilen aller Antworten einer Unterhaltung, nach Kennung der Antwort. Leer, wenn keine
 * Antwort Zeilen trägt (jede Unterhaltung außerhalb eines Fadens).
 */
export async function ladeZeilen(
  db: Database,
  conversationId: ConversationId,
  belegKurz: (eintrag: ReceiptEntry) => BelegKurz | undefined,
): Promise<Record<string, ZeileAnzeige[]>> {
  const antworten = await repo.messages.zeilenDerUnterhaltung(db, conversationId);
  const namen = new Map<BotId, string>();
  const ergebnis: Record<string, ZeileAnzeige[]> = {};
  for (const a of antworten) {
    let von: string | undefined;
    if (a.botId !== null) {
      von = namen.get(a.botId) ?? (await repo.bots.get(db, a.botId))?.name;
      if (von !== undefined) namen.set(a.botId, von);
    }
    const liste = await zeilenAnzeige(a.id, a.zeilen, async (actionId) => {
      const eintrag = await repo.belege.entscheidungZu(db, actionId as ActionId);
      return eintrag === undefined ? undefined : belegKurz(eintrag);
    });
    if (liste.length > 0) {
      ergebnis[a.id] = von === undefined ? liste : liste.map((z) => ({ ...z, von }));
    }
  }
  return ergebnis;
}
