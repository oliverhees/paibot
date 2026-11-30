/**
 * PaiBot – Verhaltens-Tests für den Staffelstab im Faden: eine Zeile übergibt an ein Mitglied, ein
 * Mitglied gibt zurück an seinen Geber, die Leitung an der Wurzel ohne Zeile gibt den Stab an dich,
 * `Fertig:` schließt den Baum, und ein Folge-Lauf entsteht nur bei ausgeschaltetem Not-Aus, gleicher
 * Epoche, offener Wurzel und nicht angehaltenem Empfänger. Dazu der ganze Weg: du → Leitung →
 * Mitglied → Leitung → du.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type AuftragId, type Database, repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import type { Gate } from "@paibot/gate";
import { createReceiptWriter, verifyChain } from "@paibot/receipts";
import type { ActionRequest } from "@paibot/shared/aktionen";
import type { ConversationId, RunId } from "@paibot/shared/ids";
import type { MotorEvent } from "@paibot/shared/motor";
import { describe, expect, it } from "vitest";
import { zeilenAktionId } from "../raum";
import { executeRun } from "../run/ausfuehren";
import {
  type BesitzerEntscheidung,
  type FadenUmgebung,
  setupFaden,
} from "../testing/faden-umgebung";
import { createFakeMotor, type FakeMotor, type FakeMotorScript } from "../testing/fake-motor";
import { type RunSetup, setupRun } from "../testing/lauf-umgebung";
import { type FadenWeiterErgebnis, fadenWeiter } from "./weiter";

const PROVIDER_KEY = `sk-test-${"w".repeat(24)}`;
const never = () => new AbortController().signal;

const finish = (): MotorEvent => ({
  type: "finish",
  finishReason: "stop",
  usage: { input: 10, output: 5 },
});
const text = (value: string): MotorEvent => ({ type: "text-delta", text: value });
/** Eine Antwort mit genau diesem Text, in jeder Runde. */
const sagt = (...zeilen: string[]): MotorEvent[] => [text(zeilen.join("\n")), finish()];

const RECEIPT_TOOLS = {
  createWriter: createReceiptWriter,
  verify: (entries: Parameters<typeof verifyChain>[0], options: object) =>
    verifyChain(entries, options as Parameters<typeof verifyChain>[1]),
};

/** Der Besitzer-Weg der Test-Umgebung; im Betrieb macht das die Web-App, nie ein Paket der Bots. */
function besitzerWeg(gate: Gate): BesitzerEntscheidung {
  return async (anfrage, facts) => {
    const action = { ...anfrage, actor: "besitzer" } as ActionRequest<typeof anfrage.type>;
    await gate.run(action, facts, async () => ({ value: undefined, result: { status: "ok" } }));
    return anfrage.actionId;
  };
}

interface Umgebung extends RunSetup {
  motor: FakeMotor;
  faden: FadenUmgebung;
  /** Läufe, die `fadenWeiter` eingereiht hat, in Reihenfolge. */
  warteschlange: RunId[];
  /** Setzt den Faden nach dem Ende eines Laufs fort (wie der Handler des Workers). */
  weiter(runId: RunId): Promise<FadenWeiterErgebnis>;
  /** Führt alle eingereihten Läufe aus und setzt danach jeweils den Faden fort. */
  arbeite(grenze?: number): Promise<void>;
}

async function setup(
  script: FakeMotorScript,
  optionen: { mitglieder?: readonly string[] } = {},
): Promise<Umgebung> {
  const { db } = await createTestDb();
  const motor = createFakeMotor(script);
  const env = await setupRun(db, RECEIPT_TOOLS, {
    providerBaseUrl: "http://127.0.0.1:9/v1",
    providerKey: PROVIDER_KEY,
    motor,
  });
  const faden = await setupFaden(db, {
    gate: env.gate,
    besitzer: besitzerWeg(env.gate),
    modelId: env.modelId,
    ...(optionen.mitglieder === undefined ? {} : { mitglieder: optionen.mitglieder }),
  });
  const warteschlange: RunId[] = [];
  const offen: RunId[] = [];
  const weiter = (runId: RunId): Promise<FadenWeiterErgebnis> =>
    fadenWeiter(
      {
        db,
        gate: env.gate,
        now: () => new Date(),
        einreihen: {
          // Wie der Worker: in derselben Transaktion, in der der Lauf entsteht.
          lauf: async (job, _tx: Database) => {
            warteschlange.push(job.runId);
            offen.push(job.runId);
          },
        },
      },
      runId,
    );
  const arbeite = async (grenze = 10): Promise<void> => {
    for (let i = 0; i < grenze; i++) {
      const naechster = offen.shift();
      if (naechster === undefined) return;
      await executeRun(naechster, env.deps, never());
      await weiter(naechster);
    }
  };
  return { ...env, motor, faden, warteschlange, weiter, arbeite };
}

