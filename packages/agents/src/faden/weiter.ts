/**
 * PaiBot – was nach dem Ende eines Laufs im Faden geschieht: Wer den Staffelstab bekommt,
 * entscheiden die Raum-Regeln; ob der nächste Lauf wirklich entsteht, entscheidet in einer
 * einzigen bedingten Anweisung die Datenbank. Diese Datei läuft im **Handler** des Workers,
 * niemals innerhalb eines Laufs: Solange der Lauf noch offen ist, lehnt das Tor jede Übergabe
 * mit `lauf_aktiv` ab, und zwei Läufe je Auftragsbaum gibt es nicht.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type AuftragId, type Database, type GespeicherterWunsch, repo } from "@paibot/db";
import { type Gate, isGateDenied } from "@paibot/gate";
import { type ActionRequest, botActor } from "@paibot/shared/aktionen";
import { PaiBotError } from "@paibot/shared/fehler";
import {
  type ActionId,
  abgeleiteteId,
  type BotId,
  type ConversationId,
  type RunId,
} from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { meldungPasstZurRolle } from "@paibot/shared/tor-fassung-5";
import { zettelAbdruck, zettelBereinigen } from "@paibot/shared/zettel";
import {
  ermittleNaechstenSchritt,
  messeAuftragsGrenzen,
  type NaechsterSchritt,
  type StabZeile,
  type ZielRolle,
  zaehleAuftraegeJeMitglied,
  zaehleBitten,
  zaehleBreite,
} from "../raum";
import { type FadenLage, ladeFadenLage } from "./lage";

/** Reiht einen Lauf in derselben Transaktion ein, in der er entsteht. */
export interface FadenEinreihen {
  lauf(job: { runId: RunId; conversationId: ConversationId }, tx: Database): Promise<void>;
}

export interface FadenWeiterDeps {
  db: Database;
  gate: Gate;
  now(): Date;
  einreihen: FadenEinreihen;
}

/** Was `fadenWeiter` getan hat. Für das Protokoll des Workers und für die Tests. */
export type FadenWeiterErgebnis =
  | { aktion: "nichts"; grund: string }
  | { aktion: "folge_lauf"; runId: RunId; auftragId: AuftragId; botId: BotId; art: string }
  | { aktion: "stab_an_besitzer"; grund: string }
  | { aktion: "ende"; grund: string };

/**
 * Wie der Lauf endete, in der Form, die `erkenneZeilen` und `ermittleNaechstenSchritt` lesen.
 * Nur ein Lauf, der normal zu Ende ging, darf etwas weitergeben; ein abgebrochener oder
 * gescheiterter Lauf beendet die Kette (sonst liefe eine Kette über einen Fehler hinweg weiter).
 */
function ergebnisVon(status: string): "normal" | "fehlgeschlagen" | "abgebrochen" {
  if (status === "succeeded") return "normal";
  if (status === "cancelled") return "abgebrochen";
  return "fehlgeschlagen";
}

/**
 * Ein Weg, dessen Ziel-Rolle das Tor kennt. `team_fremd` steht nur an einer Zeile `@Team …:`, und
 * die schreibt im Faden niemand: `waehleWeg` nennt sie dort `verboten_team_von_nicht_pai` und lässt
 * das Ziel leer. Die Fassung 5 führt die Rolle deshalb gar nicht (`ZIEL_ROLLEN`).
 */
type TorWeg = Omit<NonNullable<GespeicherterWunsch["weg"]>, "zielRolle"> & {
  readonly zielRolle: Exclude<ZielRolle, "team_fremd">;
};

/**
 * Fakten der Aktion `auftrag.uebergeben`: alle aus der Datenbank, keiner aus dem Text. Die Länge
 * des Zettels kommt vom **bereinigten** Text, also von genau dem, der gespeichert wird und aus dem
 * der Abdruck entsteht – nicht von der rohen Zeile.
 */
