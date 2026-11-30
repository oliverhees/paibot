/**
 * PaiBot – Ein Team löschen, mit der echten App-Rolle gegen echtes Postgres (nur mit
 * PAIBOT_TEST_DATABASE_URL). PGlite kennt keine Rollen und keine Rechte: Erst hier ist zu sehen,
 * dass die App-Rolle die Zeile des Teams wirklich löschen darf und dass die Folgeaktion
 * `bots.team_id → null` (`on delete set null`) mit den spaltenweise geschnittenen Rechten
 * durchgeht. Geprüft werden die drei Wege, auf denen ein Team entsteht: von Hand, aus einer
 * Vorlage und von Pai (beide letzteren über einen Entwurf, also mit Zeilen in `team_anlagen`),
 * dazu ein Team mit einem Faden samt dem Weg, den die Ablehnung nennt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import {
  type ActionId,
  type EntwurfId,
  newId,
  type Sha256Digest,
  type TeamId,
} from "@paibot/shared";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb, type Database } from "./client";
import { runMigrations } from "./migrate";
import { bots, conversations, entwuerfe, settings, teams } from "./repo";
import type { EntwurfHerkunft } from "./repo/entwuerfe";
import { teamAnlagen, teams as teamsTabelle, conversations as unterhaltungen } from "./schema";
import {
  createPostgresTestDatabase,
  MIGRATIONS_FOLDER,
  newPostgresTestRole,
  type PostgresTestDatabase,
  type PostgresTestRole,
  TEST_DATABASE_URL_ENV,
} from "./testing";

const BASE_URL = process.env[TEST_DATABASE_URL_ENV];
const ABDRUCK = `sha256:${"a".repeat(64)}` as Sha256Digest;
/** Fremdschlüssel verletzt (so meldet Postgres auch ein ON DELETE RESTRICT). */
const FREMDSCHLUESSEL = "23503";
/** Keine Berechtigung. */
const RECHTE = "42501";

vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

/** SQLSTATE eines abgelehnten Aufrufs, sonst `undefined`. */
async function codeOf(promise: PromiseLike<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
}