/** Führt den Lauf aus und gibt danach den Stab weiter – wie der Handler des Workers. */
async function laufUndWeiter(env: Umgebung, runId: RunId): Promise<FadenWeiterErgebnis> {
  expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });
  return env.weiter(runId);
}

/** Alle Aufträge eines Baums, nach Entstehung sortiert. */
async function baum(db: Database, rootId: AuftragId) {
  return repo.auftraege.baum(db, rootId);
}

/** Stand und Stab des Fadens. */
async function kopf(db: Database, conversationId: ConversationId) {
  const faden = await repo.faeden.get(db, conversationId);
  if (faden === undefined) throw new Error("kein Faden");
  return { stand: faden.stand, stabBei: faden.stabBei };
}

describe("fadenWeiter: eine Zeile gibt den Stab weiter", () => {
  it("die Leitung übergibt mit einer Zeile an ein Mitglied: neuer Auftrag, neuer Lauf, eingereiht", async () => {
    const env = await setup(sagt("Ich lasse sammeln.", "@Ideen: Sammle Ideen zu Wiesen."));
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");

    const ergebnis = await laufUndWeiter(env, runId);

    expect(ergebnis).toMatchObject({ aktion: "folge_lauf", art: "uebergabe", botId: ideen });
    const auftraege = await baum(env.db, auftrag.rootId);
    const uebergabe = auftraege.find((a) => a.art === "uebergabe");
    expect(uebergabe).toMatchObject({ botId: ideen, zettel: "Sammle Ideen zu Wiesen." });
    // Der Auftrag der Leitung bleibt offen: Die Rückkehr knüpft später an ihn an.
    expect(auftraege.find((a) => a.id === auftrag.id)?.status).toBe("arbeitet");
    expect(env.warteschlange).toHaveLength(1);
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "laufend",
      stabBei: `bot:${ideen}`,
    });
    expect((await env.verify()).ok).toBe(true);
  });

  it("das Mitglied antwortet ohne Zeile: der Stab geht als Rückkehr an seinen Geber", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? sagt("@Ideen: Sammle Ideen zu Wiesen.") : sagt("Wiesen im Mai, Bienen, Heu."),
    );
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");

    const ergebnis = await laufUndWeiter(env, mitgliedsLauf);

    expect(ergebnis).toMatchObject({
      aktion: "folge_lauf",
      art: "rueckkehr",
      botId: faden.leitung,
    });
    const auftraege = await baum(env.db, auftrag.rootId);
    // Der Auftrag des Mitglieds ist mit seinem Schritt erledigt; die Wurzel bleibt offen.
    expect(auftraege.find((a) => a.art === "uebergabe")?.status).toBe("fertig");
    expect(auftraege.find((a) => a.id === auftrag.id)?.status).toBe("arbeitet");
    const rueckkehr = auftraege.find((a) => a.art === "rueckkehr");
    // Die Rückkehr trägt die Entscheidung der Übergabe, die den Zweig geöffnet hat.
    expect(rueckkehr?.actionId).toBe(auftraege.find((a) => a.art === "uebergabe")?.actionId);
    expect(rueckkehr?.botId).toBe(faden.leitung);
    expect(env.warteschlange).toHaveLength(2);
  });

  it("die Leitung an der Wurzel ohne Zeile: der Stab geht an dich, nie wieder an die Leitung", async () => {
    const env = await setup(sagt("Hier ist der Entwurf."));
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");

    const ergebnis = await laufUndWeiter(env, runId);

    expect(ergebnis).toEqual({ aktion: "stab_an_besitzer", grund: "leitung_ohne_zeile" });
    expect(env.warteschlange).toEqual([]);
    expect((await repo.auftraege.get(env.db, auftrag.id))?.status).toBe("wartet_auf_dich");
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "wartet_auf_dich",
      stabBei: "besitzer",
    });
  });

  it("`Fertig:` der Leitung schließt den Baum und den Faden", async () => {
    const env = await setup(sagt("Fertig: Der Entwurf steht."));
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");

    expect(await laufUndWeiter(env, runId)).toEqual({ aktion: "ende", grund: "fertig" });

    expect((await repo.auftraege.get(env.db, auftrag.id))?.status).toBe("fertig");
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "fertig",
      stabBei: "besitzer",
    });
    expect(env.warteschlange).toEqual([]);
  });
});