function uebergabeFakten(
  lage: FadenLage,
  zielBotId: BotId,
  zielPausiert: boolean,
  weg: TorWeg,
  zettel: { chars: number; now: Date },
) {
  const grenze = messeAuftragsGrenzen(
    {
      tiefe: lage.tiefe + 1,
      anzahl: lage.baum.length + 1,
      tokens: lage.baumTokens,
      alterSekunden: Math.max(
        0,
        Math.floor((zettel.now.getTime() - lage.lauf.wurzel.createdAt.getTime()) / 1000),
      ),
    },
    {
      maxTiefe: lage.grenzen.maxTiefe,
      maxAnzahl: lage.grenzen.maxAnzahl,
      maxTokens: lage.grenzen.maxTokens + lage.zuschlagTokens,
      maxMinuten: lage.grenzen.maxMinuten,
    },
  );
  const jeMitglied = zaehleAuftraegeJeMitglied(
    lage.baum,
    lage.lauf.wurzel.id,
    lage.lauf.botId,
    zielBotId,
    weg.art,
    lage.grenzen.auftraegeJeMitglied,
  );
  const bitten = zaehleBitten(
    lage.baum,
    lage.lauf.auftrag.id,
    weg.art,
    lage.grenzen.bittenJeAuftrag,
  );
  const breite = zaehleBreite(lage.baum, lage.lauf.auftrag.id, 1, lage.grenzen.maxBreite);
  return {
    geberRolle: weg.geberRolle,
    zielRolle: weg.zielRolle,
    art: weg.art,
    auftragArt: lage.lauf.auftrag.art,
    sameTeam: weg.sameTeam,
    conversationKind: "faden" as const,
    zusammenarbeit: lage.zusammenarbeit,
    stabschefErlaubt: lage.grenzen.stabschefErlaubt,
    // Jeder Lauf im Faden geht auf deine Nachricht zurück: Die Wurzel entsteht nur daraus. Der
    // Wert kommt aus `laufAusloeser` (`run/nahtstellen.ts`), der einen Stelle für Lauf-Fakten.
    trigger: lage.lauf.ausloeser,
    untrustedInput: lage.lauf.untrustedInput || lage.fadenBelastet,
    killSwitch: lage.grenzen.killSwitch,
    toBotPaused: zielPausiert,
    auftragOffen: !repo.auftraege.istEnde(lage.lauf.auftrag.status),
    zielHatAuftrag: weg.zielHatAuftrag ?? false,
    zielImPfad: weg.zielRolle === "selbst",
    tiefe: grenze.tiefe.wert ?? 0,
    maxTiefe: grenze.tiefe.grenze,
    baumAuftraege: grenze.anzahl.wert ?? 0,
    maxBaumAuftraege: grenze.anzahl.grenze,
    baumSekunden: grenze.zeit.wert ?? 0,
    maxBaumSekunden: grenze.zeit.grenze,
    // Mehrere Übergaben je Antwort gibt es in dieser Fassung nicht: Es zählt die erste Zeile.
    uebergabeAntworten: 0,
    maxUebergabeAntworten: 1,
    offeneUnterauftraege: breite.anzahl,
    maxBreite: breite.grenze,
    auftraegeAnZiel: jeMitglied.anzahl,
    maxAuftraegeJeMitglied: jeMitglied.grenze,
    bittenImAuftrag: bitten.anzahl,
    maxBitten: bitten.grenze,
    zettelChars: zettel.chars,
    maxZettelChars: LIMITS.zettelChars,
  };
}

/**
 * Legt den Folge-Auftrag und seinen Lauf in **einer** Transaktion an. Der Auftrag entsteht nur,
 * wenn der Not-Aus aus ist, die Not-Aus-Epoche noch die der Wurzel ist, die Wurzel offen ist und
 * der Empfänger nicht pausiert ist – geprüft in derselben Anweisung, die schreibt
 * (`folgeAnlegenBedingt`). Greift eine Bedingung nicht, entsteht nichts und niemand bekommt einen
 * Fehler: Der Faden steht still, und er soll stillstehen.
 */
async function folgeLauf(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  eingabe: {
    art: "uebergabe" | "rueckgabe" | "rueckkehr";
    parentAuftragId: AuftragId;
    botId: BotId;
    geber?: string;
    zettel?: string;
    fertigWenn?: string;
    actionId: string;
  },
): Promise<FadenWeiterErgebnis> {
  try {
    return await folgeLaufAnlegen(deps, lage, eingabe);
  } catch (fehler) {
    // Dieselbe Entscheidung, dieselbe Art, derselbe Empfänger gibt es nur einmal (eindeutiger
    // Index `auftraege_einmal_je_entscheidung`). Lief `fadenWeiter` nach einem Absturz ein zweites
    // Mal, steht der Folge-Auftrag also schon – und es bleibt bei genau einem Folge-Lauf.
    if (fehler instanceof PaiBotError && fehler.code === "eingabe_ungueltig") {
      return { aktion: "nichts", grund: "schon_angelegt" };
    }
    throw fehler;
  }
}

