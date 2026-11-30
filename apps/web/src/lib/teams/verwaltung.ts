/**
 * PaiBot – Verwaltung von Bots und Teams: Bots auflisten, anlegen, pausieren, löschen, einem Team
 * zuordnen; Teams auflisten, anlegen, ändern, löschen. Jede Änderung geht als Besitzer-Aktion
 * durch das Tor; die Fakten der Entscheidung liest nur der Server aus der Datenbank, nie der
 * Browser. Route und Test nutzen dieselben Funktionen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type Database, repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type BotId, isId, type ModelId, newId, type TeamId } from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { namensFehler, neuerNameUnzulaessig } from "@paibot/shared/namen";
import { TEAM_FIELDS } from "@paibot/shared/tor-fassung-4";
import type { RoutenAktion } from "../api/route";
import { nacheinander } from "./reihe";

type TeamFeld = (typeof TEAM_FIELDS)[number];

function botsId(params: Readonly<Record<string, string>>): BotId {
  const id = params.id;
  if (!isId("bot", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

function teamsId(params: Readonly<Record<string, string>>): TeamId {
  const id = params.id;
  if (!isId("team", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/** `GET /api/bots`: alle Bots, älteste zuerst, mit dem Standard-Bot. */
export const botsListe: RoutenAktion<"botsListe"> = async (k) => {
  const einstellungen = await repo.settings.get(k.db);
  return {
    daten: {
      bots: await repo.bots.list(k.db),
      standardBotId: einstellungen?.defaultBotId ?? null,
    },
  };
};

/**
 * Der Name des neuen Bots darf nicht mit „Team “ beginnen (das prüft schon das Eingabe-Schema) und
 * nicht mit dem Namen eines bestehenden Bots zu verwechseln sein: gleiche Schreibweise, gleiche
 * Unicode-Form, unsichtbare Zeichen oder ähnlich aussehende Buchstaben aus anderen Schriften. Sonst
 * wüsste im Teamchat niemand, wer gemeint ist.
 *
 * Das ist die schnelle Ablehnung **vor** dem Tor: Ein verwechselbarer Name ist eine ungültige
 * Eingabe und braucht keinen Beleg. Die harte Grenze zieht die Datenbank unter ihrer Sperre
 * (`repo.bots.anlegenUnterGrenze`), damit auch gleichzeitige Anfragen sie nicht umgehen.
 */
async function nameFrei(db: Database, name: string): Promise<void> {
  const grund = neuerNameUnzulaessig(name, await repo.bots.list(db));
  if (grund !== undefined) throw namensFehler(grund);
}

/**
 * `POST /api/bots`: legt einen weiteren Bot an. Ohne Modell nimmt der neue Bot das Modell des
 * Standard-Bots; ohne Team steht er für sich. Die Grenze „Bots insgesamt“ zieht das Tor aus den
 * Fakten `botsAfter` und `maxBots`, die hier der Server zählt; dass die gezählte Zahl bis zum
 * Einfügen gilt, hält die Reihe dieses Prozesses (`nacheinander`) zusammen mit der Sperre der
 * Datenbank (`repo.bots.anlegenUnterGrenze`) – auch bei gleichzeitigen Anfragen.
 */
export const botAnlegen: RoutenAktion<"botAnlegen"> = async (k) =>
  nacheinander(async () => {
    const botId = newId("bot");
    const teamId = k.eingabe.teamId as TeamId | undefined;
    if (teamId !== undefined && (await repo.teams.get(k.db, teamId)) === undefined) {
      throw new PaiBotError("nicht_gefunden");
    }
    await nameFrei(k.db, k.eingabe.name);
    const modelId =
      (k.eingabe.modelId as ModelId | undefined) ??
      ((await repo.bots.getDefault(k.db))?.modelId as ModelId | undefined);
    const botsAfter = (await repo.bots.count(k.db)) + 1;
    const ergebnis = await k.tor(
      k.nachweis,
      { type: "bot.anlegen", target: { botId } },
      { botsAfter, maxBots: LIMITS.bots },
      async () => {
        const bot = await repo.bots.anlegenUnterGrenze(
          k.db,
          {
            id: botId,
            name: k.eingabe.name,
            role: k.eingabe.role,
            instructions: k.eingabe.instructions,
            avatarShape: k.eingabe.avatarShape,
            color: k.eingabe.color,
            ...(modelId === undefined ? {} : { modelId }),
            ...(teamId === undefined ? {} : { teamId }),
          },
          LIMITS.bots,
        );
        return { value: bot, result: { status: "ok" } };
      },
    );
    return { daten: { bot: ergebnis.value }, status: 201 };
  });

/**
 * `PUT /api/bots/:id/pause`: pausiert einen Bot oder hebt die Pause auf. Ein pausierter Bot
 * antwortet nicht mehr – das hält die Grenze „Bot bereit“ des Tors, nicht diese Route.
 */