describe("fadenWeiter: der Folge-Lauf entsteht nur unter allen vier Bedingungen", () => {
  /** Faden bis zum Ende des Mitglieds-Laufs; danach stünde die Rückkehr an die Leitung an. */
  async function bisZurRueckkehr(env: Umgebung): Promise<RunId> {
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");
    expect(await executeRun(mitgliedsLauf, env.deps, never())).toMatchObject({
      status: "succeeded",
    });
    return mitgliedsLauf;
  }

  const script: FakeMotorScript = (_input, turn) =>
    turn === 0 ? sagt("@Ideen: Sammle Ideen zu Wiesen.") : sagt("Wiesen im Mai, Bienen, Heu.");

  it("Not-Aus an: kein Folge-Lauf, der Baum endet", async () => {
    const env = await setup(script);
    const lauf = await bisZurRueckkehr(env);
    await repo.settings.update(env.db, { killSwitch: true });

    expect(await env.weiter(lauf)).toEqual({ aktion: "ende", grund: "not_aus" });

    expect(env.warteschlange).toHaveLength(1);
  });

  it("neue Epoche nach einem Not-Aus: kein Folge-Lauf, auch wenn der Schalter wieder aus ist", async () => {
    const env = await setup(script);
    const lauf = await bisZurRueckkehr(env);
    // Einschalten erhöht die Epoche (Trigger `settings_epoche`); der Baum trägt noch die alte.
    await repo.settings.update(env.db, { killSwitch: true });
    await repo.settings.update(env.db, { killSwitch: false });

    expect(await env.weiter(lauf)).toEqual({ aktion: "nichts", grund: "bedingung_greift_nicht" });

    expect(env.warteschlange).toHaveLength(1);
  });

  it("Wurzel abgebrochen: kein Folge-Lauf", async () => {
    const env = await setup(script);
    const lauf = await bisZurRueckkehr(env);
    const stand = await repo.runs.auftragStand(env.db, lauf);
    if (stand?.auftragRootId == null) throw new Error("keine Wurzel");
    await repo.auftraege.offeneAbbrechen(env.db, {
      grund: "besitzer_uebernimmt",
      rootId: stand.auftragRootId,
    });

    expect(await env.weiter(lauf)).toEqual({ aktion: "ende", grund: "wurzel_abgebrochen" });

    expect(env.warteschlange).toHaveLength(1);
  });

  it("Empfänger angehalten: kein Folge-Lauf, der Stab geht an dich", async () => {
    const env = await setup(script);
    const lauf = await bisZurRueckkehr(env);
    await repo.bots.setPaused(env.db, env.faden.leitung, true);

    expect(await env.weiter(lauf)).toEqual({
      aktion: "stab_an_besitzer",
      grund: "geber_nicht_bereit",
    });

    expect(env.warteschlange).toHaveLength(1);
    expect(await kopf(env.db, env.faden.conversationId)).toEqual({
      stand: "wartet_auf_dich",
      stabBei: "besitzer",
    });
  });
});

