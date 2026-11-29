/**
 * PaiBot – Quelltext-Test: Bots, Teams, Entwürfe und Fäden ändert nur der Besitzer-Weg der
 * Web-App, nie der Worker und nie die Lauf-Steuerung. In der Datenbank trennt das die eigene Rolle
 * des Workers (`WORKER_TABLE_RIGHTS`, Test `worker-rolle-postgres.test.ts`). Dieser Test prüft
 * zusätzlich den Quelltext von `apps/worker` und `packages/agents`: kein Tabellen-Objekt dieser
 * sechs Tabellen, und aus ihren Zugriffs-Namensräumen nur, was in `ERLAUBT` steht. Jeder andere
 * Name dort – auch ein künftiger – gilt als verboten, bis jemand ihn mit Begründung aufnimmt. Er
 * fängt auch den Fall ab, dass der Worker übergangsweise mit der App-Rolle läuft
 * (`PAIBOT_ALLOW_PRIVILEGED_DB=1`).
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-22
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WURZEL = fileURLToPath(new URL("../../..", import.meta.url));
const ORDNER = ["apps/worker/src", "packages/agents/src"];

/**
 * Zugriffs-Namensräume dieser sechs Tabellen (`entwuerfe` greift auf `team_entwuerfe` zu). Jeder
 * Name darunter gilt als verboten, solange er nicht in `ERLAUBT` steht – wer eine Schreibfunktion
 * ergänzt, wird also von selbst erfasst, ohne dass jemand diese Liste nachträgt.
 */
const NAMENSRAEUME = [
  "bots",
  "teams",
  "entwuerfe",
  "teamEntwuerfe",
  "teamAnlagen",
  "faeden",
  "faedenPunkte",
];

/**
 * Was der Worker und die Lauf-Steuerung aus diesen Namensräumen benutzen dürfen: Lesen, und als
 * einzige Schreibfunktion `faeden.standSetzen`.
 *
 * **Warum `standSetzen` erlaubt ist:** `stand` und `stab_bei` sind kein Besitzer-Inhalt, sondern
 * der Lauf-Zustand des Fadens – wie `runs` und `auftraege`, die der Worker ebenfalls schreibt. Wer
 * den Stab hat, entscheidet der Verlauf des Fadens; nur wer ihn sieht, entscheidet der Besitzer.
 * Was den Faden als Sache des Besitzers ausmacht (Anlegen, Ziel, „fertig, wenn“, Team, Abnahme,
 * Löschen), bleibt außen vor. Mit jedem weiteren Namen hier muss dieser Absatz wachsen.
 */
const ERLAUBT = new Set([
  "bots.get",
  "bots.listJeTeam",
  "teams.get",
  "faeden.get",
  // Reines Lesen: findet Fäden, deren Lauf endete, ohne dass etwas folgte (Nachholen nach Absturz).
  "faeden.unterbrochene",
  "faeden.standSetzen",
  // Reine Konstante (`"besitzer"`), kein Zugriff auf die Tabelle.
  "faeden.STAB_PERSON",
]);
/** Tabellen-Objekte, die der Worker und die Lauf-Steuerung nie ansprechen. */
const TABELLEN = ["bots", "teams", "teamEntwuerfe", "teamAnlagen", "faeden", "faedenPunkte"];
/** Namen derselben Tabellen in der Datenbank (für rohes SQL). */
const SQL_TABELLEN = "bots|teams|team_entwuerfe|team_anlagen|faeden|faden_punkte";

function quelltexte(ordner: string): { datei: string; text: string }[] {
  const liste: { datei: string; text: string }[] = [];
  const voll = path.join(WURZEL, ordner);
  if (!existsSync(voll)) return liste;
  const gehe = (pfad: string) => {
    for (const eintrag of readdirSync(pfad)) {
      if (["node_modules", "dist", ".next", "testdaten", "testing"].includes(eintrag)) continue;
      const p = path.join(pfad, eintrag);
      if (statSync(p).isDirectory()) gehe(p);
      else if (/\.(ts|tsx|mts|mjs)$/.test(eintrag) && !/\.test\.(ts|tsx)$/.test(eintrag)) {
        liste.push({ datei: path.relative(WURZEL, p), text: readFileSync(p, "utf8") });
      }
    }
  };
  gehe(voll);
  return liste;
}

/** Text ohne Kommentare, damit Erklärungen nicht als Code zählen. */
const ohneKommentare = (t: string) =>
  t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Fundstellen im Text: Aufrufe von `repo.<funktion>` und Importe der Tabellen-Objekte. */