async function folgeLaufAnlegen(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  eingabe: {
    art: "uebergabe" | "rueckgabe" | "rueckkehr";
    parentAuftragId: AuftragId;
    botId: BotId;
    geber?: string;
    zettel?: string;
    fertigWenn?: string;
    actionId: string;
  },
): Promise<FadenWeiterErgebnis> {
  return repo.withTransaction(deps.db, async (tx) => {
    const auftrag = await repo.auftraege.folgeAnlegenBedingt(tx, {
      art: eingabe.art,
      parentAuftragId: eingabe.parentAuftragId,
      conversationId: lage.lauf.conversationId,
      botId: eingabe.botId,
      ...(eingabe.geber === undefined ? {} : { geber: eingabe.geber as never }),
      ...(eingabe.zettel === undefined ? {} : { zettel: eingabe.zettel }),
      ...(eingabe.fertigWenn === undefined ? {} : { fertigWenn: eingabe.fertigWenn }),
      actionId: eingabe.actionId as never,
      belastet: lage.lauf.untrustedInput || lage.fadenBelastet,
    });
    if (auftrag === undefined) return { aktion: "nichts", grund: "bedingung_greift_nicht" };
    const lauf = await repo.runs.createFuerAuftrag(tx, {
      conversationId: lage.lauf.conversationId,
      triggerMessageId: lage.lauf.triggerMessageId,
      botId: auftrag.botId,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: auftrag.belastet },
    });
    await repo.faeden.standSetzen(tx, lage.lauf.conversationId, {
      stand: "laufend",
      stabBei: botActor(auftrag.botId),
    });
    await repo.events.append(tx, {
      conversationId: lage.lauf.conversationId,
      type: "run.queued",
      data: { runId: lauf.id },
    });
    await deps.einreihen.lauf({ runId: lauf.id, conversationId: lage.lauf.conversationId }, tx);
    return {
      aktion: "folge_lauf",
      runId: lauf.id,
      auftragId: auftrag.id,
      botId: auftrag.botId,
      art: eingabe.art,
    };
  });
}

/** Schließt den Auftrag des beendeten Laufs, wenn er noch offen ist. Fehlt er, bleibt alles. */
async function auftragSchliessen(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  nach: "fertig" | "wartet_auf_dich" | "gescheitert" | "abgebrochen",
  grund: string,
): Promise<boolean> {
  const stand = lage.lauf.auftrag.status;
  if (repo.auftraege.istEnde(stand)) return false;
  if (!repo.auftraege.canTransition(lage.lauf.auftrag.art, stand, nach)) return false;
  try {
    await repo.auftraege.statusSetzen(deps.db, lage.lauf.auftrag.id, {
      von: stand,
      nach,
      grund,
      now: deps.now(),
    });
    return true;
  } catch (fehler) {
    // Ein anderer Weg war schneller (du hast übernommen, der Not-Aus lief). Dann steht der Stand
    // schon richtig, und hier ist nichts mehr zu tun.
    if (fehler instanceof repo.StatuswechselError) return false;
    throw fehler;
  }
}

/** Setzt die Wurzel auf `nach`, wenn sie noch offen ist und der Weg dorthin erlaubt ist. */
async function wurzelSetzen(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  nach: "fertig" | "wartet_auf_dich",
  grund: string,
): Promise<void> {
  const stand = lage.lauf.wurzel.status;
  if (stand === nach || repo.auftraege.istEnde(stand)) return;
  if (!repo.auftraege.canTransition("wurzel", stand, nach)) return;
  try {
    await repo.auftraege.statusSetzen(deps.db, lage.lauf.wurzel.id, {
      von: stand,
      nach,
      grund,
      now: deps.now(),
    });
  } catch (fehler) {
    if (!(fehler instanceof repo.StatuswechselError)) throw fehler;
  }
}

/**
 * Der Stab liegt wieder bei dir: Der Faden wartet, und von selbst startet nichts mehr.
 *
 * Ein Unter-Auftrag ist mit diesem Schritt erledigt (`fertig`); die Wurzel dagegen wartet nur –
 * `fertig` wird sie allein durch eine Meldung „Fertig:“, nie dadurch, dass jemandem nichts mehr
 * einfiel. Ist der beendete Auftrag selbst die Wurzel, wird sie deshalb nicht geschlossen.
 */