describe("fadenWeiter: nach einem Absturz genau ein Folge-Lauf", () => {
  it("ein zweiter Aufruf zur selben Antwort legt keinen zweiten Folge-Lauf an", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen zu Wiesen."));
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");

    const erst = await laufUndWeiter(env, runId);
    // Wie nach einem Absturz des Workers: Derselbe Lauf wird ein zweites Mal fortgesetzt.
    const zweit = await env.weiter(runId);

    expect(erst).toMatchObject({ aktion: "folge_lauf", art: "uebergabe" });
    expect(zweit).toEqual({ aktion: "nichts", grund: "lauf_aktiv" });
    expect(env.warteschlange).toHaveLength(1);
    expect((await baum(env.db, auftrag.rootId)).filter((a) => a.art === "uebergabe")).toHaveLength(
      1,
    );
    // Auch die Belege zeigen genau eine Entscheidung zu dieser Übergabe.
    const belege = await env.receipts();
    const uebergaben = belege.filter(
      (b) => b.body.type === "decision" && b.body.action.type === "auftrag.uebergeben",
    );
    expect(uebergaben).toHaveLength(1);
    expect((await env.verify()).ok).toBe(true);
  });

  it("auch wenn der Folge-Lauf schon durch ist, wird dieselbe Zeile nie zweimal entschieden", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? sagt("@Ideen: Sammle Ideen zu Wiesen.") : sagt("Wiesen im Mai."),
    );
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");
    // Der Lauf des Mitglieds ist fertig; im Baum läuft gerade nichts.
    expect(await executeRun(mitgliedsLauf, env.deps, never())).toMatchObject({
      status: "succeeded",
    });

    // Jetzt noch einmal über die alte Antwort der Leitung – wie ein Aufräumer nach einem Absturz.
    expect(await env.weiter(runId)).toEqual({ aktion: "nichts", grund: "schon_angelegt" });

    expect((await baum(env.db, auftrag.rootId)).filter((a) => a.art === "uebergabe")).toHaveLength(
      1,
    );
    expect(env.warteschlange).toHaveLength(1);
  });

  it("ein Lauf ohne Auftrag (Zwiegespräch) geht den Faden nichts an", async () => {
    const env = await setup(sagt("Hallo."));
    const { runId } = await env.queueMessage("Und im Zwiegespräch?");
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    expect(await env.weiter(runId)).toEqual({
      aktion: "nichts",
      grund: "kein_auftrag_im_faden",
    });
  });
});

describe("fadenWeiter: der ganze Weg", () => {
  it("du → Leitung → Mitglied → Leitung → du", async () => {
    const env = await setup((_input, turn) => {
      if (turn === 0) return sagt("@Ideen: Sammle Ideen zu Wiesen.");
      if (turn === 1) return sagt("Wiesen im Mai, Bienen, Heu.");
      return sagt("Hier ist der Entwurf aus den Ideen.");
    });
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");
    const { auftrag, runId } = await faden.frage("Bitte macht einen Entwurf.");
    if (runId === undefined) throw new Error("kein Lauf");

    await executeRun(runId, env.deps, never());
    await env.weiter(runId);
    await env.arbeite();

    // Drei Läufe: Leitung, Mitglied, Leitung – in dieser Reihenfolge, je einer am Stück.
    const laeufe = await repo.runs.listForConversation(env.db, faden.conversationId);
    expect(laeufe.map((l) => l.botId)).toEqual([faden.leitung, ideen, faden.leitung]);
    expect(laeufe.every((l) => l.status === "succeeded")).toBe(true);

    // Der Baum: Wurzel (Leitung), Übergabe (Mitglied), Rückkehr (Leitung).
    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.map((a) => a.art)).toEqual(["wurzel", "uebergabe", "rueckkehr"]);

    // Am Ende liegt der Stab wieder bei dir, und von selbst läuft nichts weiter.
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "wartet_auf_dich",
      stabBei: "besitzer",
    });
    expect(env.warteschlange).toHaveLength(2);
    expect(await repo.runs.getActive(env.db, faden.conversationId)).toBeUndefined();
    expect((await env.verify()).ok).toBe(true);
  });
});

