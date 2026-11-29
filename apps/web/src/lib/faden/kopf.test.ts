/**
 * PaiBot – Tests zum Kopf eines Fadens: Stand und Staffelstab kommen aus der Datenbank, die
 * Unterbrechung wird gerechnet. Ein Faden, dessen Lauf gerade erst endete, gilt nicht als
 * unterbrochen; erst nach der Minute, nach der der Worker ihn auch wirklich fortsetzt, steht der
 * feste Hinweis im Kopf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { repo } from "@paibot/db";
import type { RunId } from "@paibot/shared/ids";
import { describe, expect, it } from "vitest";
import { type FadenKopfZustand, UNTERBROCHEN_NACH_MS, UNTERBROCHEN_TEXT } from "./kopf";
import { daten, type Welt, welt } from "./testing";

function kopfDaten(r: Awaited<ReturnType<Welt["kopf"]>>): FadenKopfZustand {
  expect(r.status).toBe(200);
  return (r.body.daten as { faden: FadenKopfZustand }).faden;
}

/**
 * Lässt den Lauf regulär durchlaufen und enden, ohne dass etwas folgt – genau so sieht es aus,
 * wenn der Worker zwischen dem Ende des Laufs und dem Folge-Lauf stirbt.
 *
 * Beide Zeitstempel kommen aus der Uhr der Testumgebung, nicht aus der echten Zeit: Der Kopf
 * vergleicht `finished_at` mit `dienste.uhr.now()`, und die Testuhr steht auf einem festen Tag.
 * Ohne das läge das Ende des Laufs Tage *nach* dem „Jetzt“ der Anfrage und nichts wäre je alt.
 */
async function laufEndetOhneFolge(w: Welt, runId: RunId): Promise<void> {
  const now = w.u.zeit();
  await repo.runs.markRunning(w.db, runId, { now });
  await repo.runs.finish(w.db, runId, { status: "succeeded", finishReason: "stop", now });
}

describe("Kopf eines Fadens", () => {
  it("nennt Ziel, Punkte, Stand und Stab; ohne Faden ist nichts unterbrochen", async () => {
    const w = await welt();
    expect(kopfDaten(await w.kopf())).toEqual({
      id: w.faden,
      ziel: "Schreibe drei Entwürfe.",
      fertigWenn: ["Drei Texte"],
      abnahme: "leitung",
      stand: "wartet_auf_dich",
      stabBei: repo.faeden.STAB_PERSON,
      belastet: false,
      unterbrochen: false,
    });
  });

  // Gegenprobe: in `kopf.ts` `unterbrochen` fest auf `true` → rot; der Kopf meldete eine
  // Unterbrechung, während der Lauf noch in der Warteschlange steht.
  it("ein laufender Faden ist nicht unterbrochen: der Lauf arbeitet noch", async () => {
    const w = await welt();
    const gesendet = daten(await w.senden("Fang bitte an"));
    expect(gesendet.runId).toBeDefined();
    const kopf = kopfDaten(await w.kopf());
    expect(kopf).toMatchObject({ stand: "laufend", stabBei: `bot:${w.lea}` });
    expect(kopf.unterbrochen).toBe(false);
    expect(kopf.hinweis).toBeUndefined();
  });

  // Gegenprobe: `vor: new Date(jetzt.getTime() - UNTERBROCHEN_NACH_MS)` durch `vor: jetzt`
  // ersetzen → rot; ein gerade beendeter Lauf gälte sofort als unterbrochen, obwohl im Worker
  // noch die ganz normale Übergabe läuft.
  it("ein gerade beendeter Lauf gilt noch nicht als unterbrochen", async () => {
    const w = await welt();
    const gesendet = daten(await w.senden("Fang bitte an"));
    await laufEndetOhneFolge(w, gesendet.runId as RunId);

    // Ein paar Sekunden später: Im Worker läuft jetzt die ganz normale Übergabe. Erst wer die
    // volle Minute still ist, hängt wirklich.
    w.u.spaeter(5_000);
    expect(kopfDaten(await w.kopf()).unterbrochen).toBe(false);
    w.u.spaeter(UNTERBROCHEN_NACH_MS - 10_000);
    expect(kopfDaten(await w.kopf()).unterbrochen).toBe(false);
  });

  // Gegenprobe: den Aufruf von `istUnterbrochen` in `kopf.ts` durch `false` ersetzen → rot; der
  // Faden stünde still, ohne dass der Kopf ein Wort darüber verliert.
  it("nach der Minute steht der feste Hinweis im Kopf", async () => {
    const w = await welt();
    const gesendet = daten(await w.senden("Fang bitte an"));
    await laufEndetOhneFolge(w, gesendet.runId as RunId);

    w.u.spaeter(UNTERBROCHEN_NACH_MS + 1000);
    const kopf = kopfDaten(await w.kopf());
    expect(kopf.unterbrochen).toBe(true);
    expect(kopf.hinweis).toBe(UNTERBROCHEN_TEXT);
    // Der Stand bleibt `laufend`: Niemand hat den Stab zurückgegeben, es hängt nur.
    expect(kopf.stand).toBe("laufend");
  });

  it("ein gestoppter Faden gilt nie als unterbrochen, auch nicht nach Stunden", async () => {
    const w = await welt();
    const gesendet = daten(await w.senden("Fang bitte an"));
    await laufEndetOhneFolge(w, gesendet.runId as RunId);
    expect((await w.stoppen()).status).toBe(200);

    w.u.spaeter(3 * 3600_000);
    expect(kopfDaten(await w.kopf())).toMatchObject({
      stand: "abgebrochen",
      stabBei: repo.faeden.STAB_PERSON,
      unterbrochen: false,
    });
  });

  it("eine Unterhaltung ohne Faden hat keinen Kopf, nicht einen leeren", async () => {
    const w = await welt();
    const u = await repo.conversations.create(w.db, { botId: w.fremd, title: "Zwiegespräch" });
    const r = await w.kopf(u.id);
    expect(r.status).toBe(404);
    expect(r.body.fehler?.code).toBe("nicht_gefunden");
  });

  it("der feste Satz nennt dieselbe Minute, nach der der Worker nachholt", () => {
    // Die Web-App darf `@paibot/agents` nicht importieren, also wird die Schwelle hier aus dem
    // Quelltext des Vertrags gelesen. Ändert jemand `RUN_TUNING.staleAfterMs`, wird dieser Test
    // rot – und `UNTERBROCHEN_NACH_MS` wie der Satz müssen mit.
    const vertrag = readFileSync(
      fileURLToPath(new URL("../../../../../packages/agents/src/run/vertrag.ts", import.meta.url)),
      "utf8",
    );
    const treffer = /\n\s*staleAfterMs:\s*([0-9_]+),/.exec(vertrag);
    expect(treffer, "staleAfterMs steht nicht mehr in packages/agents/src/run/vertrag.ts").not.toBe(
      null,
    );
    expect(UNTERBROCHEN_NACH_MS).toBe(Number((treffer?.[1] ?? "").replaceAll("_", "")));
    expect(UNTERBROCHEN_NACH_MS).toBe(60_000);
    expect(UNTERBROCHEN_TEXT).toContain("einer Minute");
  });
});