async function stabAnBesitzer(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  grund: string,
  stand: "wartet_auf_dich" | "wartet_auf_abnahme" = "wartet_auf_dich",
): Promise<FadenWeiterErgebnis> {
  if (lage.lauf.auftrag.id !== lage.lauf.wurzel.id) {
    await auftragSchliessen(deps, lage, "fertig", grund);
  }
  await wurzelSetzen(deps, lage, "wartet_auf_dich", grund);
  await repo.faeden.standSetzen(deps.db, lage.lauf.conversationId, {
    stand,
    stabBei: repo.faeden.STAB_PERSON,
  });
  return { aktion: "stab_an_besitzer", grund };
}

/**
 * Bei „fertig“ sind auch die noch offenen Aufträge auf dem Weg zur Wurzel erledigt (etwa der
 * Auftrag, unter dem die Leitung eine Rückgabe schrieb: Er blieb offen, damit die Rückkehr an ihn
 * anknüpft). Ohne das bräche `offeneAbbrechen` sie ab, und ein fertiger Baum sähe teilweise
 * abgebrochen aus.
 */
async function vorfahrenFertig(deps: FadenWeiterDeps, lage: FadenLage, grund: string) {
  const nach = new Map(lage.baum.map((a) => [a.id, a]));
  let id = lage.lauf.auftrag.parentAuftragId;
  for (let i = 0; id !== null && i <= lage.baum.length; i++) {
    const eintrag = nach.get(id);
    if (eintrag === undefined || eintrag.id === lage.lauf.wurzel.id) return;
    const art = eintrag.art as Parameters<typeof repo.auftraege.canTransition>[0];
    const stand = eintrag.status as Parameters<typeof repo.auftraege.canTransition>[1];
    if (!repo.auftraege.istEnde(stand) && repo.auftraege.canTransition(art, stand, "fertig")) {
      try {
        await repo.auftraege.statusSetzen(deps.db, eintrag.id as AuftragId, {
          von: stand,
          nach: "fertig",
          grund,
          now: deps.now(),
        });
      } catch (fehler) {
        if (!(fehler instanceof repo.StatuswechselError)) throw fehler;
      }
    }
    id = eintrag.elternId as AuftragId | null;
  }
}

/** Der Baum ist zu Ende: Auftrag und Wurzel schließen, der Faden wartet wieder auf dich. */
async function baumBeenden(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  grund: string,
): Promise<FadenWeiterErgebnis> {
  const fertig = grund === "fertig";
  await auftragSchliessen(deps, lage, fertig ? "fertig" : "abgebrochen", grund);
  // „Fertig“ gilt für den ganzen Baum: Erst die Wurzel schließen, dann den Rest abbrechen – sonst
  // bräche der Abbruch die Wurzel mit ab, und ein fertiger Faden sähe aus wie ein abgebrochener.
  if (fertig) {
    await vorfahrenFertig(deps, lage, grund);
    await wurzelSetzen(deps, lage, "fertig", grund);
  }
  await repo.auftraege.offeneAbbrechen(deps.db, {
    grund,
    rootId: lage.lauf.wurzel.id,
    now: deps.now(),
  });
  await repo.faeden.standSetzen(deps.db, lage.lauf.conversationId, {
    stand: grund === "fertig" ? "fertig" : "wartet_auf_dich",
    stabBei: repo.faeden.STAB_PERSON,
  });
  return { aktion: "ende", grund };
}

/**
 * Setzt den Faden nach dem Ende eines Laufs fort. Reihenfolge:
 *
 * 1. Lage in einem Lesestand laden. Kein Faden, kein Auftrag → nichts zu tun.
 * 2. Die festen Zeilen lesen, die **beim Abschluss der Antwort** erkannt und mit ihr gespeichert
 *    wurden (`messages.zeilen`). Hier wird nie neu erkannt: Hätte sich zwischen dem Ende der
 *    Antwort und diesem Handler ein Name geändert, entschiede sonst ein anderer Stand.
 * 3. Jede Zeile bekommt genau eine Entscheidung des Tors mit Beleg: `@Name:` und `Zurück an
 *    @Name:` als `auftrag.uebergeben` (Art `uebergabe` bzw. `rueckgabe`, auch verbotene Wege –
 *    die lehnt V-40 ab), `Fertig:` als `auftrag.melden`.
 * 4. `ermittleNaechstenSchritt` sagt, wer den Stab bekommt. Ein Folge-Lauf entsteht als **neuer**
 *    Lauf unter einem **neuen** Auftrag – nie als Fortsetzung des alten.
 *
 * Wirft nie wegen einer Entscheidung: Jeder Ausgang steht im Ergebnis. Geworfen wird nur, wenn die
 * Datenbank selbst nicht mehr antwortet; dann protokolliert der Worker und der Faden steht.
 */