/** Die Entscheidung des Tors zu einer Zeile einer Antwort (Kennung wie in `fadenWeiter`). */
async function entscheidungZurZeile(db: Database, runId: RunId, zeile: number) {
  const antwort = await repo.messages.antwortZuLauf(db, runId);
  if (antwort === undefined) throw new Error("keine Antwort");
  const beleg = await repo.belege.entscheidungZu(db, await zeilenAktionId(antwort.id, zeile));
  if (beleg === undefined || beleg.body.type !== "decision") return undefined;
  return beleg.body;
}

/** Alle Entscheidungs-Belege einer Art. */
async function entscheidungen(db: Database, type: string) {
  const alle = await repo.belege.listFrom(db, { limit: 1000 });
  return alle.filter((b) => b.body.type === "decision" && b.body.action.type === type);
}

/** Leitung in geraden, Mitglied in ungeraden Runden: so wechseln sich beide ab. */
function abwechselnd(leitung: (runde: number) => string): FakeMotorScript {
  return (_input, turn) =>
    turn % 2 === 0 ? sagt(leitung(turn / 2)) : sagt(`Fassung ${(turn + 1) / 2}.`);
}

describe("fadenWeiter: Rückgabe und Abnahme durch die Leitung", () => {
  it("`Zurück an @Ideen:` gibt dem Mitglied einen Auftrag der Art Rückgabe, danach kommt der Stab zurück", async () => {
    const env = await setup(
      abwechselnd((runde) =>
        runde === 0
          ? "@Ideen: Sammle Ideen zu Wiesen."
          : runde === 1
            ? "Zurück an @Ideen: Bitte kürzer."
            : "Fertig: Die Ideen stehen.",
      ),
    );
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.arbeite();

    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.map((a) => `${a.art}:${a.status}`)).toEqual([
      "wurzel:fertig",
      "uebergabe:fertig",
      "rueckkehr:fertig",
      "rueckgabe:fertig",
      "rueckkehr:fertig",
    ]);
    const rueckgabe = auftraege.find((a) => a.art === "rueckgabe");
    expect(rueckgabe).toMatchObject({
      botId: ideen,
      geber: `bot:${faden.leitung}`,
      zettel: "Bitte kürzer.",
    });
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "fertig",
      stabBei: "besitzer",
    });
    expect((await env.verify()).ok).toBe(true);
  });

  it("Video-Faden: Redaktion → Ideen → Entwurf → Lektorat, je zurück, eine Rückgabe, Fertig", async () => {
    const reihe = [
      "@Ideen: Sammle fünf Blickwinkel. Fertig, wenn: fünf Stichpunkte",
      "Fünf Blickwinkel: Wetter, Tiere, Heu, Blumen, Menschen.",
      "@Entwurf: Schreib das Skript aus den Blickwinkeln.",
      "Skript: Eine Wiese im Mai, drei Minuten lang.",
      "@Lektorat: Prüfe das Skript.",
      "Zu lang für ein Kurzvideo.",
      "Zurück an @Entwurf: Kürze auf eine Minute.",
      "Skript: Eine Wiese im Mai, eine Minute lang.",
      "Fertig: Das Skript steht.",
    ];
    const env = await setup((_input, turn) => sagt(reihe[turn] ?? "Danke."), {
      mitglieder: ["Ideen", "Entwurf", "Lektorat"],
    });
    const { faden } = env;
    const [ideen, entwurf, lektorat] = faden.mitglieder;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.arbeite(20);

    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.map((a) => `${a.art}:${a.status}`)).toEqual([
      "wurzel:fertig",
      "uebergabe:fertig",
      "rueckkehr:fertig",
      "uebergabe:fertig",
      "rueckkehr:fertig",
      "uebergabe:fertig",
      "rueckkehr:fertig",
      "rueckgabe:fertig",
      "rueckkehr:fertig",
    ]);
    expect(
      auftraege.filter((a) => a.art !== "rueckkehr" && a.art !== "wurzel").map((a) => a.botId),
    ).toEqual([ideen, entwurf, lektorat, entwurf]);
    expect(auftraege.find((a) => a.art === "rueckgabe")?.zettel).toBe("Kürze auf eine Minute.");
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "fertig",
      stabBei: "besitzer",
    });
    // Vier Übergaben (eine davon Rückgabe) und eine Meldung, jede erlaubt und mit Beleg.
    const uebergaben = await entscheidungen(env.db, "auftrag.uebergeben");
    expect(uebergaben).toHaveLength(4);
    const meldungen = await entscheidungen(env.db, "auftrag.melden");
    expect(meldungen).toHaveLength(1);
    for (const b of [...uebergaben, ...meldungen]) {
      expect(b.body.type === "decision" && b.body.decision.outcome).toBe("allow");
    }
    expect((await env.verify()).ok).toBe(true);
  });

  // Gegenprobe: den Zweig `g43Verletzt` in `uebergeben` entfernen → der Faden steht auf
  // „wartet_auf_dich“ statt „wartet_auf_abnahme“ → rot.
  it("Rückgabe zweimal, dann wartet die Abnahme auf dich", async () => {
    const env = await setup(
      abwechselnd((runde) =>
        runde === 0 ? "@Ideen: Sammle Ideen zu Wiesen." : "Zurück an @Ideen: Noch nicht gut.",
      ),
    );
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.arbeite(20);

    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.filter((a) => a.art === "uebergabe")).toHaveLength(1);
    expect(auftraege.filter((a) => a.art === "rueckgabe")).toHaveLength(2);
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "wartet_auf_abnahme",
      stabBei: "besitzer",
    });
    // Die dritte Rückgabe wurde abgelehnt, wegen G-43, mit Beleg.
    const abgelehnt = (await entscheidungen(env.db, "auftrag.uebergeben")).filter(
      (b) => b.body.type === "decision" && b.body.decision.outcome === "deny",
    );
    expect(abgelehnt).toHaveLength(1);
    const g43 = abgelehnt[0]?.body.type === "decision" ? abgelehnt[0].body.decision.limits : [];
    expect(g43).toContainEqual(
      expect.objectContaining({ name: "auftraege_je_mitglied", result: "verletzt" }),
    );
    expect((await repo.auftraege.get(env.db, auftrag.id))?.status).toBe("wartet_auf_dich");
  });

  // Gegenprobe: in `zaehleAuftraegeJeMitglied` nur `rueckgabe` zählen → der Faden läuft weiter,
  // bis G-10 greift → rot.
  it("die Leitung schreibt `@Ideen:` statt `Zurück an`: nach dem dritten Auftrag bist du dran", async () => {
    const env = await setup(abwechselnd(() => "@Ideen: Noch einmal, bitte."));
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.arbeite(20);

    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.filter((a) => a.art === "uebergabe")).toHaveLength(3);
    expect(auftraege.filter((a) => a.art === "rueckgabe")).toHaveLength(0);
    expect(await kopf(env.db, faden.conversationId)).toEqual({
      stand: "wartet_auf_abnahme",
      stabBei: "besitzer",
    });
  });
});