export const botPausieren: RoutenAktion<"botPausieren"> = async (k) => {
  const botId = botsId(k.params);
  const bot = await repo.bots.get(k.db, botId);
  if (bot === undefined) throw new PaiBotError("nicht_gefunden");
  const paused = k.eingabe.paused;
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "bot.pausieren", target: { botId } },
    { paused, wasPaused: bot.paused },
    async () => {
      const neu = await repo.bots.setPaused(k.db, botId, paused);
      if (neu === undefined) throw new PaiBotError("nicht_gefunden");
      return { value: neu, result: { status: "ok" } };
    },
  );
  return { daten: { bot: ergebnis.value } };
};

/**
 * `DELETE /api/bots/:id`: löscht einen Bot samt seinen Unterhaltungen. Den Standard-Bot und einen
 * Bot mit laufender Antwort lehnt das Tor über seine Vorbedingungen ab (Fakten `isDefaultBot`,
 * `botRunActive`). Die Belege des Bots bleiben: sie hängen nicht an seiner Zeile.
 */
export const botLoeschen: RoutenAktion<"botLoeschen"> = async (k) => {
  const botId = botsId(k.params);
  if ((await repo.bots.get(k.db, botId)) === undefined) throw new PaiBotError("nicht_gefunden");
  const einstellungen = await repo.settings.get(k.db);
  await k.tor(
    k.nachweis,
    { type: "bot.loeschen", target: { botId } },
    {
      isDefaultBot: einstellungen?.defaultBotId === botId,
      botRunActive: await repo.runs.hatAktivenLauf(k.db, botId),
    },
    async () => {
      if (!(await repo.bots.remove(k.db, botId))) throw new PaiBotError("nicht_gefunden");
      return { value: undefined, result: { status: "ok" } };
    },
  );
  return { daten: { geloescht: botId } };
};

/** `PUT /api/bots/:id/team`: ordnet den Bot einem Team zu oder nimmt ihn heraus. */
export const botTeamSetzen: RoutenAktion<"botTeamSetzen"> = async (k) => {
  const botId = botsId(k.params);
  if ((await repo.bots.get(k.db, botId)) === undefined) throw new PaiBotError("nicht_gefunden");
  const teamId = k.eingabe.teamId as TeamId | undefined;
  // Beim Herausnehmen gibt es kein Team, das fehlen könnte: der Fakt ist wahr (Vertrag Fassung 4).
  const teamExists = teamId === undefined || (await repo.teams.get(k.db, teamId)) !== undefined;
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "bot.team_setzen", target: { botId, ...(teamId === undefined ? {} : { teamId }) } },
    { teamExists },
    async () => {
      const neu = await repo.bots.setTeam(k.db, botId, teamId ?? null);
      if (neu === undefined) throw new PaiBotError("nicht_gefunden");
      return { value: neu, result: { status: "ok" } };
    },
  );
  return { daten: { bot: ergebnis.value } };
};

/** `GET /api/teams`: alle Teams mit ihren Bots, älteste zuerst. */
export const teamsListe: RoutenAktion<"teamsListe"> = async (k) => {
  const liste = await repo.teams.list(k.db);
  const alleBots = await repo.bots.list(k.db);
  return {
    daten: {
      teams: liste.map((team) => ({
        ...team,
        botIds: alleBots.filter((b) => b.teamId === team.id).map((b) => b.id),
      })),
    },
  };
};

/** `POST /api/teams`: legt ein Team an. Leitung und Schalter kommen mit dem Ändern. */
export const teamAnlegen: RoutenAktion<"teamAnlegen"> = async (k) => {
  const teamId = newId("team");
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "team.anlegen", target: { teamId } },
    {},
    async () => {
      const team = await repo.teams.create(k.db, { id: teamId, name: k.eingabe.name });
      return { value: team, result: { status: "ok" } };
    },
  );
  return { daten: { team: ergebnis.value }, status: 201 };
};

/**
 * `PUT /api/teams/:id`: ändert Name, Leitung, Zusammenarbeit oder Abnahme-Standard. Welche Felder
 * kamen, meldet die Route als Fakt `fields`. Dass die neue Leitung zum Team gehört, prüft das Tor
 * über den Fakt `leadInTeam` – nicht diese Route. Weil der hier gelesene Fakt bis zum Schreiben
 * veralten kann (ein gleichzeitiges `bot.team_setzen` nimmt den Bot heraus), schreibt die Änderung
 * `repo.teams.aendernUnterLeitungspruefung`: Es prüft die Mitgliedschaft noch einmal in derselben
 * Transaktion unter der Sperre, die auch das Versetzen nimmt, und lehnt sonst ab.
 */