export async function fadenWeiter(
  deps: FadenWeiterDeps,
  runId: RunId,
): Promise<FadenWeiterErgebnis> {
  const lage = await ladeFadenLage(deps.db, runId);
  if (lage === undefined) return { aktion: "nichts", grund: "kein_auftrag_im_faden" };

  // Vorab, **vor** dem Tor: Was ohne Zeile schon feststeht, steht auch mit Zeile fest – Not-Aus,
  // abgebrochene Wurzel, ein noch laufender Lauf im Baum, ein nicht normal beendeter Lauf. Diese
  // vier prüft `ermittleNaechstenSchritt` vor allem anderen; hier zählt, dass sie **vor** der
  // Entscheidung des Tors greifen: Läuft `fadenWeiter` nach einem Absturz ein zweites Mal, steht
  // der Folge-Lauf schon, und eine zweite Entscheidung zu derselben Zeile darf es nie geben.
  const vorab = naechsterSchritt(lage, "keine");
  if (vorab.aktion === "warten" || vorab.aktion === "ende") {
    return fuehreSchrittAus(deps, lage, vorab);
  }

  let zeile: StabZeile = "keine";
  for (const wunsch of lage.lauf.antwort?.zeilen?.wuensche ?? []) {
    const ausgang = await zeileEntscheiden(deps, lage, wunsch);
    if (ausgang.ergebnis !== undefined) return ausgang.ergebnis;
    if (ausgang.zeile !== "keine") zeile = ausgang.zeile;
  }
  return fuehreSchrittAus(deps, lage, naechsterSchritt(lage, zeile));
}

/** Was eine einzelne Zeile bewirkt hat. */
interface ZeilenAusgang {
  readonly zeile: StabZeile;
  /** Gesetzt, wenn die Zeile den Faden schon selbst weitergeführt hat. */
  readonly ergebnis?: FadenWeiterErgebnis;
}

/**
 * Wie eine gespeicherte Zeile in dieser Stufe wirkt. Bitte eines Mitglieds auf erlaubtem Weg und
 * `Frage an dich:` kommen mit der nächsten Stufe: Sie gehen nicht durchs Tor, legen keinen Auftrag
 * an und gelten als „keine Zeile“ (die Anzeige sagt das mit einem festen Hinweis). Eine Zeile
 * `@Team …:` im Faden hat kein Ziel (nur Pai erreicht Teams, und nur aus seinem Chat); ohne Ziel
 * gibt es keinen Auftrag, also auch nichts zu entscheiden.
 */
export function zeileInDieserStufe(
  wunsch: GespeicherterWunsch,
): "melden" | "uebergeben" | "spaeter" | "ohne_ziel" {
  if (wunsch.art === "fertig") return "melden";
  if (wunsch.art === "frage") return "spaeter";
  if (wunsch.art === "bitte" && wunsch.weg?.inTabelle === true) return "spaeter";
  if (wunsch.weg === null || wunsch.ziel === null || wunsch.weg.zielRolle === "team_fremd") {
    return "ohne_ziel";
  }
  return "uebergeben";
}

async function zeileEntscheiden(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  wunsch: GespeicherterWunsch,
): Promise<ZeilenAusgang> {
  switch (zeileInDieserStufe(wunsch)) {
    case "melden":
      return melden(deps, lage, wunsch);
    case "uebergeben":
      return uebergeben(deps, lage, wunsch);
    default:
      return { zeile: "keine" };
  }
}

