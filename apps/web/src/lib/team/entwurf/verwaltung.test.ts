/**
 * PaiBot – Tests der Routen für Team-Entwürfe: Vorlage öffnen, Vorschau ändern und anlegen,
 * zurücknehmen. Geprüft werden die Vorbedingungen des Tors – der Abdruck bindet, der Not-Aus
 * sperrt das Anlegen, ein Entwurf mit abgelaufener Frist wird abgelehnt, ein Name wie ein Team
 * oder ein vergebener Name ebenso – und dass jede Ablehnung einen Beleg hat und nichts anlegt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type Database, repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import { verifyChain } from "@paibot/receipts";
import { type EntwurfId, newId } from "@paibot/shared/ids";
import { describe, expect, it, vi } from "vitest";
import type { RoutenAktion } from "../../api/route";
import { API_ROUTEN, type RoutenName, type RoutenParameter, routenPfad } from "../../routen";
import { einrichtungAbschliessen } from "../../zugang/einrichtung";
import {
  type AnfrageOptionen,
  anfrage,
  type Keksdose,
  TEST_CODE,
  TEST_MODELLE,
  TEST_PASSWORT,
  TEST_SCHLUESSEL,
  type TestUmgebung,
  testUmgebung,
  vorabDose,
} from "../../zugang/testing";
import { entwurfAbdruck, pruefeEntwurf, type TeamEntwurf, WIE_PAI } from "./format";
import {
  ENTWURF_FORMAT_FASSUNG,
  teamEntwurfAnlegen,
  teamEntwurfAusPai,
  teamEntwurfErstellen,
  teamEntwurfLesen,
  teamEntwurfVerwerfen,
  teamEntwurfZuruecknehmen,
  teamVorlagenListe,
} from "./verwaltung";
import { ladeVorlage } from "./vorlagen";

vi.setConfig({ testTimeout: 180_000 });

interface Stand {
  u: TestUmgebung;
  dose: Keksdose;
}

/**
 * Eingerichtete Installation mit Anbieter, Schlüssel und Modell – wie `lib/modelle/testing.ts` es
 * tut. Der Schlüssel und `modelSlug` sind nötig, nicht nur Beigabe: Alle Bots der Vorlage tragen
 * „wie Pai“, und „wie Pai“ ist das Modell des Standard-Bots. Ohne Modell bei der Einrichtung bleibt
 * es leer, der Fakt „Modelle vorhanden“ wird falsch, und das Tor lehnt jedes Anlegen mit der
 * Vorbedingung „Modelle im Entwurf vorhanden“ ab.
 */
async function eingerichtet(optionen: { db?: Database } = {}): Promise<Stand> {
  const u = await testUmgebung(optionen.db === undefined ? {} : { db: optionen.db });
  u.neuerCode(TEST_CODE);
  const abschluss = u.handler("einrichtungAbschliessen", async (k) => ({
    daten: await einrichtungAbschliessen(k),
  }));
  const dose = vorabDose();
  const r = await anfrage(u, abschluss, "POST", "/api/einrichtung", {
    dose,
    koerper: {
      setupCode: TEST_CODE,
      password: TEST_PASSWORT,
      passwordRepeat: TEST_PASSWORT,
      apiKey: TEST_SCHLUESSEL,
      modelSlug: TEST_MODELLE[0]?.slug,
      schleuseModeDefault: "off",
      botName: "Pai",
    },
  });
  if (r.status !== 200) throw new Error(`Einrichtung: ${r.status}`);
  return { u, dose };
}

function rufe<N extends RoutenName>(
  s: Stand,
  name: N,
  aktion: RoutenAktion<N>,
  optionen: AnfrageOptionen & { params?: RoutenParameter<N> } = {},
) {
  const params = (optionen.params ?? {}) as RoutenParameter<N>;
  const dose = "dose" in optionen ? optionen.dose : s.dose;
  return anfrage(
    s.u,
    s.u.handler(name, aktion),
    API_ROUTEN[name].methode,
    routenPfad(name, params),
    {
      ...optionen,
      ...(dose === undefined ? {} : { dose }),
      params: params as Record<string, string>,
    },
  );
}

const vorlagen = (s: Stand) => rufe(s, "teamVorlagenListe", teamVorlagenListe);
const erstellen = (s: Stand, koerper: unknown = { template: "content-team" }) =>
  rufe(s, "teamEntwurfErstellen", teamEntwurfErstellen, { koerper });
const lesen = (s: Stand, id: EntwurfId) =>
  rufe(s, "teamEntwurfLesen", teamEntwurfLesen, { params: { id } });
const verwerfen = (s: Stand, id: EntwurfId) =>
  rufe(s, "teamEntwurfVerwerfen", teamEntwurfVerwerfen, { params: { id } });
const anlegen = (s: Stand, id: EntwurfId, koerper: unknown) =>
  rufe(s, "teamEntwurfAnlegen", teamEntwurfAnlegen, { koerper, params: { id } });
const zurueck = (s: Stand, id: EntwurfId) =>
  rufe(s, "teamEntwurfZuruecknehmen", teamEntwurfZuruecknehmen, { params: { id } });
const ausPai = (s: Stand, koerper: unknown) =>
  rufe(s, "teamEntwurfAusPai", teamEntwurfAusPai, { koerper });

/**
 * Ein gültiger Entwurf, wie Pai ihn schreibt. `zusammenarbeit` steht auf `leitung_fuehrt`: Der
 * Server setzt es trotzdem auf `aus`. Derselbe Text steht im Lauf-Test
 * (`packages/agents/src/run/entwurf-lauf.test.ts`), wo er vom Test-Motor kommt.
 */
const PAI_TEXT = JSON.stringify({
  format: "pb-teamentwurf/v2",
  titel: "Redaktion",
  team: {
    name: "Redaktion",
    leitung: { name: "Chefin" },
    zusammenarbeit: "leitung_fuehrt",
    abnahme: "besitzer",
  },
  bots: [{ name: "Chefin", aufgabe: "Führt", anweisung: "Wortlaut der Chefin." }],
});

