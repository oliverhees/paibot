/**
 * PaiBot – gemeinsame Welt für die Tests der Faden-Wege: eingerichtete App, ein Team mit Leitung
 * und zwei Mitgliedern, ein Bot außerhalb des Teams und ein angelegter Faden. Die Routen laufen
 * dabei wirklich über Rahmen, Sitzung und Tor – nichts davon ist nachgebaut.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type Database, repo } from "@paibot/db";
import type { BotId, ConversationId, TeamId } from "@paibot/shared/ids";
import { expect } from "vitest";
import { nachrichtSenden } from "../chat/aktionen";
import { notAusUmschalten } from "../notaus/notaus";
import { type Einreihen, executorFuer } from "../warteschlange";
import { einrichtungAbschliessen } from "../zugang/einrichtung";
import {
  anfrage,
  type Keksdose,
  TEST_CODE,
  TEST_PASSWORT,
  type TestUmgebung,
  testUmgebung,
  vorabDose,
} from "../zugang/testing";
import { fadenAbnehmen, fadenZurueckgeben } from "./abnahme";
import { fadenAnlegen } from "./anlegen";
import { fadenKopf } from "./kopf";
import { fadenStoppen } from "./stoppen";

/** Warteschlange, die sich merkt, was eingereiht wurde – statt wirklich einen Worker zu rufen. */
export interface Einreih extends Einreihen {
  jobs: { runId: string; conversationId: string }[];
}

export function testEinreihen(): Einreih {
  const e: Einreih = {
    jobs: [],
    bereit: async () => undefined,
    lauf: async (job, tx) => {
      // Die Brücke läuft wirklich in der Transaktion, die auch die Nachricht schreibt.
      await executorFuer(tx).executeSql("select $1::text as lauf", [job.runId]);
      e.jobs.push(job);
    },
  };
  return e;
}

/** Was die Route „Nachricht im Faden“ zurückgibt, so wie der Browser es sieht. */
export interface FadenAntwort {
  messageId: string;
  runId?: string;
  antworter: BotId[];
  hinweis?: string;
  neueWurzel: boolean;
}

export interface Welt {
  u: TestUmgebung;
  db: Database;
  dose: Keksdose;
  einreihen: Einreih;
  teamId: TeamId;
  /** Leitung des Teams. */
  lea: BotId;
  /** Mitglieder ohne Leitung, in der Reihenfolge ihrer Anlage. */
  ben: BotId;
  cora: BotId;
  /** Bot außerhalb des Teams. */
  fremd: BotId;
  /** Der Faden, der beim Aufbau entstanden ist. */
  faden: ConversationId;
  /** Legt einen weiteren Faden im selben Team an. */
  neuerFaden: (titel: string) => Promise<ConversationId>;
  senden: (text: string, id?: ConversationId) => ReturnType<typeof anfrage>;
  stoppen: (id?: ConversationId) => ReturnType<typeof anfrage>;
  /** Besitzer-Aktion „Abnehmen“. */
  abnehmen: (id?: ConversationId) => ReturnType<typeof anfrage>;
  /** Besitzer-Aktion „Zurückgeben“ mit Grund. */
  zurueckgeben: (grund: string, id?: ConversationId) => ReturnType<typeof anfrage>;
  /** Liest den Kopf eines Fadens (`GET /api/unterhaltungen/:id/faden`). */
  kopf: (id?: ConversationId) => ReturnType<typeof anfrage>;
  /** Not-Aus ein- oder ausschalten; zum Aufheben gehört das Passwort. */
  notaus: (an: boolean) => ReturnType<typeof anfrage>;
}

const EINRICHTUNG = {
  setupCode: TEST_CODE,
  password: TEST_PASSWORT,
  passwordRepeat: TEST_PASSWORT,
  schleuseModeDefault: "off",
  botName: "Pai",
};