/**
 * Kennung der Entscheidung zu einer Zeile. Sie ist **abgeleitet**, nicht gewürfelt: aus der
 * Nachricht, in der die Zeile steht, und ihrer Zeilennummer. Beides ist nach dem Abschluss
 * unveränderlich (Trigger `messages_unveraenderlich`). Läuft `fadenWeiter` nach einem Absturz noch
 * einmal über dieselbe Antwort, trägt die Aktion dieselbe Kennung und läuft in die eindeutigen
 * Indizes (`belege_aktion_einmal`, `auftraege_einmal_je_entscheidung`) – es entsteht nie eine
 * zweite. Die Anzeige findet über dieselbe Ableitung den Beleg zu jeder Zeile.
 */
export function zeilenAktionId(antwortId: string, zeile: number): Promise<ActionId> {
  return abgeleiteteId("action", antwortId, String(zeile));
}

/** Ausgang einer Entscheidung, ob frisch getroffen oder aus dem Beleg eines früheren Gangs. */
type Entschieden<T> =
  | { readonly outcome: "allow"; readonly value: T }
  | { readonly outcome: "deny"; readonly limits: readonly { name: string; result: string }[] }
  | { readonly outcome: "fehler" };

/**
 * Entscheidet eine Aktion genau einmal. Ist sie zu dieser Kennung schon beurkundet (ein früherer
 * Gang starb zwischen Beleg und Wirkung), gilt die alte Entscheidung: bei `allow` wird nur die
 * Wirkung nachgeholt, sonst bleibt es bei der Ablehnung. Erst wenn nichts beurkundet ist, geht die
 * Aktion durchs Tor.
 *
 * Das Tor beurkundet die Entscheidung in einer **eigenen** Transaktion, bevor es die Aktion
 * ausführt (`packages/gate/src/gate.ts`). Ein zweiter Gang durchs Tor liefe in den eindeutigen
 * Index `belege_aktion_einmal`, und der Faden käme nie wieder in Gang – deshalb diese Vorfrage.
 */
async function einmalEntscheiden<T, A extends "auftrag.uebergeben" | "auftrag.melden">(
  deps: FadenWeiterDeps,
  aktion: ActionRequest<A>,
  fakten: Record<string, unknown>,
  wirkung: () => Promise<T>,
): Promise<Entschieden<T>> {
  const beleg = await repo.belege.entscheidungZu(deps.db, aktion.actionId);
  if (beleg !== undefined) {
    if (beleg.body.type !== "decision") return { outcome: "fehler" };
    if (beleg.body.decision.outcome !== "allow") {
      return { outcome: "deny", limits: beleg.body.decision.limits };
    }
    return { outcome: "allow", value: await wirkung() };
  }
  try {
    const { value } = await deps.gate.run(aktion, fakten as never, async () => ({
      value: await wirkung(),
      result: { status: "ok" as const },
    }));
    return { outcome: "allow", value };
  } catch (fehler) {
    if (isGateDenied(fehler)) return { outcome: "deny", limits: fehler.decision.limits };
    // Ungültige Fakten oder eine Datenbank, die die Wirkung nicht zuließ: Der Lauf ist trotzdem zu
    // Ende und die Antwort steht im Faden; es gilt „keine Zeile“.
    if (fehler instanceof PaiBotError) return { outcome: "fehler" };
    throw fehler;
  }
}

/** Hat das Tor wegen G-43 abgelehnt (die Leitung hat diesem Mitglied genug Aufträge gegeben)? */
function g43Verletzt(limits: readonly { name: string; result: string }[]): boolean {
  return limits.some((l) => l.name === "auftraege_je_mitglied" && l.result === "verletzt");
}

/**
 * `Fertig:` geht als Meldung durchs Tor (`auftrag.melden`, R-018). Nur ein `allow` macht die Zeile
 * zu „fertig“; die Wirkung selbst (Baum schließen) folgt danach aus `ermittleNaechstenSchritt`.
 * Ein Mitglied darf nicht `Fertig:` melden (`meldungPasstZurRolle`): Das Tor lehnt ab, und der
 * Stab geht wie ohne Zeile an den Geber zurück.
 */