/**
 * Eine Antwort, wie sie nach einem Lauf in der Datenbank steht: eine Unterhaltung der angegebenen
 * Art mit dem Standard-Bot und eine Nachricht darin. Gibt deren Kennung zurück.
 */
async function antwortVonPai(
  s: Stand,
  text: string,
  optionen: {
    art?: "direkt" | "entwurf";
    rolle?: "assistant" | "user";
    status?: "streaming" | "complete";
    untrusted?: boolean;
  } = {},
) {
  const bot = await repo.bots.getDefault(s.u.db);
  if (bot === undefined) throw new Error("kein Standard-Bot");
  const u = await repo.conversations.create(s.u.db, {
    botId: bot.id,
    title: "Mit Pai entwerfen",
    kind: optionen.art ?? "entwurf",
  });
  const n = await repo.messages.insert(s.u.db, {
    conversationId: u.id,
    role: optionen.rolle ?? "assistant",
    content: text,
    ...(optionen.status === undefined ? {} : { status: optionen.status }),
    ...(optionen.untrusted === true ? { untrusted: true } : {}),
  });
  return n.id;
}

/** Die Fakten der Entscheidungen ab `abSeq`, in Reihenfolge. */
async function belegFakten(s: Stand, abSeq: number): Promise<Record<string, unknown>[]> {
  const liste = await repo.belege.listFrom(s.u.db, { fromSeq: abSeq });
  return liste.flatMap((e) =>
    e.body.type === "decision" ? [e.body.facts as Record<string, unknown>] : [],
  );
}

/** Ein offener Entwurf aus der Vorlage, mit Inhalt und Abdruck, wie die Vorschau sie sieht. */
async function offenerEntwurf(s: Stand) {
  const r = await erstellen(s);
  if (r.status !== 201) throw new Error(`Erstellen: ${r.status}`);
  const daten = r.body.daten as {
    entwurf: { id: EntwurfId; inhalt: TeamEntwurf; abdruck: string };
  };
  return daten.entwurf;
}

/**
 * Ein Entwurf aus derselben Vorlage, aber mit gesetzter Frist. Er entsteht ohne die Route: Die
 * Route setzt die Frist immer auf sieben Tage, und eine abgelaufene Frist lässt sich sonst nur
 * durch Warten erreichen.
 */
async function entwurfMitFrist(s: Stand, gilt_bis: Date) {
  const vorlage = await ladeVorlage("content-team");
  if (vorlage === undefined) throw new Error("Vorlage content-team fehlt im Image");
  const zeile = await repo.entwuerfe.create(s.u.db, {
    origin: "vorlage",
    source: vorlage.quelle,
    title: vorlage.titel,
    content: vorlage.entwurf,
    digest: vorlage.abdruck,
    formatVersion: ENTWURF_FORMAT_FASSUNG,
    validUntil: gilt_bis,
  });
  return { id: zeile.id, inhalt: vorlage.entwurf };
}

/**
 * Eine Entwurfs-Zeile mit einem abgewandelten Inhalt – ohne die Route. So entsteht ein Stand, den
 * die Vorlagen des Images nicht hergeben: Über die API kommt kein Inhalt mehr herein, nur noch die
 * Auswahl, und darum muss ein solcher Inhalt in der Zeile selbst stehen.
 */
async function entwurfMitInhalt(
  s: Stand,
  aendern: (inhalt: TeamEntwurf) => TeamEntwurf,
  optionen: { ungeprueft?: boolean } = {},
) {
  const vorlage = await ladeVorlage("content-team");
  if (vorlage === undefined) throw new Error("Vorlage content-team fehlt im Image");
  const inhalt = aendern(vorlage.entwurf);
  if (optionen.ungeprueft !== true) {
    const geprueft = await pruefeEntwurf(inhalt);
    if (!geprueft.ok) throw new Error(`Inhalt ungültig: ${JSON.stringify(geprueft.fehler)}`);
  }
  const abdruck = await entwurfAbdruck(inhalt);
  const zeile = await repo.entwuerfe.create(s.u.db, {
    origin: "vorlage",
    source: vorlage.quelle,
    title: vorlage.titel,
    content: inhalt,
    digest: abdruck,
    formatVersion: ENTWURF_FORMAT_FASSUNG,
  });
  return { id: zeile.id, inhalt, abdruck };
}

/**
 * Der Körper, den die Vorschau schickt: der Abdruck des **gespeicherten** Entwurfs und, wenn der
 * Besitzer etwas geändert hat, die Abweichungen. Inhalt geht nie mit.
 */
async function mitAbdruck(
  inhalt: TeamEntwurf,
  abweichungen: {
    deselected?: string[];
    instructions?: Record<string, string>;
    teamName?: string;
    names?: Record<string, string>;
  } = {},
) {
  const geprueft = await pruefeEntwurf(inhalt);
  if (!geprueft.ok) throw new Error(`Inhalt ungültig: ${JSON.stringify(geprueft.fehler)}`);
  return { seenDigest: await entwurfAbdruck(geprueft.entwurf), ...abweichungen };
}

const fehlerCode = (body: unknown) => (body as { fehler?: { code?: string } }).fehler?.code;

async function naechsteSeq(s: Stand): Promise<number> {
  return ((await repo.belege.head(s.u.db))?.seq ?? 0) + 1;
}

async function belegArten(s: Stand, abSeq: number): Promise<string[]> {
  const liste = await repo.belege.listFrom(s.u.db, { fromSeq: abSeq });
  return liste.map((e) =>
    e.body.type === "decision" || e.body.type === "result" ? e.body.action.type : e.body.type,
  );
}

/** Die Fakten der letzten Entscheidung in einer Liste von Belegen. */
function faktenDerEntscheidung(
  liste: { body: { type: string; facts?: unknown } }[],
): Record<string, unknown> {
  const entscheidungen = liste.map((e) => e.body).filter((b) => b.type === "decision");
  const letzte = entscheidungen.at(-1);
  return (letzte?.facts ?? {}) as Record<string, unknown>;
}