describe("Belege je Auftrag und Wurzel", () => {
  // Gegenprobe: in `repo.belege.listPage` die Bedingung für `wurzelId` weglassen → rot, die Liste
  // enthielte auch Belege außerhalb des Baums (Nachrichten, Läufe).
  it("der Filter je Wurzel zeigt die Entscheidungen des ganzen Baums, der je Auftrag nur seine", async () => {
    const env = await setup(
      abwechselnd((runde) =>
        runde === 0
          ? "@Ideen: Sammle Ideen zu Wiesen."
          : runde === 1
            ? "Zurück an @Ideen: Bitte kürzer."
            : "Fertig: Die Ideen stehen.",
      ),
    );
    const { faden } = env;
    const { auftrag, runId } = await faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.arbeite();

    const imBaum = new Set((await baum(env.db, auftrag.rootId)).map((a) => a.id as string));
    const zielVon = (b: { body: unknown }) =>
      (b.body as { action?: { target?: { auftragId?: string } } }).action?.target?.auftragId;

    const alle = (await repo.belege.listPage(env.db, { limit: 200 })).items;
    const jeWurzel = (await repo.belege.listPage(env.db, { wurzelId: auftrag.rootId, limit: 200 }))
      .items;
    expect(jeWurzel.length).toBeGreaterThan(0);
    expect(jeWurzel.length).toBeLessThan(alle.length);
    for (const b of jeWurzel) expect(imBaum.has(zielVon(b) ?? "")).toBe(true);
    // Auch Entscheidungen unter Unter-Aufträgen (die Rückgabe der Leitung im Rückkehr-Auftrag).
    expect(jeWurzel.some((b) => zielVon(b) !== auftrag.rootId)).toBe(true);
    expect(jeWurzel.map((b) => b.body.type === "decision" && b.body.action.type)).toContain(
      "auftrag.melden",
    );

    const jeAuftrag = (
      await repo.belege.listPage(env.db, { auftragId: auftrag.rootId, limit: 200 })
    ).items;
    expect(jeAuftrag.length).toBeGreaterThan(0);
    for (const b of jeAuftrag) expect(zielVon(b)).toBe(auftrag.rootId);
    expect(jeAuftrag.length).toBeLessThan(jeWurzel.length);

    const fremd = await repo.belege.listPage(env.db, { wurzelId: "auf_fremd0000000000000000" });
    expect(fremd.items).toEqual([]);
  });
});