export const teamAendern: RoutenAktion<"teamAendern"> = async (k) => {
  const teamId = teamsId(k.params);
  const vorhanden = await repo.teams.get(k.db, teamId);
  const eingabe = k.eingabe;
  const fields: TeamFeld[] = TEAM_FIELDS.filter((feld) => eingabe[feld] !== undefined);
  if (fields.length === 0) throw new PaiBotError("eingabe_ungueltig");
  const lead = eingabe.lead as BotId | null | undefined;
  // Ohne neue Leitung und beim Wegnehmen gibt es keine Leitung, die fehlen könnte: der Fakt ist wahr.
  const leadInTeam =
    lead === undefined || lead === null ? true : await repo.teams.istMitglied(k.db, teamId, lead);
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "team.aendern", target: { teamId } },
    { fields, teamExists: vorhanden !== undefined, leadInTeam },
    async () => {
      const team = await repo.teams.aendernUnterLeitungspruefung(k.db, teamId, {
        ...(eingabe.name === undefined ? {} : { name: eingabe.name }),
        ...(lead === undefined ? {} : { leadBotId: lead }),
        ...(eingabe.collaboration === undefined ? {} : { collaboration: eingabe.collaboration }),
        ...(eingabe.acceptance === undefined ? {} : { acceptanceDefault: eingabe.acceptance }),
      });
      if (team === undefined) throw new PaiBotError("nicht_gefunden");
      return { value: team, result: { status: "ok" } };
    },
  );
  return { daten: { team: ergebnis.value } };
};

/**
 * Hinweis für den Beleg: Was das Löschen mitnimmt und dass es endgültig ist. Er steht im Beleg
 * „Entscheidung“ (`undo`, `packages/gate/src/gate.ts`), und damit steht die Zahl der Fäden im
 * Beweisprotokoll. Der Beleg „Ergebnis“ trägt den Hinweis nicht; er sagt nur, ob es geklappt hat.
 * Geschrieben wird die Entscheidung **vor** dem Löschen – genau darum muss die Zahl stimmen, und
 * genau dafür geht sie unten als `erwarteteFaeden` mit (fail-closed).
 *
 * Warum `undo.hint` und kein Fakt: Die Fakten der Aktion `team.loeschen` sind in der Tor-Fassung 5
 * eingefroren (`packages/shared/src/tor-fassung-4.ts#ACTIONS`); ein neuer Fakt wäre eine neue
 * Fassung des Tors. `undo` gehört zur Hülle des Belegs, nicht zur Entscheidung, und wird heute
 * schon so geschrieben (`apps/web/src/lib/team/entwurf/verwaltung.ts`).
 */
function loeschHinweis(faeden: number): string {
  if (faeden === 0) return "Nicht rückgängig: Das Team ist gelöscht, es hatte keine Fäden";
  if (faeden === 1) return "Nicht rückgängig: Das Team und sein Faden sind gelöscht";
  return `Nicht rückgängig: Das Team und seine ${faeden} Fäden sind gelöscht`;
}

/**
 * `DELETE /api/teams/:id`: löscht ein Team **samt seinen Fäden** (ADR „Fäden gehen mit dem Team“).
 * Seine Bots bleiben und stehen danach ohne Team da; die Belege bleiben unverändert stehen.
 *
 * Die Zahl der Fäden liest der Server hier, kurz bevor das Tor entscheidet – nie der Browser. Sie
 * geht zweimal weiter: in den Beleg „Entscheidung“ (`undo.hint`) und als `erwarteteFaeden` in die
 * Zugriffsschicht. Löscht die Anweisung dort eine andere Zahl, lehnt sie ab und nimmt alles
 * zurück; so steht im Beleg genau das, was auch geschehen ist (fail-closed).
 *
 * Die Belege selbst rührt das Löschen nicht an: `belege.conversation_id` ist eine Textspalte ohne
 * Fremdschlüssel, keine Kaskade reicht dorthin, und die Kette läuft über den gelöschten Faden
 * hinweg weiter.
 */
export const teamLoeschen: RoutenAktion<"teamLoeschen"> = async (k) => {
  const teamId = teamsId(k.params);
  const vorhanden = await repo.teams.get(k.db, teamId);
  const faeden = vorhanden === undefined ? 0 : await repo.teams.faedenAnzahl(k.db, teamId);
  await k.tor(
    k.nachweis,
    { type: "team.loeschen", target: { teamId } },
    { teamExists: vorhanden !== undefined },
    async () => {
      const weg = await repo.teams.remove(k.db, teamId, { erwarteteFaeden: faeden });
      if (!weg.geloescht) throw new PaiBotError("nicht_gefunden");
      return { value: undefined, result: { status: "ok" } };
    },
    { undo: { possible: false, hint: loeschHinweis(faeden) } },
  );
  return { daten: { geloescht: teamId, faeden } };
};