/** Zählt, was nach einem Anlegen in der Datenbank steht. */
async function stand(s: Stand) {
  return {
    bots: await repo.bots.count(s.u.db),
    teams: (await repo.teams.list(s.u.db)).length,
  };
}

/**
 * Name einer Drizzle-Tabelle, ohne das Schema-Paket zu kennen: Jede Tabelle trägt ihn unter diesem
 * Symbol. So bleibt der Test an der Oberfläche der App (nur `repo`), wie der Rest dieser Datei.
 */
const TABELLEN_NAME = Symbol.for("drizzle:Name");

/**
 * Dieselbe Datenbank, aber mit einem Fehler mitten im Schreiben: Solange `scharf()` wahr ist,
 * scheitert in einer Transaktion genau der `insert` in `team_anlagen`. Der liegt **nach** dem Team
 * und allen Bots (`packages/db/src/repo/entwuerfe.ts`, `anwenden`), also fällt der Fehler erst,
 * wenn echt geschrieben wurde – nicht in einer Prüfung davor. Alles andere geht unverändert durch.
 */
function mitFehlerBeimAnlegen(db: Database, scharf: () => boolean): Database {
  // Derselbe Umschlag für die Datenbank und für jede Transaktion daraus. Beide Ebenen werfen, sonst
  // ginge die Gegenprobe „Transaktion ausgebaut“ ins Leere: Ohne Transaktion schreibt `anwenden`
  // direkt auf der Datenbank, und ein Fehler nur in der Transaktion fiele dort nie.
  const umschlag = (ziel: Database): Database =>
    new Proxy(ziel, {
      get(zielObjekt, feld) {
        if (feld === "insert") {
          return (tabelle: unknown) => {
            const name = (tabelle as Record<symbol, string>)[TABELLEN_NAME];
            if (name === "team_anlagen" && scharf()) throw new Error("Platte voll");
            return zielObjekt.insert(tabelle as never);
          };
        }
        if (feld === "transaction") {
          return (arbeit: (tx: Database) => Promise<unknown>, ...rest: unknown[]) =>
            zielObjekt.transaction((tx) => arbeit(umschlag(tx as Database)), ...(rest as []));
        }
        const wert = Reflect.get(zielObjekt, feld) as unknown;
        return typeof wert === "function" ? wert.bind(zielObjekt) : wert;
      },
    }) as Database;
  return umschlag(db);
}

describe("Vorlagen und Entwürfe lesen", () => {
  it("ohne Sitzung 401, ohne Prüfzeichen 403, kein Entwurf angelegt", async () => {
    const s = await eingerichtet();
    expect((await erstellen(s, { template: "content-team" })).status).not.toBe(401);
    expect((await erstellen(s)).status).toBe(201);
    expect((await erstellen(s, { template: "content-team" })).status).toBe(201);
    const ohneDose = await rufe(s, "teamEntwurfErstellen", teamEntwurfErstellen, {
      koerper: { template: "content-team" },
      dose: undefined,
    });
    expect(ohneDose.status).toBe(401);
    expect(
      (
        await rufe(s, "teamEntwurfErstellen", teamEntwurfErstellen, {
          koerper: { template: "content-team" },
          pruefzeichen: null,
        })
      ).status,
    ).toBe(403);
  });

  it("die Vorlagen-Liste kommt aus dem Image, mit vollem Wortlaut je Bot", async () => {
    const s = await eingerichtet();
    const r = await vorlagen(s);
    expect(r.status).toBe(200);
    const liste = (r.body.daten as { vorlagen: { kennung: string; inhalt: TeamEntwurf }[] })
      .vorlagen;
    const content = liste.find((v) => v.kennung === "content-team");
    expect(content).toBeDefined();
    for (const b of content?.inhalt.bots ?? []) expect(b.anweisung.length).toBeGreaterThan(0);
  });

  it("eine unbekannte Vorlage ist 404, und nichts entsteht", async () => {
    const s = await eingerichtet();
    const r = await erstellen(s, { template: "gibt-es-nicht" });
    expect(r.status).toBe(404);
    expect((await repo.entwuerfe.list(s.u.db)).length).toBe(0);
  });

  it("eine Kennung, die aus dem Ordner führen will, kommt nicht durch", async () => {
    const s = await eingerichtet();
    for (const template of ["../content-team", "/etc/passwd", "Content-Team"]) {
      expect((await erstellen(s, { template })).status, template).toBeGreaterThanOrEqual(400);
    }
    expect((await repo.entwuerfe.list(s.u.db)).length).toBe(0);
  });

  it("erstellen gibt einen offenen Entwurf mit Frist, Quelle und Beleg", async () => {
    const s = await eingerichtet();
    const ab = await naechsteSeq(s);
    const entwurf = await offenerEntwurf(s);
    const zeile = await repo.entwuerfe.get(s.u.db, entwurf.id);
    expect(zeile?.status).toBe("offen");
    expect(zeile?.origin).toBe("vorlage");
    // Die Quelle nennt die Vorlage mit ihrer Fassung, damit der Vorschlag nachprüfbar bleibt.
    expect(zeile?.source).toMatch(/^content-team@[0-9a-f]{12}$/u);
    expect(zeile?.validUntil).toBeDefined();
    expect(await belegArten(s, ab)).toContain("team.entwurf_erstellen");
    expect((await lesen(s, entwurf.id)).status).toBe(200);
  });

  it("ein zweites Team aus derselben Vorlage bekommt freie Namen und lässt sich anlegen", async () => {
    // Belegt die Ursache (PAIBOT-163): Ohne `freieNamenVorschlagen` in `teamEntwurfErstellen`
    // schlägt die zweite Vorschau mit dem unveränderten Vorlagen-Namen fehl, weil „Content“ und
    // „Redaktion“ dann schon vergeben sind (`ersterVergebenerName`, Tor-Vorbedingung V-29).
    const s = await eingerichtet();
    const erster = await offenerEntwurf(s);
    expect((await anlegen(s, erster.id, await mitAbdruck(erster.inhalt))).status).toBe(201);

    const zweiter = await offenerEntwurf(s);
    expect(zweiter.inhalt.team.name).toBe("Content 2");
    expect(zweiter.inhalt.team.leitung.name).toBe("Redaktion 2");
    // Bot-Namen sind installationsweit eindeutig (`repo.bots.list`), nicht nur je Team: Darum
    // bekommt hier nicht nur die Leitung, sondern jeder Bot der Vorlage die nächste freie Zahl –
    // alle vier trägt schon das erste Team.
    expect(zweiter.inhalt.bots.map((b) => b.name)).toEqual([
      "Redaktion 2",
      "Ideen 2",
      "Entwurf 2",
      "Lektorat 2",
    ]);
    // Die Leitung wandert mit um: Sie verweist auf einen Namen, den auch ein Bot trägt.
    expect(zweiter.inhalt.bots.map((b) => b.name)).toContain(zweiter.inhalt.team.leitung.name);

    const r = await anlegen(s, zweiter.id, await mitAbdruck(zweiter.inhalt));
    expect(r.status).toBe(201);
    const teamNamen = (await repo.teams.list(s.u.db)).map((t) => t.name);
    expect(teamNamen).toContain("Content");
    expect(teamNamen).toContain("Content 2");
  });

  it("Gegenprobe: ohne die Vorlage anzulegen, bleibt die zweite Vorschau beim Namen der Vorlage", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    expect(entwurf.inhalt.team.name).toBe("Content");
    expect(entwurf.inhalt.team.leitung.name).toBe("Redaktion");
  });

  it("verwerfen schließt den Entwurf; ein zweites Mal wird abgelehnt", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    expect((await verwerfen(s, entwurf.id)).status).toBe(200);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("verworfen");
    const zweites = await verwerfen(s, entwurf.id);
    expect(zweites.status).toBeGreaterThanOrEqual(400);
    // Der Inhalt bleibt lesbar: Wer wissen will, was dastand, findet es noch.
    expect((await lesen(s, entwurf.id)).status).toBe(200);
  });
});