/** Die Daten einer erfolgreichen Antwort der Sende-Route, typisiert. */
export function daten(r: Awaited<ReturnType<typeof anfrage>>): FadenAntwort {
  expect(r.status).toBe(202);
  return r.body.daten as FadenAntwort;
}

export async function welt(): Promise<Welt> {
  const u = await testUmgebung();
  await u.neuerCode(TEST_CODE);
  const dose = vorabDose();
  const r = await anfrage(
    u,
    u.handler("einrichtungAbschliessen", async (k) => ({
      daten: await einrichtungAbschliessen(k),
    })),
    "POST",
    "/api/einrichtung",
    { dose, koerper: EINRICHTUNG },
  );
  if (r.status !== 200) throw new Error(`Einrichtung: ${r.status}`);
  const db = u.db;
  const team = await repo.teams.create(db, { name: "Studio" });
  const mach = async (name: string, teamId?: TeamId) =>
    (
      await repo.bots.create(db, {
        name,
        avatarShape: "blatt",
        color: "blau",
        ...(teamId === undefined ? {} : { teamId }),
      })
    ).id;
  const lea = await mach("Lea", team.id);
  const ben = await mach("Ben", team.id);
  const cora = await mach("Cora", team.id);
  const fremd = await mach("Fred");
  await repo.teams.update(db, team.id, { leadBotId: lea });
  const einreihen = testEinreihen();
  const h = {
    anlegen: u.handler("fadenAnlegen", fadenAnlegen),
    senden: u.handler("nachrichtSenden", nachrichtSenden(einreihen)),
    stoppen: u.handler("fadenStoppen", fadenStoppen),
    abnehmen: u.handler("fadenAbnehmen", fadenAbnehmen),
    zurueckgeben: u.handler("fadenZurueckgeben", fadenZurueckgeben(einreihen)),
    kopf: u.handler("fadenKopf", fadenKopf),
    notaus: u.handler("notausUmschalten", async (k) => ({ daten: await notAusUmschalten(k) })),
  };
  const neuerFaden = async (titel: string): Promise<ConversationId> => {
    const neu = await anfrage(u, h.anlegen, "POST", `/api/teams/${team.id}/faeden`, {
      dose,
      params: { id: team.id },
      koerper: { title: titel, ziel: "Schreibe drei Entwürfe.", fertigWenn: ["Drei Texte"] },
    });
    expect(neu.status).toBe(201);
    return (neu.body.daten as { faden: { id: ConversationId } }).faden.id;
  };
  const faden = await neuerFaden("Kampagne");
  return {
    u,
    db,
    dose,
    einreihen,
    teamId: team.id,
    lea,
    ben,
    cora,
    fremd,
    faden,
    neuerFaden,
    senden: (text, id = faden) =>
      anfrage(u, h.senden, "POST", `/api/unterhaltungen/${id}/nachrichten`, {
        dose,
        params: { id },
        koerper: { text, schleuse: "off" },
      }),
    stoppen: (id = faden) =>
      anfrage(u, h.stoppen, "POST", `/api/unterhaltungen/${id}/stoppen`, {
        dose,
        params: { id },
      }),
    abnehmen: (id = faden) =>
      anfrage(u, h.abnehmen, "POST", `/api/unterhaltungen/${id}/abnehmen`, {
        dose,
        params: { id },
      }),
    zurueckgeben: (grund, id = faden) =>
      anfrage(u, h.zurueckgeben, "POST", `/api/unterhaltungen/${id}/zurueckgeben`, {
        dose,
        params: { id },
        koerper: { grund },
      }),
    kopf: (id = faden) =>
      anfrage(u, h.kopf, "GET", `/api/unterhaltungen/${id}/faden`, { dose, params: { id } }),
    notaus: (an) =>
      anfrage(u, h.notaus, "PUT", "/api/notaus", {
        dose,
        koerper: an ? { on: true } : { on: false, currentPassword: TEST_PASSWORT },
      }),
  };
}