async function melden(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  wunsch: GespeicherterWunsch,
): Promise<ZeilenAusgang> {
  const antwortId = lage.lauf.antwort?.id;
  if (antwortId === undefined) return { zeile: "keine" };
  const auftrag = lage.lauf.auftrag;
  const auftragOffen = !repo.auftraege.istEnde(auftrag.status);
  const aktion: ActionRequest<"auftrag.melden"> = {
    actionId: await zeilenAktionId(antwortId, wunsch.zeile),
    type: "auftrag.melden",
    actor: botActor(lage.lauf.botId),
    target: {
      conversationId: lage.lauf.conversationId,
      runId: lage.lauf.runId,
      botId: lage.lauf.botId,
      auftragId: auftrag.id,
    },
  };
  const ergebnis = await einmalEntscheiden(
    deps,
    aktion,
    {
      meldung: "fertig",
      botRolle: lage.rolle,
      meldungPasstZurRolle: meldungPasstZurRolle("fertig", lage.rolle),
      botHatAuftrag: auftrag.botId === lage.lauf.botId && auftragOffen,
      conversationKind: "faden",
      auftragArt: auftrag.art,
      auftragOffen,
      untrustedInput: lage.lauf.untrustedInput || lage.fadenBelastet,
      killSwitch: lage.grenzen.killSwitch,
      // Rückfragen zählen erst mit der nächsten Stufe; an einer Meldung `fertig` entfällt G-44.
      rueckfragenImFaden: 0,
      maxRueckfragen: lage.grenzen.rueckfragenJeFaden,
    },
    async () => undefined,
  );
  return { zeile: ergebnis.outcome === "allow" ? "fertig" : "keine" };
}

/**
 * Übergabe oder Rückgabe einer Zeile mit Ziel. Erlaubt das Tor, entsteht der Folge-Auftrag der
 * passenden Art samt Lauf. Lehnt es wegen G-43 ab (die Leitung gab diesem Mitglied in dieser
 * Wurzel schon so viele Aufträge, wie erlaubt sind), geht der Stab an dich: „Abnahme wartet auf
 * dich“. Jede andere Ablehnung zählt als „keine Zeile“.
 */
async function uebergeben(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  wunsch: GespeicherterWunsch,
): Promise<ZeilenAusgang> {
  const weg = wunsch.weg;
  const ziel = wunsch.ziel;
  const antwortId = lage.lauf.antwort?.id;
  if (weg === null || ziel === null || antwortId === undefined) return { zeile: "keine" };
  if (weg.zielRolle === "team_fremd") return { zeile: "keine" };
  const torWeg: TorWeg = { ...weg, zielRolle: weg.zielRolle };
  // Der Zettel wurde beim Abschluss bereinigt gespeichert; noch einmal bereinigen ändert nichts
  // und hält fest, dass Abdruck, gespeicherter Zettel und gemeldete Länge aus demselben Text
  // entstehen: Ein Beleg, der einen anderen Zettel belegt als den gespeicherten, wäre keiner.
  const zettel = zettelBereinigen(wunsch.zettel);
  const art = weg.art === "rueckgabe" ? "rueckgabe" : "uebergabe";
  const botId = ziel.botId as BotId;
  const actionId = await zeilenAktionId(antwortId, wunsch.zeile);
  // Steht der Auftrag zu dieser Entscheidung schon, lief `fadenWeiter` über dieselbe Antwort ein
  // zweites Mal. Dann wird nicht erneut entschieden; der Stab liegt längst beim Empfänger.
  const schon = await repo.auftraege.zuEntscheidung(deps.db, { actionId, art, botId });
  if (schon !== undefined) {
    return { zeile: "weitergegeben", ergebnis: { aktion: "nichts", grund: "schon_angelegt" } };
  }
  const aktion: ActionRequest<"auftrag.uebergeben"> = {
    actionId,
    type: "auftrag.uebergeben",
    actor: botActor(lage.lauf.botId),
    target: {
      conversationId: lage.lauf.conversationId,
      runId: lage.lauf.runId,
      botId: lage.lauf.botId,
      toBotId: botId,
      auftragId: lage.lauf.auftrag.id,
      zettelDigest: await zettelAbdruck(zettel),
      teamId: lage.teamId,
    },
  };
  const ergebnis = await einmalEntscheiden(
    deps,
    aktion,
    // Ob der Empfänger angehalten ist, gilt wie jetzt, nicht wie beim Abschluss der Antwort.
    uebergabeFakten(
      lage,
      botId,
      lage.mitglieder.find((m) => m.id === botId)?.pausiert ?? true,
      torWeg,
      {
        chars: Array.from(zettel).length,
        now: deps.now(),
      },
    ),
    // Der Auftrag des Gebers bleibt offen, damit die Rückkehr später an ihn anknüpfen kann.
    () =>
      folgeLauf(deps, lage, {
        art,
        parentAuftragId: lage.lauf.auftrag.id,
        botId,
        geber: botActor(lage.lauf.botId),
        zettel,
        ...(wunsch.fertigWenn === null ? {} : { fertigWenn: wunsch.fertigWenn }),
        actionId,
      }),
  );
  if (ergebnis.outcome === "allow") return { zeile: "weitergegeben", ergebnis: ergebnis.value };
  if (ergebnis.outcome === "deny" && g43Verletzt(ergebnis.limits) && lage.rolle === "leitung") {
    return {
      zeile: "keine",
      ergebnis: await stabAnBesitzer(deps, lage, "abnahme_wartet", "wartet_auf_abnahme"),
    };
  }
  return { zeile: "keine" };
}