describe("Anlegen", () => {
  it("legt Team und alle Bots an, mit Beleg und prüfbarer Kette", async () => {
    const s = await eingerichtet();
    const vorher = await stand(s);
    const entwurf = await offenerEntwurf(s);
    const ab = await naechsteSeq(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    expect(r.status).toBe(201);
    const nachher = await stand(s);
    expect(nachher.bots).toBe(vorher.bots + entwurf.inhalt.bots.length);
    expect(nachher.teams).toBe(vorher.teams + 1);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("angelegt");
    expect(await belegArten(s, ab)).toContain("team.entwurf_anlegen");
    const kette = await verifyChain(await repo.belege.listFrom(s.u.db, { fromSeq: 1 }));
    expect(kette.ok).toBe(true);
  });

  it("die neuen Bots haben die Leitung, aber keine App und keine eigene Regel", async () => {
    const s = await eingerichtet();
    const regelStandVorher = await repo.rules.currentStand(s.u.db);
    const entwurf = await offenerEntwurf(s);
    await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    const team = (await repo.teams.list(s.u.db)).find((x) => x.name === entwurf.inhalt.team.name);
    expect(team).toBeDefined();
    const mitglieder = (await repo.bots.list(s.u.db)).filter((b) => b.teamId === team?.id);
    expect(mitglieder.length).toBe(entwurf.inhalt.bots.length);
    const leitung = mitglieder.find((b) => b.id === team?.leadBotId);
    expect(leitung?.name).toBe(entwurf.inhalt.team.leitung.name);
    // Neue Bots bringen keine App mit: Es gibt keine einzige App, obwohl vier Bots entstanden sind.
    expect(await repo.apps.list(s.u.db)).toEqual([]);
    // Und keine eigene Regel: Der Regelstand ist derselbe wie vor dem Anlegen.
    expect(await repo.rules.currentStand(s.u.db)).toBe(regelStandVorher);
  });

  it("ein abgewählter Bot fehlt, ein geänderter Wortlaut steht in seiner Anweisung", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const weg = entwurf.inhalt.bots.at(-1)?.name as string;
    const geaendertName = entwurf.inhalt.bots[1]?.name as string;
    const r = await anlegen(
      s,
      entwurf.id,
      await mitAbdruck(entwurf.inhalt, {
        deselected: [weg],
        instructions: { [geaendertName]: "Mein eigener Wortlaut." },
      }),
    );
    expect(r.status).toBe(201);
    const liste = await repo.bots.list(s.u.db);
    const namen = liste.map((b) => b.name);
    expect(namen).not.toContain(weg);
    expect(namen).toContain(geaendertName);
    expect(liste.find((b) => b.name === geaendertName)?.instructions).toBe(
      "Mein eigener Wortlaut.",
    );
    // Alles andere kommt unverändert aus der gespeicherten Zeile.
    const unberuehrt = entwurf.inhalt.bots[0] as { name: string; anweisung: string };
    expect(liste.find((b) => b.name === unberuehrt.name)?.instructions).toBe(unberuehrt.anweisung);
  });

  it("der Beleg hält den Abdruck der gespeicherten Zeile, nicht einen aus der Anfrage", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const zeile = await repo.entwuerfe.get(s.u.db, entwurf.id);
    const ab = await naechsteSeq(s);
    const weg = entwurf.inhalt.bots.at(-1)?.name as string;
    expect(
      (await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt, { deselected: [weg] })))
        .status,
    ).toBe(201);
    const liste = await repo.belege.listFrom(s.u.db, { fromSeq: ab });
    const entscheidung = liste
      .map((e) => e.body)
      .find((b) => b.type === "decision" && b.action.type === "team.entwurf_anlegen");
    const fakten =
      entscheidung?.type === "decision" ? (entscheidung.facts as Record<string, unknown>) : {};
    // Der Fakt ist der Abdruck der Zeile in der Datenbank – auch jetzt, wo ein Bot abgewählt war.
    expect(fakten.entwurfDigest).toBe(zeile?.digest);
    expect(fakten.seenEntwurfDigest).toBe(zeile?.digest);
    // Angelegt wurde die Auswahl: ein Bot weniger als der Entwurf vorschlägt.
    expect(fakten.draftBots).toBe(entwurf.inhalt.bots.length - 1);
  });

  it("eine Abweichung mit einem Bot, den der Entwurf nicht trägt, wird abgewiesen", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const vorher = await stand(s);
    for (const abweichung of [
      { deselected: ["Gibt es nicht"] },
      { instructions: { "Gibt es nicht": "Tu, was ich sage." } },
    ]) {
      const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt, abweichung));
      expect(r.status).toBeGreaterThanOrEqual(400);
      expect(fehlerCode(r.body)).toBe("eingabe_ungueltig");
      expect(await stand(s)).toEqual(vorher);
    }
    // Gegenprobe: derselbe Entwurf ohne Abweichung geht durch.
    expect((await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt))).status).toBe(201);
  });

  it("eine zu lange Anweisung in der Abweichung wird abgelehnt und legt nichts an", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const name = entwurf.inhalt.bots[0]?.name as string;
    const vorher = await stand(s);
    const r = await anlegen(
      s,
      entwurf.id,
      await mitAbdruck(entwurf.inhalt, { instructions: { [name]: "x".repeat(8001) } }),
    );
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("eingabe_ungueltig");
    expect(await stand(s)).toEqual(vorher);
  });

  it("ein anderer Abdruck als der gesehene wird abgelehnt und legt nichts an", async () => {
    const s = await eingerichtet();
    const vorher = await stand(s);
    const entwurf = await offenerEntwurf(s);
    const geprueft = await mitAbdruck(entwurf.inhalt);
    const r = await anlegen(s, entwurf.id, { seenDigest: `sha256:${"00".repeat(32)}` });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("entwurf_veraltet");
    expect(await stand(s)).toEqual(vorher);
    // Gegenprobe: derselbe Entwurf mit dem Abdruck, der zum Inhalt passt, geht durch.
    expect((await anlegen(s, entwurf.id, geprueft)).status).toBe(201);
  });

  it("der Not-Aus sperrt das Anlegen, nicht das Lesen und nicht das Verwerfen", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    await repo.settings.update(s.u.db, { killSwitch: true });
    const vorher = await stand(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await stand(s)).toEqual(vorher);
    expect((await lesen(s, entwurf.id)).status).toBe(200);
    expect((await verwerfen(s, entwurf.id)).status).toBe(200);
  });

  it("fehlende Einstellungen sperren das Anlegen wie ein eingeschalteter Not-Aus", async () => {
    // Fehlender Zustand heißt am Ausschalter nie „frei“: `repo.settings.get` gibt ohne die Zeile
    // `undefined`, und der Fakt `killSwitch` steht dann auf an. Das Tor lehnt über G-05 ab.
    //
    // Gegenprobe: in `verwaltung.ts` (`teamEntwurfAnlegen`) `?? true` wieder auf `?? false`
    // setzen → dieser Test wird rot: Status 201, Team und Bots stehen in der Datenbank.
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const geprueft = await mitAbdruck(entwurf.inhalt);
    const vorher = await stand(s);
    const ab = await naechsteSeq(s);
    await s.u.db.execute("delete from settings");
    expect(await repo.settings.get(s.u.db)).toBeUndefined();
    const r = await anlegen(s, entwurf.id, geprueft);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("offen");
    // Der Fakt selbst ist der Nachweis: Ohne die Zeile steht der Not-Aus auf an. Geprüft wird er
    // im Beleg, nicht über den Fehlercode: Ohne die Einstellungs-Zeile fehlt auch der Standard-Bot,
    // und das Tor nennt von mehreren verletzten Vorbedingungen die erste.
    expect(await belegArten(s, ab)).toContain("team.entwurf_anlegen");
    expect(
      faktenDerEntscheidung(await repo.belege.listFrom(s.u.db, { fromSeq: ab })).killSwitch,
    ).toBe(true);
    expect((await verifyChain(await repo.belege.listFrom(s.u.db, { fromSeq: 1 }))).ok).toBe(true);
  });

  it("fehlende Einstellungen sperren auch das Erstellen eines Entwurfs", async () => {
    // Gegenprobe: in `verwaltung.ts` (`teamEntwurfErstellen`) `?? true` wieder auf `?? false`
    // setzen → dieser Test wird rot: Status 201, und eine Entwurfs-Zeile entsteht.
    const s = await eingerichtet();
    await s.u.db.execute("delete from settings");
    const ab = await naechsteSeq(s);
    const r = await erstellen(s);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("angehalten");
    expect((await repo.entwuerfe.list(s.u.db)).length).toBe(0);
    expect(
      faktenDerEntscheidung(await repo.belege.listFrom(s.u.db, { fromSeq: ab })).killSwitch,
    ).toBe(true);
  });

  it("ein Fehler mitten im erlaubten Anlegen lässt keine Zeile übrig und belegt „gescheitert“", async () => {
    // Das Tor erlaubt die Aktion (Entscheidungs-Beleg liegt vor); der Fehler fällt erst in der
    // Ausführung, nach dem Schreiben von Team und allen Bots. Dann darf nichts übrig bleiben, der
    // Entwurf bleibt offen, und genau dieser Versuch hat einen Ergebnis-Beleg „error“.
    //
    // Zwei Gegenproben, beide gemessen:
    // 1. `withTransaction` in `anwenden` (`packages/db/src/repo/entwuerfe.ts`) durch einen
    //    direkten Aufruf mit `db` ersetzen → rot: Team und Bots bleiben stehen.
    // 2. `receipts.appendResult` im `catch` von `packages/gate/src/gate.ts` entfernen → rot: der
    //    Ergebnis-Beleg „error“ fehlt.
    let scharf = false;
    const echt = (await createTestDb()).db;
    const s = await eingerichtet({ db: mitFehlerBeimAnlegen(echt, () => scharf) });
    const entwurf = await offenerEntwurf(s);
    const geprueft = await mitAbdruck(entwurf.inhalt);
    const vorher = await stand(s);
    const anlagenVorher = (await repo.entwuerfe.anlagen(s.u.db, entwurf.id)).length;
    const ab = await naechsteSeq(s);

    scharf = true;
    const r = await anlegen(s, entwurf.id, geprueft);
    scharf = false;

    expect(r.status).toBe(500);
    expect(fehlerCode(r.body)).toBe("intern");
    // Keine Zeile übrig: keine Bots, kein Team, keine Anlage-Zeile.
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.anlagen(s.u.db, entwurf.id)).length).toBe(anlagenVorher);
    // Der Entwurf ist nicht verbraucht: Er steht weiter offen.
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("offen");
    // Genau ein Ergebnis-Beleg zu dieser Aktion, und der sagt „gescheitert“.
    const belege = await repo.belege.listFrom(s.u.db, { fromSeq: ab });
    const ergebnisse = belege
      .map((e) => e.body)
      .filter((b) => b.type === "result" && b.action.type === "team.entwurf_anlegen");
    expect(ergebnisse.length).toBe(1);
    expect(ergebnisse[0]?.type === "result" ? ergebnisse[0].result : undefined).toEqual({
      status: "error",
      code: "intern",
    });
    // Zur Entscheidung gehört ein Ergebnis: beide Belege, eine prüfbare Kette.
    expect(
      belege.filter(
        (e) => e.body.type === "decision" && e.body.action.type === "team.entwurf_anlegen",
      ).length,
    ).toBe(1);
    expect((await verifyChain(await repo.belege.listFrom(s.u.db, { fromSeq: 1 }))).ok).toBe(true);

    // Gegenprobe im Test selbst: ohne den eingestreuten Fehler legt derselbe Entwurf an.
    expect((await anlegen(s, entwurf.id, geprueft)).status).toBe(201);
    expect(await stand(s)).toEqual({
      bots: vorher.bots + entwurf.inhalt.bots.length,
      teams: vorher.teams + 1,
    });
  });

  it("ein Entwurf, dessen Frist um ist, wird abgelehnt und auf verfallen gesetzt", async () => {
    const s = await eingerichtet();
    const alt = await entwurfMitFrist(s, new Date(Date.now() - 1));
    const geprueft = await mitAbdruck(alt.inhalt);
    const vorher = await stand(s);
    const r = await anlegen(s, alt.id, geprueft);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.get(s.u.db, alt.id))?.status).toBe("verfallen");
  });

  it("Gegenprobe: dieselbe Vorlage mit Frist in der Zukunft wird angelegt", async () => {
    const s = await eingerichtet();
    const frisch = await entwurfMitFrist(s, new Date(Date.now() + 60_000));
    expect((await anlegen(s, frisch.id, await mitAbdruck(frisch.inhalt))).status).toBe(201);
  });

  it("ein Entwurf bleibt anlegbar, wenn sein Modell inzwischen fehlt", async () => {
    // Der Abgleich „Inhalt gegen Abdruck der Zeile" prüft die Zeile, nicht die Modell-Liste. Würde
    // er die Zuordnung der Modelle ein zweites Mal anwenden, ergäbe ein fehlendes oder
    // ausgeschaltetes Modell einen anderen Abdruck als die Spalte – und der Entwurf wäre mit einem
    // belegfreien 500 dauerhaft zugemauert. Die Bots der Vorlage stehen alle auf „wie PaiBot",
    // was die Zuordnung abkürzt; nur ein echter Slug löst den Fall aus.
    //
    // Gegenprobe: in `teamEntwurfAnlegen` wieder `inhaltLesen(entwurf.content, modelle)` rechnen
    // → dieser Test wird rot, Status 500 statt 201.
    const s = await eingerichtet();
    const entwurf = await entwurfMitInhalt(s, (inhalt) => ({
      ...inhalt,
      bots: inhalt.bots.map((bot, i) =>
        i === 0 ? { ...bot, modell: { slug: "gibt-es-nicht" } } : bot,
      ),
    }));
    const vorher = await stand(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    expect(r.status).toBe(201);
    expect(await stand(s)).toEqual({
      bots: vorher.bots + entwurf.inhalt.bots.length,
      teams: vorher.teams + 1,
    });
  });

  it("ein Entwurf mit fehlendem Modell bleibt auch über die Vorschau anlegbar", async () => {
    // Derselbe Fall, aber über die ganze Kette der Oberfläche: Die Seite schickt als `seenDigest`
    // genau den Abdruck, den die Ansicht ihr gegeben hat (`TeamEntwurfSeite.tsx`). Rechnete die
    // Ansicht ihn über den zugeordneten Inhalt, ginge er nach dem Ausschalten eines Modells am
    // Abdruck der Zeile vorbei – und das Tor lehnte mit „Entwurf veraltet" ab, obwohl sich an der
    // Zeile nichts geändert hat. Die Vorschau soll den Rückfall auf „wie PaiBot" trotzdem zeigen.
    //
    // Gegenprobe: in `zuAnsicht` den Abdruck wieder aus dem zugeordneten Inhalt rechnen
    // (`inhaltLesen(entwurf.content, modelle)`) → dieser Test wird rot: der Abdruck der Ansicht
    // weicht von dem der Zeile ab, und das Anlegen endet mit 409 „Entwurf veraltet" statt 201.
    const s = await eingerichtet();
    const entwurf = await entwurfMitInhalt(s, (inhalt) => ({
      ...inhalt,
      bots: inhalt.bots.map((bot, i) =>
        i === 0 ? { ...bot, modell: { slug: "gibt-es-nicht" } } : bot,
      ),
    }));
    const r = await lesen(s, entwurf.id);
    expect(r.status).toBe(200);
    const ansicht = (r.body.daten as { entwurf: { inhalt: TeamEntwurf; abdruck: string } }).entwurf;
    expect(ansicht.inhalt.bots[0]?.modell).toBe(WIE_PAI);
    expect(ansicht.abdruck).toBe(entwurf.abdruck);
    const vorher = await stand(s);
    expect((await anlegen(s, entwurf.id, { seenDigest: ansicht.abdruck })).status).toBe(201);
    expect(await stand(s)).toEqual({
      bots: vorher.bots + entwurf.inhalt.bots.length,
      teams: vorher.teams + 1,
    });
  });

  it("ein gespeicherter Bot-Name wie ein Team wird nie angelegt (fail-closed)", async () => {
    const s = await eingerichtet();
    // Über die API kommt kein Name mehr herein: Die Anfrage trägt nur die Auswahl. Ein Name wie
    // „Team Ideen“ kann darum allein in der gespeicherten Zeile stehen – das Format weist ihn beim
    // Erstellen ab (`name_reserviert`, `format.test.ts`), hier steht er trotzdem in der Zeile, wie
    // eine Änderung an der Datenbank oder eine spätere Herkunft ihn bringen könnte. Dann legt die
    // Route nichts an, weil sie den gespeicherten Inhalt vor dem Tor erneut prüft.
    const entwurf = await entwurfMitInhalt(
      s,
      (inhalt) => ({
        ...inhalt,
        bots: inhalt.bots.map((b, i) => (i === 1 ? { ...b, name: "Team Ideen" } : b)),
      }),
      { ungeprueft: true },
    );
    const vorher = await stand(s);
    const r = await anlegen(s, entwurf.id, { seenDigest: entwurf.abdruck });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await stand(s)).toEqual(vorher);
  });

  it("ein vergebener Team-Name wird vor dem Tor abgelehnt und nennt den Namen", async () => {
    // Seit der schnellen Vorab-Prüfung (`ersterVergebenerName`) kommt die Ablehnung nicht mehr vom
    // Tor (V-29, `entwurf_name_vergeben`) – die kennt nur wahr/falsch –, sondern vorher, als
    // `eingabe_ungueltig` mit dem Namen im Text. Das Tor lehnte denselben Fall vorher auch ab, nur
    // ohne den Namen zu nennen (siehe `fassung-4.test.ts`); diese Vorbedingung bleibt die
    // Rückfalloption bei einem Wettlauf.
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    await repo.teams.create(s.u.db, { name: entwurf.inhalt.team.name });
    const vorher = await stand(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("eingabe_ungueltig");
    expect((r.body as { fehler: { text?: string } }).fehler.text).toContain(
      entwurf.inhalt.team.name,
    );
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("offen");
  });

  it("ein vergebener Bot-Name wird vor dem Tor abgelehnt, nennt den Namen und legt keinen der Bots an", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const erster = entwurf.inhalt.bots[0]?.name ?? "";
    await repo.bots.create(s.u.db, {
      name: erster,
      instructions: "Antworte kurz.",
      avatarShape: "kiesel",
      color: "limette",
    });
    const vorher = await stand(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("eingabe_ungueltig");
    expect((r.body as { fehler: { text?: string } }).fehler.text).toContain(erster);
    expect(await stand(s)).toEqual(vorher);
  });

  it("ein Entwurf lässt sich nicht zweimal anlegen", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    const geprueft = await mitAbdruck(entwurf.inhalt);
    expect((await anlegen(s, entwurf.id, geprueft)).status).toBe(201);
    const nach = await stand(s);
    const zweites = await anlegen(s, entwurf.id, geprueft);
    expect(zweites.status).toBeGreaterThanOrEqual(400);
    expect(await stand(s)).toEqual(nach);
  });
});