function verbotenes(text: string): string[] {
  const code = ohneKommentare(text);
  const funde: string[] = [];
  const namensraum = new RegExp(`\\brepo\\.(${NAMENSRAEUME.join("|")})\\b(?:\\.(\\w+))?`, "g");
  for (const treffer of code.matchAll(namensraum)) {
    const raum = treffer[1];
    if (raum === undefined) continue;
    const funktion = treffer[2];
    const name = funktion === undefined ? raum : `${raum}.${funktion}`;
    if (funktion !== undefined && ERLAUBT.has(name)) continue;
    if (!funde.includes(`repo.${name}`)) funde.push(`repo.${name}`);
  }
  // Rohes SQL (db.execute(sql…), Zeichenketten) und Drizzle-Aufrufe, die diese Tabellen ändern.
  const roh = new RegExp(
    `\\b(?:update|insert\\s+into|delete\\s+from)\\s+(?:"?public"?\\.)?"?(?:${SQL_TABELLEN})"?(?![\\w])`,
    "i",
  );
  const treffer = roh.exec(code);
  if (treffer) funde.push(`SQL: ${treffer[0].trim()}`);
  const drizzle = new RegExp(
    `\\.(?:update|insert|delete)\\(\\s*(?:${TABELLEN.join("|")})\\s*\\)`,
  ).exec(code);
  if (drizzle) funde.push(`Drizzle: ${drizzle[0]}`);
  // Wertimporte aus dem Unterpfad der Zugriffsfunktionen: dort gibt es keinen `repo`-Namensraum.
  if (/import\s+(?!type\s)[^;]*?from\s*"@paibot\/db\/repo"/.test(code)) {
    funde.push("Import @paibot/db/repo");
  }
  for (const imp of code.matchAll(
    /import\s*(type\s*)?\{([^}]*)\}\s*from\s*"@paibot\/db(?:\/schema)?"/g,
  )) {
    if (imp[1]) continue;
    for (const teil of (imp[2] as string).split(",")) {
      const t = teil.trim();
      if (t.startsWith("type ")) continue;
      const name = (t.split(/\s+as\s+/)[0] ?? "").trim();
      if (TABELLEN.includes(name)) funde.push(`Tabelle ${name}`);
    }
  }
  return funde;
}

describe("Bots, Teams, Entwürfe und Fäden: nur der Besitzer-Weg schreibt", () => {
  it("apps/worker und packages/agents rufen keine Schreibfunktion und kein Tabellen-Objekt auf", () => {
    const fehler: string[] = [];
    let gelesen = 0;
    for (const ordner of ORDNER) {
      for (const { datei, text } of quelltexte(ordner)) {
        gelesen += 1;
        const funde = verbotenes(text);
        if (funde.length > 0) fehler.push(`${datei}: ${funde.join(", ")}`);
      }
    }
    expect(gelesen).toBeGreaterThan(20);
    expect(fehler).toEqual([]);
  });

  // Gegenprobe: das Muster erkennt jede der verbotenen Formen (sonst bliebe der Test blind).
  it("erkennt Schreibfunktionen, Tabellen-Objekte und ignoriert Kommentare und Lesen", () => {
    expect(verbotenes("await repo.bots.remove(db, id);")).toEqual(["repo.bots.remove"]);
    expect(verbotenes("await repo.bots.create(db, x);")).toEqual(["repo.bots.create"]);
    expect(verbotenes("await repo.entwuerfe.anwenden(db, e);")).toEqual([
      "repo.entwuerfe.anwenden",
    ]);
    expect(verbotenes("await repo.teams.create(db, x);")).toEqual(["repo.teams.create"]);
    expect(verbotenes("repo.faeden.insert(tx, k)")).toEqual(["repo.faeden.insert"]);
    // Ein Name, den niemand aufgenommen hat, ist verboten – auch ein lesend klingender.
    expect(verbotenes("await repo.teams.mitglieder(db, id);")).toEqual(["repo.teams.mitglieder"]);
    expect(verbotenes("await repo.faeden.belasten(db, id);")).toEqual(["repo.faeden.belasten"]);
    // Der Namensraum ohne Namen dahinter bleibt verboten: so ließe sich die Liste umgehen.
    expect(verbotenes("const f = repo.faeden; await f.anlegen(db, x);")).toEqual(["repo.faeden"]);
    expect(verbotenes('import { teams } from "@paibot/db";')).toEqual(["Tabelle teams"]);
    expect(verbotenes('import { bots as b, repo } from "@paibot/db";')).toEqual(["Tabelle bots"]);
    expect(verbotenes("// repo.bots.remove(db, id)\n/* repo.teams.x */ const a = 1;")).toEqual([]);
    expect(verbotenes("const bot = await repo.bots.get(tx, id);")).toEqual([]);
    expect(verbotenes('import type { bots } from "@paibot/db";')).toEqual([]);
    expect(verbotenes("await repo.bots.setPaused(db, id, true);")).toEqual(["repo.bots.setPaused"]);
    expect(verbotenes("repo.faedenPunkte.insert(tx, p)")).toEqual(["repo.faedenPunkte.insert"]);
    expect(verbotenes("await db.execute(sql`update bots set paused = true`);")).toEqual([
      "SQL: update bots",
    ]);
    expect(verbotenes('await sql`insert into "public"."faden_punkte" (x) values (1)`')).toEqual([
      'SQL: insert into "public"."faden_punkte"',
    ]);
    expect(verbotenes("await db.delete(teams)")).toEqual(["Drizzle: .delete(teams)"]);
    expect(verbotenes('import { setPaused } from "@paibot/db/repo";')).toEqual([
      "Import @paibot/db/repo",
    ]);
    expect(verbotenes('import { teamAnlagen } from "@paibot/db/schema";')).toEqual([
      "Tabelle teamAnlagen",
    ]);
    // Lesen bleibt erlaubt, auch die Wörter in anderem Zusammenhang.
    expect(verbotenes("const k = await repo.faeden.get(db, id);")).toEqual([]);
    expect(verbotenes("const t = await repo.teams.get(db, id);")).toEqual([]);
    expect(verbotenes("stabBei: repo.faeden.STAB_PERSON,")).toEqual([]);
    // Stand und Stab sind Lauf-Zustand, kein Besitzer-Inhalt – siehe `ERLAUBT`.
    expect(verbotenes('repo.faeden.standSetzen(tx, id, { stand: "laufend" })')).toEqual([]);
    expect(verbotenes("select * from bots where id = 1")).toEqual([]);
    expect(verbotenes('import type { Bot } from "@paibot/db/repo";')).toEqual([]);
    expect(verbotenes("// update bots set x = 1")).toEqual([]);
  });
});
