/**
 * PaiBot – die Lage eines Fadens nach dem Ende eines Laufs: alles, was die Entscheidung „wer ist
 * als Nächstes dran“ braucht, in einem Lesestand aus der Datenbank. Entschieden wird hier nichts;
 * das tun die Raum-Regeln (`raum/regeln.ts`) und das Tor.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import {
  type Auftrag,
  type AuftragId,
  type Database,
  type GespeicherteZeilen,
  repo,
  type TEAM_ZUSAMMENARBEIT,
} from "@paibot/db";
import type { RunTrigger } from "@paibot/shared/aktionen";
import type { BotId, ConversationId, MessageId, RunId, TeamId } from "@paibot/shared/ids";
import type { AbnahmeArt, AuftragsEintrag, GeberRolle, RaumBot } from "../raum";
import { laufAusloeser } from "../run/nahtstellen";

/** Grenzen des Baums und der Zusammenarbeit, wie die Einstellungen sie setzen. */
export interface FadenGrenzen {
  maxTiefe: number;
  maxAnzahl: number;
  maxTokens: number;
  maxMinuten: number;
  maxBreite: number;
  auftraegeJeMitglied: number;
  bittenJeAuftrag: number;
  rueckfragenJeFaden: number;
  stabschefErlaubt: boolean;
  killSwitch: boolean;
}

/** Der Lauf, der gerade zu Ende ging, mit seinem Auftrag und seiner Antwort. */
export interface BeendeterLauf {
  runId: RunId;
  botId: BotId;
  conversationId: ConversationId;
  /**
   * Auslösende Nachricht: im Faden für **alle** Läufe eines Baums dieselbe – deine Nachricht.
   * Der Folge-Lauf erbt sie, damit die ganze Kette an derselben Nachricht hängt.
   */
  triggerMessageId: MessageId;
  status: string;
  finishReason: string;
  untrustedInput: boolean;
  /**
   * Auslöser des Laufs als Fakt des Tors. Er entsteht wie bei jedem anderen Lauf in
   * `run/nahtstellen.ts`, nie als fester Wert hier: Wenn später ein Lauf anders ausgelöst wird,
   * ändert sich das an genau einer Stelle (`werkzeug-schleife.test.ts` hält das fest).
   */
  ausloeser: RunTrigger;
  auftrag: Auftrag;
  wurzel: Auftrag;
  /** End-Antwort des Laufs; fehlt, wenn der Lauf keine hinterlassen hat. */
  antwort?: {
    id: string;
    content: string;
    status: string;
    untrusted: boolean;
    /**
     * Die festen Zeilen, die beim Abschluss der Antwort erkannt und mit ihr gespeichert wurden
     * (`zeilenFuerAntwort`); `null` bei älteren Antworten. `fadenWeiter` erkennt nie neu.
     */
    zeilen: GespeicherteZeilen | null;
  };
}

/** Alles, was `fadenWeiter` über den Faden wissen muss. */
export interface FadenLage {
  lauf: BeendeterLauf;
  teamId: TeamId;
  leitungId: string | null;
  /** Rolle des Bots, dessen Lauf endete: Leitung des Teams oder Mitglied. */
  rolle: GeberRolle;
  mitglieder: RaumBot[];
  /** Abnahme-Art des Fadens, siehe `AbnahmeArt`. */
  abnahme: AbnahmeArt;
  /** Der Faden gilt als belastet (fremde Inhalte standen schon darin). */
  fadenBelastet: boolean;
  /** Schalter „Zusammenarbeit“ des Teams (Fakt der Aktion `auftrag.uebergeben`). */
  zusammenarbeit: (typeof TEAM_ZUSAMMENARBEIT)[number];
  /** Alle Aufträge des Baums, für die Zähler G-41 bis G-44. */
  baum: AuftragsEintrag[];
  /** Im Baum läuft noch ein Lauf (dann ist nichts zu tun). */
  laeuft: boolean;
  /** Token aller Läufe des Baums. */
  baumTokens: number;
  /** Zuschläge des Besitzers an diesem Baum, in Token. */
  zuschlagTokens: number;
  /** Tiefe des Auftrags, unter dem der beendete Lauf stand (Wurzel = 0). */
  tiefe: number;
  grenzen: FadenGrenzen;
}

function zuRaumBot(bot: { id: BotId; name: string; paused: boolean }): RaumBot {
  return { id: bot.id, name: bot.name, pausiert: bot.paused };
}

/** Ein Auftrag aus der Datenbank in der Form, die `zaehlen.ts` liest. */
export function zuEintrag(a: Auftrag): AuftragsEintrag {
  return {
    id: a.id,
    elternId: a.parentAuftragId,
    wurzelId: a.rootId,
    // `geber` ist ein Akteur (`bot:<id>` oder `besitzer`); die Zähler wollen die Bot-Kennung.
    geberBotId: a.geber?.startsWith("bot:") === true ? a.geber.slice("bot:".length) : null,
    empfaengerBotId: a.botId,
    art: a.art,
    status: a.status,
  };
}