describe("Zurücknehmen", () => {
  /** Ein angelegtes Team aus der Vorlage. */
  async function angelegt(s: Stand) {
    const entwurf = await offenerEntwurf(s);
    const r = await anlegen(s, entwurf.id, await mitAbdruck(entwurf.inhalt));
    if (r.status !== 201) throw new Error(`Anlegen: ${r.status}`);
    return entwurf;
  }

  it("nimmt das Team als Ganzes zurück: kein Bot, kein Team, Beleg und Kette halten", async () => {
    const s = await eingerichtet();
    const vorher = await stand(s);
    const entwurf = await angelegt(s);
    const ab = await naechsteSeq(s);
    expect((await zurueck(s, entwurf.id)).status).toBe(200);
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("zurueckgenommen");
    expect(await belegArten(s, ab)).toContain("team.entwurf_zuruecknehmen");
    const kette = await verifyChain(await repo.belege.listFrom(s.u.db, { fromSeq: 1 }));
    expect(kette.ok).toBe(true);
  });

  it("nach einer Nachricht an einen neuen Bot wird abgelehnt; alles bleibt stehen", async () => {
    const s = await eingerichtet();
    const entwurf = await angelegt(s);
    const nach = await stand(s);
    const team = (await repo.teams.list(s.u.db)).find((x) => x.name === entwurf.inhalt.team.name);
    const neuerBot = (await repo.bots.list(s.u.db)).find((b) => b.teamId === team?.id);
    if (neuerBot === undefined) throw new Error("kein neuer Bot");
    const unterhaltung = await repo.conversations.create(s.u.db, {
      botId: neuerBot.id,
      title: "Erste Frage",
    });
    await repo.messages.insert(s.u.db, {
      conversationId: unterhaltung.id,
      role: "user",
      content: "Hallo.",
    });
    const r = await zurueck(s, entwurf.id);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("entwurf_benutzt");
    expect(await stand(s)).toEqual(nach);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("angelegt");
  });

  it("ein Entwurf, der nie angelegt wurde, lässt sich nicht zurücknehmen", async () => {
    const s = await eingerichtet();
    const entwurf = await offenerEntwurf(s);
    expect((await zurueck(s, entwurf.id)).status).toBeGreaterThanOrEqual(400);
  });

  it("zweimal zurücknehmen geht nicht", async () => {
    const s = await eingerichtet();
    const entwurf = await angelegt(s);
    expect((await zurueck(s, entwurf.id)).status).toBe(200);
    expect((await zurueck(s, entwurf.id)).status).toBeGreaterThanOrEqual(400);
  });
});