describe.skipIf(BASE_URL === undefined)("Ein Team löschen (Postgres, echte App-Rolle)", () => {
  let datenbank: PostgresTestDatabase;
  let rolle: PostgresTestRole;
  let schliessen: () => Promise<void>;
  /** Verbindung der **App-Rolle**: genau die Rechte, mit denen die Web-App läuft. */
  let app: Database;
  /** Verbindung des Tabellen-Besitzers, nur zum Nachsehen und für die Gegenproben. */
  let besitzer: postgres.Sql;

  beforeAll(async () => {
    datenbank = await createPostgresTestDatabase(BASE_URL ?? "", { migrate: false });
    rolle = newPostgresTestRole(datenbank.url);
    // Der Migrations-Schritt läuft als Besitzer und richtet dabei die App-Rolle mit ihren Rechten
    // ein – derselbe Weg wie in einer echten Installation (`packages/db/src/rollen.ts`).
    await runMigrations(datenbank.url, MIGRATIONS_FOLDER, { appUrl: rolle.url });
    const verbindung = createDb(rolle.url);
    app = verbindung.db as unknown as Database;
    schliessen = () => verbindung.sql.end({ timeout: 2 });
    besitzer = postgres(datenbank.url, { max: 2, onnotice: () => undefined });
    await settings.ensure(app);
  });

  afterAll(async () => {
    await schliessen?.();
    await besitzer?.end({ timeout: 2 });
    await datenbank?.drop();
    await rolle?.drop(BASE_URL ?? "");
  });

  /** Ein Entwurf im Stand `offen`, wie ihn eine Vorlage oder Pai hinterlässt. */
  async function offenerEntwurf(herkunft: EntwurfHerkunft, titel: string): Promise<EntwurfId> {
    const entwurf = await entwuerfe.create(app, {
      origin: herkunft,
      source: herkunft === "vorlage" ? "content-team@2" : `pai:${newId("conversation")}`,
      title: titel,
      content: { format: "pb-teamentwurf/v2", titel },
      digest: ABDRUCK,
      formatVersion: 2,
    });
    return entwurf.id;
  }

  /** Legt aus einem Entwurf ein Team mit zwei Bots an – der Weg „aus Vorlage“ und „von Pai“. */
  async function teamAusEntwurf(
    herkunft: EntwurfHerkunft,
    name: string,
  ): Promise<{ entwurfId: EntwurfId; teamId: TeamId; botIds: string[] }> {
    const entwurfId = await offenerEntwurf(herkunft, name);
    const ergebnis = await entwuerfe.anwenden(app, {
      entwurfId,
      actionId: newId("action") as ActionId,
      team: { name, collaboration: "leitung_fuehrt", acceptanceDefault: "leitung" },
      bots: [
        {
          name: `${name} Leitung`,
          role: "Leitung",
          instructions: "Du leitest.",
          avatarShape: "wabe",
          color: "pink",
          maxOutputTokens: 2048,
          leitung: true,
        },
        {
          name: `${name} Ideen`,
          role: "Sammelt Themen",
          instructions: "Du sammelst.",
          avatarShape: "bluete",
          color: "gelb",
          maxOutputTokens: 2048,
        },
      ],
      maxBots: 50,
    });
    return {
      entwurfId,
      teamId: ergebnis.team.id,
      botIds: ergebnis.bots.map((b) => b.id),
    };
  }

  /** Ein Faden des Teams. Die Zeile genügt: `conversations.team_id` hält das Löschen. */
  async function fadenAnlegen(teamId: TeamId, titel: string) {
    const id = newId("conversation");
    await app.insert(unterhaltungen).values({ id, kind: "faden", teamId, title: titel });
    return id;
  }

  // Gegenprobe: in `packages/db/src/rollen.ts` bei `teams` das Recht `delete` streichen → die
  // App-Rolle darf die Zeile nicht mehr entfernen, und dieser Fall scheitert mit 42501.
  it("ein von Hand angelegtes Team löscht die App-Rolle; die Bots bleiben, ohne Team", async () => {
    const team = await teams.create(app, { name: "Von Hand" });
    const mila = await bots.create(app, {
      name: "Mila",
      avatarShape: "blatt",
      color: "blau",
      teamId: team.id,
    });
    await teams.update(app, team.id, { leadBotId: mila.id });

    expect(await teams.remove(app, team.id)).toBe(true);
    expect(await teams.get(app, team.id)).toBeUndefined();
    // Die Folgeaktion `on delete set null` läuft mit den Rechten der App-Rolle: Der Bot bleibt und
    // steht ohne Team da – genau das sagt der Bestätigungs-Dialog zu.
    expect((await bots.get(app, mila.id))?.teamId).toBeUndefined();
    // Ein zweites Löschen findet nichts mehr, meldet aber keinen Fehler.
    expect(await teams.remove(app, team.id)).toBe(false);
  });

  // Gegenprobe: `team_anlagen` mit einem Fremdschlüssel auf `teams` versehen → das Löschen wird
  // abgelehnt (23503), und dieser Fall wird rot.
  it.each([
    ["aus einer Vorlage", "vorlage" as const, "Aus Vorlage"],
    ["von Pai", "pai" as const, "Von Pai"],
  ])(
    "ein %s angelegtes Team löscht die App-Rolle, die Zeilen in `team_anlagen` bleiben",
    async (_beschreibung, herkunft, name) => {
      const { entwurfId, teamId, botIds } = await teamAusEntwurf(herkunft, name);
      const vorher = await entwuerfe.anlagen(app, entwurfId);
      expect(vorher.filter((a) => a.objektArt === "team").map((a) => a.objektId)).toEqual([teamId]);

      // Die App-Rolle darf in `team_anlagen` nur anhängen. Das Löschen des Teams hängt davon nicht
      // ab: Die Tabelle zeigt auf den Entwurf, nicht auf das Team.
      expect(
        await codeOf(app.delete(teamAnlagen).where(eq(teamAnlagen.entwurfId, entwurfId))),
      ).toBe(RECHTE);

      expect(await teams.remove(app, teamId)).toBe(true);
      expect(await teams.get(app, teamId)).toBeUndefined();
      for (const botId of botIds) {
        expect(
          (await bots.get(app, botId as Parameters<typeof bots.get>[1]))?.teamId,
        ).toBeUndefined();
      }
      // Der Beleg, was einmal entstanden ist, bleibt vollständig stehen.
      expect(await entwuerfe.anlagen(app, entwurfId)).toHaveLength(vorher.length);
      // Folge für die Seite „Team aus Vorlage“: „Rückgängig als Ganzes“ geht danach nicht mehr, denn
      // das Team gibt es nicht mehr. Deshalb zeigt die Seite den Knopf dann auch nicht an.
      expect(await entwuerfe.nutzung(app, entwurfId)).toMatchObject({ allUnchanged: false });
    },
  );

  // Gegenprobe: `conversations.team_id` mit `on delete cascade` statt `restrict` → das Team und
  // sein Faden sind weg, und die erste Erwartung dieses Falls wird rot.
  it("ein Team mit Fäden wird abgelehnt; der genannte Weg führt wirklich zum Ziel", async () => {
    const team = await teams.create(app, { name: "Mit Faden" });
    const faden = await fadenAnlegen(team.id, "Probe-Faden");

    await expect(teams.remove(app, team.id)).rejects.toMatchObject({
      code: "abgelehnt",
      text: "Dieses Team hat noch einen Faden und lässt sich nicht löschen.",
      ausweg:
        "Such die Fäden über das Suchfeld in der Seitenleiste nach ihrem Titel, öffne jeden und lösche ihn dort unter „Weitere Aktionen“. Danach lässt sich das Team löschen.",
    });
    expect(await teams.get(app, team.id)).toBeDefined();
    expect(await conversations.get(app, faden)).toBeDefined();

    // Die harte Grenze liegt in der Datenbank, nicht in der Zählung davor: Auch unmittelbar an der
    // Tabelle lehnt Postgres ab (fail-closed).
    expect(await codeOf(app.delete(teamsTabelle).where(eq(teamsTabelle.id, team.id)))).toBe(
      FREMDSCHLUESSEL,
    );

    // Und jetzt der Weg, den die Meldung nennt: erst den Faden, dann das Team.
    expect(await conversations.remove(app, faden)).toBe(true);
    expect(await teams.remove(app, team.id)).toBe(true);
    expect(await teams.get(app, team.id)).toBeUndefined();
  });

  // Gegenprobe: in `remove` die Zählung vor dem Löschen streichen → der Satz nennt keine Zahl
  // mehr und dieser Fall wird rot.
  it("die Ablehnung nennt die Zahl der Fäden", async () => {
    const team = await teams.create(app, { name: "Mit drei Fäden" });
    await fadenAnlegen(team.id, "Erster");
    await fadenAnlegen(team.id, "Zweiter");
    await fadenAnlegen(team.id, "Dritter");
    await expect(teams.remove(app, team.id)).rejects.toMatchObject({
      code: "abgelehnt",
      text: "Dieses Team hat noch 3 Fäden und lässt sich nicht löschen.",
    });
    // Nichts wurde verändert: alle drei Fäden stehen noch am Team.
    const zeilen = await besitzer`select count(*)::int as anzahl from conversations
      where team_id = ${team.id}`;
    expect(zeilen[0]?.anzahl).toBe(3);
  });
});