describe("fadenWeiter: jede erkannte Zeile hat genau eine Entscheidung mit Beleg", () => {
  it("die Übergabe trägt eine Entscheidung zur Kennung aus Antwort und Zeile", async () => {
    const env = await setup(sagt("Ich lasse sammeln.", "@Ideen: Sammle Ideen zu Wiesen."));
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    await env.weiter(runId);

    const entscheidung = await entscheidungZurZeile(env.db, runId, 2);
    expect(entscheidung?.action.type).toBe("auftrag.uebergeben");
    expect(entscheidung?.decision.outcome).toBe("allow");
    expect(await entscheidungen(env.db, "auftrag.uebergeben")).toHaveLength(1);
  });

  // Gegenprobe: `melden` überspringen (Fertig ohne Tor) → kein Beleg `auftrag.melden` → rot.
  it("`Fertig:` der Leitung geht als Meldung durchs Tor", async () => {
    const env = await setup(sagt("Fertig: Der Entwurf steht."));
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);

    const entscheidung = await entscheidungZurZeile(env.db, runId, 1);
    expect(entscheidung?.action.type).toBe("auftrag.melden");
    expect(entscheidung?.decision.outcome).toBe("allow");
  });

  it("`Fertig:` eines Mitglieds lässt das Tor nicht zu; der Stab geht an die Leitung zurück", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? sagt("@Ideen: Sammle Ideen.") : sagt("Fertig: Alles erledigt."),
    );
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");

    const ergebnis = await laufUndWeiter(env, mitgliedsLauf);

    // Kein Weg erlaubt einem Mitglied `fertig`; es greift die Rückfall-Regel (fragen), und gefragt
    // wird in dieser Stufe nicht: Die Meldung wirkt nicht.
    const entscheidung = await entscheidungZurZeile(env.db, mitgliedsLauf, 1);
    expect(entscheidung?.action.type).toBe("auftrag.melden");
    expect(entscheidung?.decision.outcome).not.toBe("allow");
    expect(ergebnis).toMatchObject({ aktion: "folge_lauf", art: "rueckkehr" });
    expect((await repo.auftraege.get(env.db, auftrag.id))?.status).toBe("arbeitet");
  });

  // Gegenprobe: verbotene Wege wie bisher ohne Tor als „keine Zeile“ werten → kein Beleg → rot.
  it("`Zurück an` eines Mitglieds: Ablehnung V-40 mit Beleg, kein Auftrag", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? sagt("@Ideen: Sammle Ideen.") : sagt("Zurück an @Lektorat: Mach du."),
    );
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");
    await laufUndWeiter(env, mitgliedsLauf);

    const entscheidung = await entscheidungZurZeile(env.db, mitgliedsLauf, 1);
    expect(entscheidung?.decision.outcome).toBe("deny");
    expect(entscheidung?.decision.preconditions).toContainEqual(
      expect.objectContaining({ name: "uebergabe_weg_erlaubt", result: "verletzt" }),
    );
    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.filter((a) => a.art === "rueckgabe")).toHaveLength(0);
  });

  it("die Leitung gibt an sich selbst: Ablehnung mit Beleg, kein Auftrag", async () => {
    const env = await setup(sagt("@Redaktion: Mach selbst weiter."));
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    expect(await laufUndWeiter(env, runId)).toMatchObject({ aktion: "stab_an_besitzer" });
    expect((await entscheidungZurZeile(env.db, runId, 1))?.decision.outcome).toBe("deny");
    expect(await baum(env.db, auftrag.rootId)).toHaveLength(1);
  });

  // Gegenprobe: die erlaubte Bitte durchs Tor schicken → Beleg und Auftrag → rot.
  it("eine erlaubte Bitte eines Mitglieds legt in dieser Stufe keinen Auftrag an und keinen Beleg", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? sagt("@Ideen: Sammle Ideen.") : sagt("@Lektorat: Lies bitte gegen."),
    );
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    const mitgliedsLauf = env.warteschlange[0];
    if (mitgliedsLauf === undefined) throw new Error("kein Lauf des Mitglieds");

    expect(await laufUndWeiter(env, mitgliedsLauf)).toMatchObject({ art: "rueckkehr" });

    const antwort = await repo.messages.antwortZuLauf(env.db, mitgliedsLauf);
    expect(antwort?.zeilen?.wuensche).toMatchObject([{ art: "bitte" }]);
    expect(await entscheidungZurZeile(env.db, mitgliedsLauf, 1)).toBeUndefined();
    const auftraege = await baum(env.db, auftrag.rootId);
    expect(auftraege.filter((a) => a.art === "bitte")).toHaveLength(0);
  });

  // Gegenprobe: `zusammenarbeit` als festen Wert `leitung_fuehrt` an das Tor geben → allow → rot.
  it("Zusammenarbeit aus: `@Ideen:` der Leitung wird nicht übergeben", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen."));
    await repo.teams.update(env.db, env.faden.teamId, { collaboration: "aus" });
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    expect((await entscheidungZurZeile(env.db, runId, 1))?.decision.outcome).not.toBe("allow");
    expect(await baum(env.db, auftrag.rootId)).toHaveLength(1);
  });

  // Gegenprobe: `untrustedInput` fest auf `false` → allow → rot.
  it("belasteter Faden: `@Ideen:` lehnt das Tor ab (nach fremden Inhalten)", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen."));
    await repo.faeden.belasten(env.db, env.faden.conversationId);
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await laufUndWeiter(env, runId);
    expect((await entscheidungZurZeile(env.db, runId, 1))?.decision.outcome).toBe("deny");
    expect(await baum(env.db, auftrag.rootId)).toHaveLength(1);
  });
});