/** Tiefe eines Auftrags im Baum (Wurzel = 0); bricht bei einer fehlenden Kette ab. */
function tiefeVon(baum: readonly Auftrag[], id: AuftragId): number {
  const nach = new Map(baum.map((a) => [a.id, a]));
  let tiefe = 0;
  let aktuell = nach.get(id);
  while (aktuell?.parentAuftragId != null && tiefe <= baum.length) {
    aktuell = nach.get(aktuell.parentAuftragId);
    tiefe += 1;
  }
  return tiefe;
}

/**
 * Lädt die Lage eines beendeten Laufs. `undefined` heißt: Dieser Lauf geht niemanden etwas an –
 * er stand unter keinem Auftrag (Direkt-Chat), seine Unterhaltung ist kein Faden, oder ein Teil
 * der Kette fehlt (Auftrag, Wurzel, Faden, Team, Einstellungen). In keinem dieser Fälle entsteht
 * ein Folge-Lauf, und keiner davon ist ein Fehler: Der Lauf ist zu Ende, mehr war nicht zu tun.
 */
export async function ladeFadenLage(db: Database, runId: RunId): Promise<FadenLage | undefined> {
  const stand = await repo.runs.auftragStand(db, runId);
  if (stand?.auftragId == null || stand.auftragRootId == null) return undefined;
  const lauf = await repo.runs.get(db, runId);
  if (lauf === undefined) return undefined;
  const faden = await repo.faeden.get(db, lauf.conversationId);
  if (faden === undefined) return undefined;
  const team = await repo.teams.get(db, faden.teamId);
  if (team === undefined) return undefined;
  const einstellungen = await repo.settings.auftragsEinstellungen(db);
  const settings = await repo.settings.get(db);
  if (einstellungen === undefined || settings === undefined) return undefined;
  const zuschlag = await repo.auftraege.zuschlaege(db, stand.auftragRootId);
  const baumAuftraege = await repo.auftraege.baum(db, stand.auftragRootId);
  const auftrag = baumAuftraege.find((a) => a.id === stand.auftragId);
  const wurzel = baumAuftraege.find((a) => a.id === stand.auftragRootId);
  if (auftrag === undefined || wurzel === undefined) return undefined;
  const bots = await repo.bots.listJeTeam(db, faden.teamId);
  const antwort = await repo.messages.antwortZuLauf(db, runId);
  const aktiv = await repo.runs.getActive(db, lauf.conversationId);
  return {
    lauf: {
      runId,
      botId: lauf.botId,
      conversationId: lauf.conversationId,
      triggerMessageId: lauf.triggerMessageId,
      status: stand.status,
      finishReason: stand.finishReason ?? "",
      untrustedInput: stand.untrustedInput,
      ausloeser: laufAusloeser(lauf),
      auftrag,
      wurzel,
      ...(antwort === undefined ? {} : { antwort }),
    },
    teamId: faden.teamId,
    leitungId: team.leadBotId ?? null,
    rolle: team.leadBotId === lauf.botId ? "leitung" : "mitglied",
    mitglieder: bots.map(zuRaumBot),
    abnahme: faden.acceptance,
    fadenBelastet: faden.belastet,
    zusammenarbeit: team.collaboration,
    baum: baumAuftraege.map(zuEintrag),
    // Der eigene, gerade beendete Lauf zählt nicht mehr: Er ist aus `getActive` schon heraus,
    // sobald die Lauf-Steuerung ihn geschlossen hat. Was hier noch steht, ist ein anderer Lauf.
    laeuft: aktiv !== undefined && aktiv.id !== runId,
    baumTokens: await repo.auftraege.baumTokens(db, stand.auftragRootId),
    zuschlagTokens: zuschlag.tokens,
    tiefe: tiefeVon(baumAuftraege, auftrag.id),
    grenzen: {
      maxTiefe: einstellungen.maxTiefe,
      maxAnzahl: einstellungen.maxAnzahl,
      maxTokens: einstellungen.maxTokens,
      maxMinuten: einstellungen.maxMinuten,
      maxBreite: einstellungen.maxBreite,
      auftraegeJeMitglied: einstellungen.auftraegeJeMitglied,
      bittenJeAuftrag: einstellungen.bittenJeAuftrag,
      rueckfragenJeFaden: einstellungen.rueckfragenJeFaden,
      stabschefErlaubt: einstellungen.stabschefErlaubt,
      killSwitch: settings.killSwitch,
    },
  };
}
