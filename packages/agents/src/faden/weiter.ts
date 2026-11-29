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

import { type AuftragId, type Database, repo } from "@paibot/db";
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
import { zettelAbdruck, zettelBereinigen } from "@paibot/shared/zettel";
import {
  erkenneZeilen,
  ermittleNaechstenSchritt,
  messeAuftragsGrenzen,
  type NaechsterSchritt,
  type StabZeile,
  type WegFakt,
  type Wunsch,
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

/** Die erste Zeile der Antwort, die für den Stab zählt; mehrere Zeilen kommen später dazu. */
function ersterWunsch(lage: FadenLage): Wunsch | undefined {
  const antwort = lage.lauf.antwort;
  if (antwort === undefined) return undefined;
  const ergebnis = erkenneZeilen({
    text: antwort.content,
    geber: { botId: lage.lauf.botId, rolle: lage.rolle },
    mitglieder: lage.mitglieder,
    leitungId: lage.leitungId,
    abschluss: { laufStatus: lage.lauf.status, grund: lage.lauf.finishReason },
    auftragArt: lage.lauf.auftrag.art,
    conversationKind: "faden",
    botIdsMitAuftrag: lage.baum
      .filter((a) => a.wurzelId === lage.lauf.wurzel.id)
      .map((a) => a.empfaengerBotId),
  });
  return ergebnis.wuensche[0];
}

/**
 * Ein Weg, dessen Ziel-Rolle das Tor kennt. `team_fremd` steht nur an einer Zeile `@Team …:`, und
 * die schreibt im Faden niemand: `waehleWeg` nennt sie dort `verboten_team_von_nicht_pai` und lässt
 * das Ziel leer. Die Fassung 5 führt die Rolle deshalb gar nicht (`ZIEL_ROLLEN`).
 */
type TorWeg = Omit<WegFakt, "zielRolle"> & { readonly zielRolle: Exclude<ZielRolle, "team_fremd"> };

/**
 * Fakten der Aktion `auftrag.uebergeben`: alle aus der Datenbank, keiner aus dem Text. Die Länge
 * des Zettels kommt vom **bereinigten** Text, also von genau dem, der gespeichert wird und aus dem
 * der Abdruck entsteht – nicht von der rohen Zeile.
 */
function uebergabeFakten(
  lage: FadenLage,
  wunsch: Wunsch,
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
    wunsch.ziel?.botId ?? "",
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
    toBotPaused: wunsch.ziel?.pausiert ?? true,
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
    art: "uebergabe" | "rueckkehr";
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
    art: "uebergabe" | "rueckkehr";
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
): Promise<FadenWeiterErgebnis> {
  if (lage.lauf.auftrag.id !== lage.lauf.wurzel.id) {
    await auftragSchliessen(deps, lage, "fertig", grund);
  }
  await wurzelSetzen(deps, lage, "wartet_auf_dich", grund);
  await repo.faeden.standSetzen(deps.db, lage.lauf.conversationId, {
    stand: "wartet_auf_dich",
    stabBei: repo.faeden.STAB_PERSON,
  });
  return { aktion: "stab_an_besitzer", grund };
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
  if (fertig) await wurzelSetzen(deps, lage, "fertig", grund);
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
 * 2. Feste Zeilen der Antwort lesen (`erkenneZeilen`). Eine Übergabe geht durchs Tor
 *    (`auftrag.uebergeben`); lehnt es ab, zählt die Antwort als „keine Zeile“.
 * 3. `ermittleNaechstenSchritt` sagt, wer den Stab bekommt. Ein Folge-Lauf entsteht als **neuer**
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

  const wunsch = ersterWunsch(lage);
  let zeile: StabZeile = "keine";
  if (wunsch?.art === "fertig") zeile = "fertig";
  else if (wunsch?.art === "frage") zeile = "frage";
  else if (wunsch?.weg != null && wunsch.ziel != null) {
    // Die Übergabe ist der einzige Schritt, den ein Bot auslöst. Sie geht durchs Tor; was das Tor
    // nicht erlaubt, gilt danach als „keine Zeile“ – der Stab geht dann zurück, statt zu stocken.
    const ergebnis = await uebergeben(deps, lage, wunsch);
    if (ergebnis !== undefined) return ergebnis;
  }

  return fuehreSchrittAus(deps, lage, naechsterSchritt(lage, zeile));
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

/**
 * Führt eine Übergabe aus, wenn das Tor sie erlaubt. `undefined` heißt: Es wurde nichts übergeben;
 * der Aufrufer entscheidet dann über `ermittleNaechstenSchritt` weiter.
 */
async function uebergeben(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  wunsch: Wunsch,
): Promise<FadenWeiterErgebnis | undefined> {
  const weg = wunsch.weg;
  const ziel = wunsch.ziel;
  if (weg == null || ziel == null) return undefined;
  // In dieser Fassung geht nur die Übergabe der Leitung an ein Mitglied. Bitte, Rückgabe und die
  // Zeile an ein fremdes Team kommen mit der nächsten Aufgabe; bis dahin gelten sie als keine
  // Zeile, und der Stab geht zurück, statt dass ein Auftrag der falschen Art entsteht.
  if (weg.art !== "uebergabe" || weg.zielRolle === "team_fremd") return undefined;
  const torWeg: TorWeg = { ...weg, zielRolle: weg.zielRolle };
  // Abdruck, gespeicherter Zettel und gemeldete Länge entstehen aus demselben bereinigten Text:
  // Ein Beleg, der einen anderen Zettel belegt als den gespeicherten, wäre keiner.
  const zettel = zettelBereinigen(wunsch.zettel);
  // Die Kennung der Entscheidung ist **abgeleitet**, nicht gewürfelt: aus der Nachricht, in der die
  // Zeile steht, und ihrer Zeilennummer. Beides ist nach dem Abschluss unveränderlich (Trigger
  // `messages_unveraenderlich`). Läuft `fadenWeiter` nach einem Absturz noch einmal über dieselbe
  // Antwort, trägt die Übergabe dieselbe Kennung und läuft in die eindeutigen Indizes
  // (`belege_aktion_einmal`, `auftraege_einmal_je_entscheidung`) – es entsteht nie eine zweite.
  const actionId = await abgeleiteteId("action", lage.lauf.antwort?.id ?? "", String(wunsch.zeile));
  // Steht der Auftrag zu dieser Entscheidung schon, lief `fadenWeiter` über dieselbe Antwort ein
  // zweites Mal. Dann wird nicht erneut entschieden; der Stab liegt längst beim Empfänger.
  const schon = await repo.auftraege.zuEntscheidung(deps.db, {
    actionId,
    art: "uebergabe",
    botId: ziel.botId as BotId,
  });
  if (schon !== undefined) return { aktion: "nichts", grund: "schon_angelegt" };
  const fertig = await nachEntscheidung(deps, lage, actionId, {
    botId: ziel.botId as BotId,
    zettel,
    ...(wunsch.fertigWenn === null ? {} : { fertigWenn: wunsch.fertigWenn }),
  });
  if (fertig !== undefined) return fertig.ergebnis;
  const aktion: ActionRequest<"auftrag.uebergeben"> = {
    actionId,
    type: "auftrag.uebergeben",
    actor: botActor(lage.lauf.botId),
    target: {
      conversationId: lage.lauf.conversationId,
      runId: lage.lauf.runId,
      botId: lage.lauf.botId,
      toBotId: ziel.botId as BotId,
      auftragId: lage.lauf.auftrag.id,
      zettelDigest: await zettelAbdruck(zettel),
      teamId: lage.teamId,
    },
  };
  try {
    const { value } = await deps.gate.run(
      aktion,
      uebergabeFakten(lage, wunsch, torWeg, {
        chars: Array.from(zettel).length,
        now: deps.now(),
      }),
      async (permit) =>
        // Der Auftrag des Gebers bleibt offen, damit die Rückkehr später an ihn anknüpfen kann.
        ({
          value: await folgeLauf(deps, lage, {
            art: "uebergabe",
            parentAuftragId: lage.lauf.auftrag.id,
            botId: ziel.botId as BotId,
            geber: botActor(lage.lauf.botId),
            zettel,
            ...(wunsch.fertigWenn === null ? {} : { fertigWenn: wunsch.fertigWenn }),
            actionId: permit.actionId,
          }),
          result: { status: "ok" as const },
        }),
    );
    return value;
  } catch (fehler) {
    // Das Tor hat abgelehnt (Grenze, Weg, fremde Inhalte) oder die Datenbank hat die Übergabe
    // nicht zugelassen. Der Lauf ist trotzdem zu Ende und die Antwort steht im Faden. Es gilt
    // danach „keine Zeile“, und der Stab geht zurück, statt dass der Faden stockt.
    if (fehler instanceof PaiBotError || isGateDenied(fehler)) return undefined;
    throw fehler;
  }
}

/**
 * Zweiter Teil des Wiederanlauf-Schutzes, für das Loch zwischen Beleg und Auftrag.
 *
 * Das Tor beurkundet die Entscheidung in einer **eigenen** Transaktion, bevor es die Aktion
 * ausführt (`packages/gate/src/gate.ts`). Stirbt der Worker danach – oder scheitert die Aktion
 * selbst –, steht der Entscheidungs-Beleg, der Folge-Auftrag aber nicht. `zuEntscheidung` findet
 * dann nichts, und ein zweiter Gang durchs Tor liefe in den eindeutigen Index
 * `belege_aktion_einmal`: Der Faden käme nie wieder in Gang.
 *
 * Deshalb wird vorher gefragt, ob die Entscheidung zu dieser Kennung schon beurkundet ist:
 *
 * - **nicht beurkundet** (`undefined`): Es ist noch nichts entschieden; der Aufrufer geht wie
 *   immer durchs Tor.
 * - **beurkundet und erlaubt**: Die Entscheidung gilt weiter, ein zweites Mal wird nicht
 *   entschieden. Der Folge-Lauf entsteht aus ihr – und zwar wieder nur in der bedingten
 *   Anweisung: Not-Aus, Epoche, Wurzel und Empfänger prüft `folgeAnlegenBedingt` samt Trigger
 *   erneut. Lagen sie inzwischen anders, entsteht nichts.
 * - **beurkundet und abgelehnt**: Der erste Gang hat die Übergabe abgelehnt. Dann gilt wie damals
 *   „keine Zeile“, und der Stab geht zurück.
 */
async function nachEntscheidung(
  deps: FadenWeiterDeps,
  lage: FadenLage,
  actionId: ActionId,
  eingabe: { botId: BotId; zettel: string; fertigWenn?: string },
): Promise<{ ergebnis: FadenWeiterErgebnis | undefined } | undefined> {
  const beleg = await repo.belege.entscheidungZu(deps.db, actionId);
  if (beleg === undefined) return undefined;
  if (beleg.body.type !== "decision" || beleg.body.decision.outcome !== "allow") {
    return { ergebnis: undefined };
  }
  return {
    ergebnis: await folgeLauf(deps, lage, {
      art: "uebergabe",
      parentAuftragId: lage.lauf.auftrag.id,
      botId: eingabe.botId,
      geber: botActor(lage.lauf.botId),
      zettel: eingabe.zettel,
      ...(eingabe.fertigWenn === undefined ? {} : { fertigWenn: eingabe.fertigWenn }),
      actionId,
    }),
  };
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