describe("fadenWeiter: entschieden wird über die gespeicherten Wünsche", () => {
  // Gegenprobe: im Handler nur Wünsche an Namen gelten lassen, die es jetzt noch gibt (wie ein
  // neues Erkennen auf dem Text) → der neue Name passt nicht mehr → keine Übergabe → rot.
  it("ein Mitglied, das zwischen Ende und Handler umbenannt wird, bekommt trotzdem den Auftrag", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen."));
    const [ideen] = env.faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });
    await repo.bots.update(env.db, ideen, { name: "Einfälle" });

    expect(await env.weiter(runId)).toMatchObject({ aktion: "folge_lauf", botId: ideen });
  });

  // Gegenprobe: Grund `length` wie `stop` behandeln → Übergabe → rot.
  it("eine durch die Länge abgeschnittene Antwort gibt nichts weiter", async () => {
    const env = await setup([
      text("@Ideen: Sammle Ideen."),
      { type: "finish", finishReason: "length", usage: { input: 10, output: 5 } },
    ]);
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await executeRun(runId, env.deps, never());
    await env.weiter(runId);

    const antwort = await repo.messages.antwortZuLauf(env.db, runId);
    expect(antwort?.zeilen).toMatchObject({ unklar: true, wuensche: [] });
    expect(await baum(env.db, auftrag.rootId)).toHaveLength(1);
    expect(await entscheidungen(env.db, "auftrag.uebergeben")).toHaveLength(0);
  });
});