/** Fragt die Raum-Regel, wer den Stab bekommt – mit der Zeile, die die Antwort hergab. */
function naechsterSchritt(lage: FadenLage, zeile: StabZeile): NaechsterSchritt {
  return ermittleNaechstenSchritt({
    notAus: lage.grenzen.killSwitch,
    wurzelAbgebrochen: repo.auftraege.istEnde(lage.lauf.wurzel.status),
    laeuft: lage.laeuft,
    beendet: {
      botId: lage.lauf.botId,
      rolle: lage.rolle,
      geberBotId: geberBotIdVon(lage),
      auftragArt: lage.lauf.auftrag.art,
      ergebnis: ergebnisVon(lage.lauf.status),
      zeile,
    },
    // Der Fächer (mehrere Mitglieder auf einmal) kommt mit der nächsten Aufgabe.
    wartendeFaecher: [],
    mitglieder: lage.mitglieder,
    abnahme: lage.abnahme,
  });
}

/** Der Bot, der den beendeten Auftrag gegeben hat; `null`, wenn die Person ihn gegeben hat. */
function geberBotIdVon(lage: FadenLage): string | null {
  const geber = lage.lauf.auftrag.geber;
  if (geber?.startsWith("bot:") === true) return geber.slice("bot:".length);
  if (lage.lauf.auftrag.art !== "rueckkehr") return null;
  // Eine Rückkehr trägt keinen Geber (der Server legt sie an); ihr Geber ist der des Eltern-Auftrags.
  const eltern = lage.baum.find((a) => a.id === lage.lauf.auftrag.parentAuftragId);
  return eltern?.geberBotId ?? null;
}

/** Setzt um, was `ermittleNaechstenSchritt` vorgeschlagen hat. */
async function fuehreSchrittAus(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  schritt: NaechsterSchritt,
): Promise<FadenWeiterErgebnis> {
  switch (schritt.aktion) {
    case "warten":
      return { aktion: "nichts", grund: schritt.grund };
    case "beim_empfaenger":
      return { aktion: "nichts", grund: "stab_beim_empfaenger" };
    case "ueberspringen":
      // Der Nächste im Fächer fehlt oder ist angehalten. Fächer gibt es hier noch nicht; der Fall
      // kann also nur über einen gelöschten Bot kommen – dann geht der Stab an dich.
      return stabAnBesitzer(deps, lage, schritt.grund);
    case "stab_an_besitzer":
      return stabAnBesitzer(deps, lage, schritt.grund);
    case "ende":
      return baumBeenden(deps, lage, schritt.grund);
    case "stab_an_bot": {
      // Rückkehr zum Geber: Sie trägt die Entscheidung des Kind-Auftrags, der gerade endete
      // (Trigger `auftraege_regeln`), und hängt an **dessen** Eltern. Der eindeutige Index über
      // Entscheidung, Art und Empfänger macht daraus den Wiederanlauf-Schutz: Nach einem Absturz
      // legt der zweite Versuch dieselbe Rückkehr an und läuft in den Index – es entsteht genau
      // ein Folge-Lauf.
      const eltern = lage.lauf.auftrag.parentAuftragId;
      if (eltern === null) return stabAnBesitzer(deps, lage, "geber_unbekannt");
      await auftragSchliessen(deps, lage, "fertig", "zurueck_an_geber");
      return folgeLauf(deps, lage, {
        art: "rueckkehr",
        parentAuftragId: eltern,
        botId: schritt.botId as BotId,
        actionId: lage.lauf.auftrag.actionId,
      });
    }
  }
}