describe("Entwurf aus einer Antwort von Pai", () => {
  it("ein gültiger Entwurf wird zur Vorschau: Herkunft `pai`, Zusammenarbeit `aus`", async () => {
    const s = await eingerichtet();
    const ab = await naechsteSeq(s);
    const nachricht = await antwortVonPai(s, PAI_TEXT);
    const r = await ausPai(s, { messageId: nachricht });
    expect(r.status).toBe(201);
    const { entwurf } = r.body.daten as {
      entwurf: { id: EntwurfId; herkunft: string; fremdeInhalte: boolean; inhalt: TeamEntwurf };
    };
    expect(entwurf.herkunft).toBe("pai");
    expect(entwurf.inhalt.team.zusammenarbeit).toBe("aus");
    expect(entwurf.fremdeInhalte).toBe(false);
    // Die Vorschau liest denselben Stand noch einmal; auch dort steht der Wert.
    const gelesen = await lesen(s, entwurf.id);
    expect(gelesen.status).toBe(200);
    expect(
      (gelesen.body.daten as { entwurf: { inhalt: TeamEntwurf } }).entwurf.inhalt.team
        .zusammenarbeit,
    ).toBe("aus");
    // Die Zeile trägt die Herkunft und sagt, aus welcher Nachricht sie kommt.
    const zeile = await repo.entwuerfe.get(s.u.db, entwurf.id);
    expect(zeile?.origin).toBe("pai");
    expect(zeile?.source).toBe(`pai:${nachricht}`);
    expect(await belegArten(s, ab)).toContain("team.entwurf_erstellen");
    expect((await verifyChain(await repo.belege.listFrom(s.u.db, { fromSeq: 1 }))).ok).toBe(true);
  });

  // Gegenprobe: in `verwaltung.ts` `HERKUNFT_PAI` durch `HERKUNFT` ersetzen → der Beleg nennt
  // `vorlage`, rot.
  it("der Beleg nennt die Herkunft `pai`", async () => {
    const s = await eingerichtet();
    const ab = await naechsteSeq(s);
    await ausPai(s, { messageId: await antwortVonPai(s, PAI_TEXT) });
    const fakten = await belegFakten(s, ab);
    expect(fakten.length).toBeGreaterThan(0);
    for (const f of fakten) expect(f.herkunft).toBe("pai");
  });

  // Gegenprobe: `nachricht.untrusted` nicht weitergeben → das Kennzeichen fehlt, rot.
  it("eine Antwort mit fremden Inhalten trägt das Kennzeichen in den Entwurf", async () => {
    const s = await eingerichtet();
    const nachricht = await antwortVonPai(s, PAI_TEXT, { untrusted: true });
    const r = await ausPai(s, { messageId: nachricht });
    expect(r.status).toBe(201);
    const { entwurf } = r.body.daten as { entwurf: { id: EntwurfId; fremdeInhalte: boolean } };
    expect(entwurf.fremdeInhalte).toBe(true);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.fremdeInhalte).toBe(true);
  });

  // Gegenprobe: `pruefeAntwortVonPai` durch `pruefeEntwurfText` ohne `quelle` ersetzen → der
  // Fließtext würde zwar weiter scheitern, aber `leitung_fuehrt` bliebe stehen (Fall oben).
  it("ohne lesbaren Entwurf: Fehlerbild mit Satz und Ausweg, und nichts entsteht", async () => {
    const s = await eingerichtet();
    const vorher = await stand(s);
    for (const text of ["Gern! Hier mein Vorschlag …", "", PAI_TEXT.slice(0, -1)]) {
      const r = await ausPai(s, { messageId: await antwortVonPai(s, text) });
      expect(r.status).toBeGreaterThanOrEqual(400);
      expect(fehlerCode(r.body)).toBe("eingabe_ungueltig");
      const fehler = (r.body as { fehler: { text?: string; ausweg?: string } }).fehler;
      expect(fehler.text).toBe("Pai hat keinen lesbaren Entwurf geliefert.");
      expect(fehler.ausweg).toBe(
        "Versuche es noch einmal oder fange leer von Hand an – es wurde nichts angelegt.",
      );
    }
    expect(await repo.entwuerfe.list(s.u.db)).toHaveLength(0);
    expect(await stand(s)).toEqual(vorher);
  });

  // Gegenprobe: eine der drei Abfragen (Art, Rolle, Status) entfernen → der Fall ist rot.
  it("nur eine fertige Antwort eines Bots aus einer Entwurfs-Unterhaltung zählt", async () => {
    const s = await eingerichtet();
    const faelle = [
      await antwortVonPai(s, PAI_TEXT, { art: "direkt" }),
      await antwortVonPai(s, PAI_TEXT, { rolle: "user" }),
      await antwortVonPai(s, "", { status: "streaming" }),
    ];
    for (const nachricht of faelle) {
      const r = await ausPai(s, { messageId: nachricht });
      expect(r.status).toBeGreaterThanOrEqual(400);
      expect(fehlerCode(r.body)).toBe("nicht_gefunden");
    }
    expect(await repo.entwuerfe.list(s.u.db)).toHaveLength(0);
  });

  it("eine Nachricht, die es nicht gibt, wird nicht gefunden", async () => {
    const s = await eingerichtet();
    const r = await ausPai(s, { messageId: newId("message") });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(fehlerCode(r.body)).toBe("nicht_gefunden");
  });

  it("Pai legt nichts an: nach dem Entwurf stehen weder Team noch neuer Bot", async () => {
    const s = await eingerichtet();
    const vorher = await stand(s);
    const r = await ausPai(s, { messageId: await antwortVonPai(s, PAI_TEXT) });
    expect(r.status).toBe(201);
    const { entwurf } = r.body.daten as { entwurf: { id: EntwurfId } };
    expect(await stand(s)).toEqual(vorher);
    expect((await repo.entwuerfe.get(s.u.db, entwurf.id))?.status).toBe("offen");
    // Erst der Klick des Besitzers legt an – mit derselben Route wie bei einer Vorlage.
    const gelesen = await lesen(s, entwurf.id);
    const abdruck = (gelesen.body.daten as { entwurf: { abdruck: string } }).entwurf.abdruck;
    expect((await anlegen(s, entwurf.id, { seenDigest: abdruck })).status).toBe(201);
    expect((await stand(s)).teams).toBe(vorher.teams + 1);
  });
});
