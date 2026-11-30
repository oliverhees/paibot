/**
 * PaiBot – prüft die Seiten „Bots und Teams“, Steckbrief und Team verwalten in einem echten
 * Browser (Playwright, Chromium), gegen eine laufende App mit Datenbank.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

// Prüft die echten Seiten (nicht die Vorschau `/_komponenten/teams`, dafür `pnpm teams:browser`):
//
//   pnpm doku:app -- pnpm bots:browser
//
// Was geprüft wird (jede Zeile ein Fall, am Ende die Zahl der Fehler; Exit 1 bei einem Fehler):
//   - „Bots und Teams“ steht im Menü der Seitenleiste und führt auf `/teams`
//   - ein Team und ein zweiter Bot lassen sich über die Formulare anlegen; die Seite zeigt sie
//   - der Bot taucht in der Seitenleiste auf und nach dem Zuordnen unter seinem Team
//   - der Steckbrief zeigt den Bot aus der Adresse, nicht den Standard-Bot
//   - Pausieren setzt den Hinweis; im Chat des Bots ist die Eingabe gesperrt; Fortsetzen hebt es auf
//   - die Seitenleiste behält eine Unterhaltung nach dem Senden und dem Umbenennen, unter ihrem
//     Bot und ohne Neuladen
//   - Löschen fragt zurück: Abbrechen löscht nichts, Löschen führt zurück auf `/teams`
//   - „Team verwalten“: der Hinweis ohne Tagesbudget steht am Schalter „Zusammenarbeit“
//   - ein gescheitertes Speichern (leerer Name) zeigt den Fehler und nie „Gespeichert.“
//   - eine Leitung aus dem Team lässt sich speichern (dass der Server eine Leitung ablehnt, die
//     nicht zum Team gehört, prüft `apps/web/src/lib/teams/verwaltung.test.ts`; die Seite bietet
//     in der Auswahl nur Mitglieder an, dieser Fall ist über den Browser nicht erreichbar)
//   - der Haupt-Assistent hat keinen Knopf zum Löschen
//   - am Handy (390 Pixel) gibt es auf allen drei Seiten keinen waagerechten Balken
//   - „Team aus Vorlage“ mit offener Vorschau scrollt wirklich – mit Mausrad, mit Touchpad (viele
//     kleine Schübe) und mit der Tastatur (Tabulator in den Bereich, dann Bild ab und Leertaste) –
//     und der Knopf „Team anlegen“ liegt danach ganz im Bild, ist nicht verdeckt und lässt sich
//     klicken, bei 1440x900, 1630x1000, 1857x1000 und 390x844
//   - auf derselben Seite hat die Überschrift der Vorschau oben Abstand zur Kopfzeile
//   - keine Seite antwortet mit einem Fehler-Status (Aufrufe von /api/ ausgenommen)
//   - keine Fehler aus dem Skript der Seite, keine Meldung der Content-Security-Policy

import { createRequire } from "node:module";
import { laufDatei, leseLauf } from "./doku/lauf.mjs";
import { geraetAlsKeks, stelleHer } from "./doku-beispieldaten.mjs";

const LAUF = laufDatei();
if (leseLauf(LAUF) === undefined) {
  console.error(
    "Keine Lauf-Datei gefunden. Erst `pnpm doku:app` starten (oder `pnpm doku:app -- pnpm bots:browser`).",
  );
  process.exit(1);
}

async function playwright() {
  try {
    return await import("playwright");
  } catch {
    return createRequire(import.meta.url)("playwright");
  }
}

let fehler = 0;
function pruefe(name, ok, detail = "") {
  if (ok) console.log(`ok     ${name}`);
  else {
    fehler += 1;
    console.log(`FEHLER ${name}${detail ? `: ${detail}` : ""}`);
  }
}

const ergebnis = await stelleHer("mit-beispieldaten", LAUF);
for (const m of ergebnis.meldungen) console.log(`       ${m}`);
const lauf = ergebnis.lauf;

const TEAM = "Content";
const BOT = "Mila";
const AUFGABE = "Sammelt Themen und schreibt Stichpunkte.";

/** Kennung des Standard-Bots, wie `GET /api/bots` sie nennt (`standardBotId`). */
async function standardBotId(seite, basis) {
  const antwort = await seite.request.get(`${basis}/api/bots`);
  if (!antwort.ok()) throw new Error(`GET /api/bots antwortet ${antwort.status()}`);
  const daten = await antwort.json();
  const id = daten?.daten?.standardBotId;
  if (typeof id !== "string") throw new Error("GET /api/bots nennt keinen Standard-Bot");
  return id;
}

/**
 * Scrollt wie ein Mensch: Mausrad über der Arbeitsfläche, bis sich nichts mehr bewegt.
 *
 * Absichtlich **nicht** `scrollIntoViewIfNeeded`: Das verschiebt auch einen Bereich mit
 * `overflow: hidden`, den kein Mensch bewegen kann – damit wäre der Fehler unsichtbar geblieben.
 */
async function radBisAnsEnde(seite, hoehe) {
  const kasten = await seite.locator("main").boundingBox();
  if (kasten) await seite.mouse.move(kasten.x + kasten.width / 2, kasten.y + kasten.height / 2);
  for (let i = 0; i < 25; i += 1) {
    await seite.mouse.wheel(0, Math.max(300, Math.round(hoehe * 0.8)));
    await seite.waitForTimeout(90);
  }
  await seite.waitForTimeout(300);
}

/**
 * Scrollt wie ein Touchpad: viele kleine Schübe statt weniger großer. Eigener Fall, weil ein Bereich
 * mit `overscroll-behavior` oder einem Elternteil, der die Schübe schluckt, auf kleine Wege anders
 * reagieren kann als auf große.
 */
async function touchpadBisAnsEnde(seite, hoehe) {
  const kasten = await seite.locator("main").boundingBox();
  if (kasten) await seite.mouse.move(kasten.x + kasten.width / 2, kasten.y + kasten.height / 2);
  const schuebe = Math.ceil((hoehe * 25 * 0.8) / 40);
  for (let i = 0; i < schuebe; i += 1) {
    await seite.mouse.wheel(0, 40);
    await seite.waitForTimeout(8);
  }
  await seite.waitForTimeout(300);
}

/**
 * Scrollt mit der Tastatur, den Weg eines Menschen: mit der Tabulatortaste bis in den Scroll-Bereich
 * (`ScrollBereich` wird fokussierbar, sobald sein Inhalt überläuft) und dann „Bild ab“ und Leertaste.
 * Scheitert das Erreichen per Tabulator, meldet der Helfer es – dann ist die Seite für die Tastatur
 * tot, auch wenn das Mausrad funktioniert.
 */
async function tastaturBisAnsEnde(seite, bereich) {
  if ((await bereich.count()) !== 1) return { erreicht: false };
  await seite.locator("body").click({ position: { x: 2, y: 2 } });
  let drin = false;
  for (let i = 0; i < 40 && !drin; i += 1) {
    await seite.keyboard.press("Tab");
    drin = await bereich.evaluate((el) => el === document.activeElement);
  }
  if (!drin) return { erreicht: false };
  for (let i = 0; i < 30; i += 1) {
    await seite.keyboard.press(i % 2 === 0 ? "PageDown" : "Space");
    await seite.waitForTimeout(60);
  }
  await seite.waitForTimeout(300);
  return { erreicht: true };
}

/**
 * Setzt den Scroll-Bereich zurück an den Anfang, damit jeder Weg bei Null beginnt. Fehlt der
 * Bereich (Gegenprobe: Seite ohne eigenen `ScrollBereich`), ist nichts zurückzusetzen – die Fälle
 * danach werden von selbst rot, statt hier in eine Zeitüberschreitung zu laufen.
 */
async function anDenAnfang(seite, bereich) {
  if ((await bereich.count()) === 1) {
    await bereich.evaluate((el) => {
      el.scrollTop = 0;
    });
  }
  await seite.waitForTimeout(200);
}

/**
 * Abstand zwischen der Unterkante der Kopfzeile und der Oberkante der Überschrift der Vorschau.
 * Auf Olivers Bild vom 29.11.2026 klebte die Überschrift ohne Abstand an der Kopfzeile: Das war der
 * Stand vor dem Fix, in dem die Seite keinen eigenen Innenabstand hatte.
 */
async function abstandUeberschrift(seite) {
  return await seite.evaluate(() => {
    // Die Kopfzeile des Rahmens ist das `header`, das nicht im Inhalt liegt; die Vorschau bringt
    // ihr eigenes `header` mit.
    const kopf = Array.from(document.querySelectorAll("header")).find(
      (h) => h.closest("main") === null,
    );
    const titel = document.querySelector("[data-baustein='entwurf'] h1");
    if (kopf === undefined || titel === null) return null;
    return Math.round(titel.getBoundingClientRect().top - kopf.getBoundingClientRect().bottom);
  });
}

/**
 * Liegt der Knopf ganz im Bild und ist er dort auch wirklich anklickbar (nichts liegt darüber)?
 * `text` ist der Anfang der Aufschrift, die unter dem Mittelpunkt stehen muss.
 */
async function greifbar(seite, knopf, breite, hoehe, text) {
  const k = await knopf.boundingBox();
  if (k === null) return { ok: false, detail: "kein Kasten" };
  const imBild = k.x >= 0 && k.y >= 0 && k.x + k.width <= breite + 1 && k.y + k.height <= hoehe + 1;
  const obenauf = await seite.evaluate(
    ({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return el === null ? "nichts" : (el.closest("button")?.textContent ?? el.tagName).trim();
    },
    { x: Math.round(k.x + k.width / 2), y: Math.round(k.y + k.height / 2) },
  );
  return {
    ok: imBild && obenauf.includes(text),
    detail: `${JSON.stringify(k)} im Bild ${breite}x${hoehe}: ${imBild}; obenauf: ${obenauf}`,
  };
}

/**
 * Ruft die Schnittstelle aus der Seite heraus auf, mit demselben Prüfzeichen wie `apiFetch`. Nur
 * für das Herstellen eines Standes, den die Oberfläche (noch) nicht selbst herstellt – geprüft
 * wird immer über die Oberfläche.
 */
async function api(seite, methode, pfad, koerper) {
  return await seite.evaluate(
    async ({ methode, pfad, koerper }) => {
      const kopf = { accept: "application/json" };
      const meta = document.querySelector('meta[name="pb-pruefzeichen"]');
      if (meta?.content) kopf["X-Pb-Pruefzeichen"] = meta.content;
      if (koerper !== undefined) kopf["content-type"] = "application/json";
      const antwort = await fetch(pfad, {
        method: methode,
        headers: kopf,
        credentials: "same-origin",
        ...(koerper === undefined ? {} : { body: JSON.stringify(koerper) }),
      });
      return { status: antwort.status, koerper: await antwort.json() };
    },
    { methode, pfad, koerper },
  );
}

/** Breiten der Seite: Gibt es einen waagerechten Balken? */
async function breiten(seite) {
  return await seite.evaluate(() => ({
    fenster: window.innerWidth,
    dokument: document.documentElement.scrollWidth,
    haupt: Array.from(document.querySelectorAll("main, [role='main'], main *")).reduce(
      (m, e) => Math.max(m, e.getBoundingClientRect().right),
      0,
    ),
  }));
}

const pw = await playwright();
const { chromium } = pw.chromium ? pw : pw.default;
/*
 * `PAIBOT_BROWSER_SICHTBAR=1` startet ein echtes, sichtbares Chrome statt des Kopflos-Modus. Der
 * Fehlerbericht vom 29.11.2026 kam aus dem sichtbaren Chrome am Schreibtisch, und der Kopflos-Modus
 * rendert nicht in allem gleich (eigener Compositor, keine echten Balken). Wer einen gemeldeten
 * Layout-Fehler nachstellt, nimmt deshalb diesen Weg; auf einem Rechner ohne Bildschirm mit
 * `xvfb-run -a -s "-screen 0 1920x1200x24" pnpm bots:browser`.
 */
// biome-ignore lint/suspicious/noUndeclaredEnvVars: nur für dieses Skript, kein Turborepo-Task
const SICHTBAR = process.env.PAIBOT_BROWSER_SICHTBAR === "1";
const browser = await chromium.launch(SICHTBAR ? { headless: false } : {});
try {
  const context = await browser.newContext({
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    viewport: { width: 1440, height: 900 },
  });
  const geraet = geraetAlsKeks(lauf);
  if (geraet) await context.addCookies([geraet]);
  const seite = await context.newPage();
  const skriptFehler = [];
  const cspMeldungen = [];
  // Eine Seite dieser App darf nie mit einem Fehler-Status antworten. Abgelehnte Aufrufe der
  // Schnittstelle (`/api/...`) gehören dagegen zum Spiel und bleiben hier draußen.
  const seitenFehler = [];
  seite.on("pageerror", (e) => skriptFehler.push(String(e)));
  seite.on("response", (a) => {
    const pfad = new URL(a.url()).pathname;
    if (a.status() >= 400 && !pfad.startsWith("/api/")) {
      seitenFehler.push(`${a.status()} ${a.request().method()} ${pfad}`);
    }
  });
  seite.on("console", (m) => {
    if (/Content Security Policy|Refused to/iu.test(m.text())) cspMeldungen.push(m.text());
  });

  await seite.goto(`${lauf.url}/anmelden`, { waitUntil: "load" });
  await seite.getByLabel("Passwort", { exact: true }).fill(lauf.passwort);
  await seite.getByRole("button", { name: "Anmelden", exact: true }).click();
  await seite.waitForURL(`${lauf.url}/`, { timeout: 15_000 });

  // 1. Der Weg in die Seite führt über das Menü, nicht über eine getippte Adresse.
  const menueLink = seite.getByRole("link", { name: "Bots und Teams", exact: true }).first();
  pruefe("Seitenleiste: „Bots und Teams“ steht im Menü", (await menueLink.count()) === 1);
  await menueLink.click();
  await seite.waitForURL(`${lauf.url}/teams`, { timeout: 15_000 });
  await seite.waitForSelector("main");
  pruefe(
    "frische Installation: noch kein Team",
    ((await seite.locator("main").textContent()) ?? "").includes("Noch kein Team"),
  );

  // 2. Team und zweiter Bot über die Formulare.
  await seite.getByLabel("Name des Teams").fill(TEAM);
  await seite.getByRole("button", { name: "Team anlegen", exact: true }).click();
  await seite.getByText(TEAM, { exact: false }).first().waitFor({ timeout: 15_000 });
  pruefe(
    "Team anlegen: das Team steht in der Liste",
    (await seite.locator("main").getByRole("link", { name: "Verwalten" }).count()) === 1,
  );

  await seite.getByLabel("Name des Bots").fill(BOT);
  await seite.getByLabel("Aufgabe in einem Satz").fill(AUFGABE);
  await seite.getByRole("button", { name: "Bot anlegen", exact: true }).click();
  const botLink = seite.getByRole("link", { name: `Bot ${BOT} öffnen` });
  await botLink.waitFor({ timeout: 15_000 });
  pruefe("Bot anlegen: der zweite Bot steht unter „Bots“", (await botLink.count()) === 1);
  pruefe(
    "Seitenleiste: der zweite Bot taucht auf",
    ((await seite.locator("nav, aside").first().textContent()) ?? "").includes(BOT),
  );

  // 3. Steckbrief: der Bot aus der Adresse, nicht der Standard-Bot.
  await botLink.click();
  await seite.waitForURL(/\/bot\/bot_/u, { timeout: 15_000 });
  const steckbriefAdresse = seite.url();
  await seite.waitForSelector("main");
  const steckbrief = (await seite.locator("main").textContent()) ?? "";
  pruefe("Steckbrief: zeigt den Bot aus der Adresse", steckbrief.includes(AUFGABE));
  pruefe(
    "Steckbrief: Knöpfe für Pause und Löschen sind da",
    (await seite.getByRole("button", { name: "Pausieren", exact: true }).count()) === 1 &&
      (await seite.getByRole("button", { name: "Löschen …", exact: true }).count()) === 1,
  );

  // 4. Team zuordnen.
  await seite.getByLabel(`Team von ${BOT} wählen`).selectOption({ label: TEAM });
  await seite.getByText(TEAM, { exact: false }).first().waitFor({ timeout: 15_000 });
  await seite.waitForTimeout(500);
  pruefe(
    "Team zuordnen: der Bot steht in der Seitenleiste unter seinem Team",
    ((await seite.locator("nav, aside").first().textContent()) ?? "").includes(TEAM),
  );

  // 5. Pausieren: Hinweis im Steckbrief, Eingabe im Chat gesperrt.
  await seite.getByRole("button", { name: "Pausieren", exact: true }).click();
  await seite.getByRole("button", { name: "Fortsetzen", exact: true }).waitFor({ timeout: 15_000 });
  pruefe(
    "Pausieren: der Steckbrief nennt die Pause",
    ((await seite.locator("main").textContent()) ?? "").includes("pausiert"),
  );
  const botId = steckbriefAdresse.split("/bot/")[1];
  await seite.goto(`${lauf.url}/?bot=${botId}`, { waitUntil: "load" });
  await seite.waitForSelector("main");
  await seite.waitForTimeout(500);
  const hinweis = seite.locator("[data-baustein='bot-pausiert']");
  pruefe("Chat: der Hinweis auf die Pause steht über der Eingabe", (await hinweis.count()) === 1);
  const eingabe = seite.locator("main textarea").first();
  pruefe(
    "Chat: die Eingabe ist gesperrt, solange der Bot pausiert",
    (await eingabe.count()) === 0 || (await eingabe.isDisabled()),
  );

  await seite.goto(steckbriefAdresse, { waitUntil: "load" });
  await seite.getByRole("button", { name: "Fortsetzen", exact: true }).click();
  await seite.getByRole("button", { name: "Pausieren", exact: true }).waitFor({ timeout: 15_000 });
  pruefe("Fortsetzen: der Knopf heißt wieder „Pausieren“", true);

  // 6. Team verwalten: Hinweis ohne Tagesbudget, Leitung muss Mitglied sein.
  await seite.goto(`${lauf.url}/teams`, { waitUntil: "load" });
  await seite.getByRole("link", { name: "Verwalten" }).first().click();
  await seite.waitForURL(/\/teams\/tea_/u, { timeout: 15_000 });
  await seite.waitForSelector("main");
  const teamAdresse = seite.url();
  pruefe(
    "Team verwalten: der Hinweis ohne Tagesbudget steht am Schalter „Zusammenarbeit“",
    (await seite.locator("[data-baustein='zusammenarbeit-hinweis']").count()) === 1,
  );
  pruefe(
    "Team verwalten: der Hinweis steht innerhalb von „Zusammenarbeit“",
    (await seite.locator("fieldset:has([data-baustein='zusammenarbeit-hinweis'])").count()) === 1,
  );
  pruefe(
    "Team verwalten: „Team löschen …“ ist da",
    (await seite.getByRole("button", { name: "Team löschen …", exact: true }).count()) === 1,
  );

  // Gescheitertes Speichern ist kein Erfolg: ein leerer Name wird abgelehnt, und dann steht die
  // Fehlermeldung da – nicht „Gespeichert.“. Gegenprobe: in `packages/ui/src/teams/Verwaltung.tsx`
  // das `try`/`catch` um `onSpeichern` entfernen (oder in `TeamSeite.tsx` den Fehler wieder mit
  // `.catch(() => undefined)` schlucken) → dieser Fall wird rot.
  const nameFeld = seite.getByLabel("Name", { exact: true });
  await nameFeld.fill("");
  await seite.getByRole("button", { name: "Speichern", exact: true }).click();
  await seite.locator("[data-baustein='team-fehler']").waitFor({ timeout: 15_000 });
  await seite.waitForTimeout(300);
  pruefe(
    "Speichern gescheitert: Fehler sichtbar und kein „Gespeichert.“",
    (await seite.getByText("Gespeichert.").count()) === 0,
  );
  pruefe(
    "Speichern gescheitert: der Name in der Datenbank bleibt, wie er war",
    ((await seite.locator("main h1").textContent()) ?? "") === TEAM,
  );

  // Leitung setzen: der Bot ist Mitglied, das geht – und jetzt kommt die Bestätigung.
  await nameFeld.fill(TEAM);
  await seite.getByLabel("Leitung", { exact: true }).selectOption({ label: BOT });
  await seite.getByRole("button", { name: "Speichern", exact: true }).click();
  await seite.getByText("Gespeichert.").waitFor({ timeout: 15_000 });
  pruefe("Leitung setzen: ein Mitglied lässt sich als Leitung speichern", true);
  pruefe(
    "Speichern gelungen: die Fehlermeldung ist weg",
    (await seite.locator("[data-baustein='team-fehler']").count()) === 0,
  );

  // 7. Der Haupt-Assistent hat keinen Knopf zum Löschen (seine Seite in der Leiste ist `/bot`;
  // den Steckbrief gibt es trotzdem, und auch dort löscht ihn niemand).
  const hauptId = await standardBotId(seite, lauf.url);
  await seite.goto(`${lauf.url}/bot/${hauptId}`, { waitUntil: "load" });
  await seite.waitForSelector("main");
  pruefe(
    "Haupt-Assistent: kein Knopf „Löschen …“, sondern der Satz, dass er bleibt",
    (await seite.getByRole("button", { name: "Löschen …", exact: true }).count()) === 0 &&
      ((await seite.locator("main").textContent()) ?? "").includes("Er bleibt"),
  );

  // 8. Löschen fragt zurück.
  await seite.goto(steckbriefAdresse, { waitUntil: "load" });
  await seite.getByRole("button", { name: "Löschen …", exact: true }).click();
  await seite.getByText("Seine Belege bleiben erhalten.").waitFor({ timeout: 15_000 });
  await seite.getByRole("button", { name: "Abbrechen", exact: true }).click();
  await seite.waitForTimeout(300);
  pruefe(
    "Löschen: „Abbrechen“ löscht nichts",
    seite.url() === steckbriefAdresse &&
      ((await seite.locator("main").textContent()) ?? "").includes(AUFGABE),
  );

  // 9. Handy: kein waagerechter Balken auf allen drei Seiten.
  await seite.setViewportSize({ width: 390, height: 844 });
  for (const [name, adresse] of [
    ["Bots und Teams", `${lauf.url}/teams`],
    ["Steckbrief", steckbriefAdresse],
    ["Team verwalten", teamAdresse],
  ]) {
    await seite.goto(adresse, { waitUntil: "load" });
    await seite.waitForSelector("main");
    await seite.waitForTimeout(400);
    const b = await breiten(seite);
    pruefe(
      `Handy: kein waagerechter Balken auf „${name}“`,
      b.dokument <= b.fenster && b.haupt <= b.fenster + 1,
      JSON.stringify(b),
    );
  }

  // 10. Löschen führt zurück auf „Bots und Teams“, und der Bot ist weg.
  await seite.setViewportSize({ width: 1440, height: 900 });
  await seite.goto(steckbriefAdresse, { waitUntil: "load" });
  await seite.getByRole("button", { name: "Löschen …", exact: true }).click();
  await seite.getByRole("button", { name: "Löschen", exact: true }).click();
  await seite.waitForURL(`${lauf.url}/teams`, { timeout: 15_000 });
  await seite.waitForSelector("main");
  await seite.waitForTimeout(500);
  pruefe(
    "Löschen: zurück auf „Bots und Teams“, der Bot ist weg",
    !((await seite.locator("main").textContent()) ?? "").includes(AUFGABE),
  );
  pruefe(
    "Löschen: das Team bleibt, jetzt ohne Leitung",
    ((await seite.locator("main").textContent()) ?? "").includes(TEAM),
  );

  // 11. Die Seitenleiste behält die Unterhaltung – nach dem Senden und nach dem Umbenennen, ohne
  // Neuladen und unter ihrem Bot. Gegenprobe zum Befund „Unterhaltung verschwindet nach dem Senden
  // oder Umbenennen aus der Seitenleiste“: in `apps/web/src/app/(app)/chat/ChatSeite.tsx` an einem
  // der drei Aufrufe von `unterhaltungMerken` die `botId` auf `undefined` setzen (weglassen
  // verbietet der Typecheck, siehe `UnterhaltungUpdate`) → diese zwei Fälle werden rot.
  // Hier mit dem Haupt-Assistenten, weil der zweite Bot oben gelöscht wurde; die Zuordnung läuft
  // für jeden Bot über dieselbe Stelle. Dass sie pro Bot stimmt, prüft
  // `apps/web/src/lib/chat/seitenleiste.test.ts`.
  const paiNav = () => seite.locator('nav[aria-label="Unterhaltungen von Pai"]');
  await seite.goto(`${lauf.url}/`, { waitUntil: "load" });
  const feld = seite.locator("main textarea").first();
  await feld.waitFor({ timeout: 15_000 });
  await feld.fill("Was steht heute an?");
  await seite.getByRole("button", { name: "Senden", exact: true }).click();
  await seite.waitForURL(/\/chat\//u, { timeout: 30_000 });
  await seite.waitForTimeout(1500);
  // Die offene Unterhaltung ist die Seite, auf der wir stehen: Ihre Zeile trägt `aria-current`
  // – und zwar in der Liste von Pai, nicht irgendwo sonst.
  pruefe(
    "Seitenleiste: die neue Unterhaltung steht unter ihrem Bot, ohne Neuladen",
    (await paiNav().locator('a[aria-current="page"]').count()) === 1,
    `Zeilen in der Liste von Pai: ${await paiNav().getByRole("link").count()}`,
  );

  const NEUER_TITEL = "Themen für Montag";
  await seite.getByRole("button", { name: "Weitere Aktionen", exact: true }).first().click();
  await seite.getByRole("menuitem", { name: "Umbenennen", exact: true }).click();
  await seite.getByLabel("Titel", { exact: true }).fill(NEUER_TITEL);
  await seite.getByRole("button", { name: "Speichern", exact: true }).click();
  await seite.waitForTimeout(1000);
  pruefe(
    "Seitenleiste: nach dem Umbenennen steht sie weiter unter ihrem Bot, ohne Neuladen",
    (await paiNav().getByRole("link", { name: NEUER_TITEL, exact: true }).count()) === 1,
  );

  // 12. „Team aus Vorlage“: Die Seite muss scrollen, sonst ist ihr Hauptknopf nicht erreichbar.
  //
  // Befund vom 29.11.2026 (Chrome am Desktop, etwa 1857x1000): Die aufgeklappte Vorschau lief unten
  // aus dem Fenster, „Team anlegen“ war weder zu sehen noch zu erreichen. Grund: Der App-Rahmen
  // (`packages/ui/src/shell/AppShell.module.css`) ist `height: 100dvh; overflow: hidden`, und
  // `main.inhalt` setzt bewusst kein `overflow` – jede Seite bringt ihren Scroll-Bereich selbst mit.
  // `/team-entwurf` tat das als einzige nicht.
  //
  // Warum die vorhandenen Browser-Tests das nicht gefangen haben: `pnpm teams:browser` prüft die
  // Vorschau `/_komponenten/teams`, und deren Rahmen (`packages/ui/src/teams/Teams.module.css`,
  // `.haupt { overflow: auto }`) scrollt von sich aus. Die echte Seite war dort nie im Spiel.
  //
  // Gegenprobe: In `apps/web/src/app/(app)/team-entwurf/entwurf.module.css` bei `.seite` das
  // `flex: 1; min-height: 0` streichen (oder in `TeamEntwurfSeite.tsx` den `ScrollBereich` wieder
  // durch ein `div` ersetzen) → alle Scroll-Fälle hier werden rot. Streicht man dort bei `.inhalt`
  // das `padding`, wird der Fall zum Abstand der Überschrift rot.
  //
  // Nachtrag 30.11.2026: Oliver hat den Fehler nach dem Fix erneut gemeldet, Bild aus Chrome bei
  // etwa 1630x1000. Beleg dafür, dass seine Installation einen `main`-Stand vor dem Fix baute:
  // Die Seite gibt es erst seit dem 29.11. 11:10, der Fix kam am 29.11. 17:21, und auf dem Bild
  // klebt die Überschrift ohne Abstand an der Kopfzeile – so sah nur der Stand davor aus. Deshalb
  // prüft dieser Abschnitt seither auch sein Fenster, die beiden anderen Scroll-Wege und den
  // Abstand oben; und mit `PAIBOT_BROWSER_SICHTBAR=1` läuft alles im sichtbaren Chrome.
  //
  // Vorher muss das Team aus Schritt 2 weg: Es heißt „Content“, und genau so heißt auch das Team
  // der Vorlage (`vorlagen/teams/content-team.json`). Sonst scheitert „Team anlegen“ am doppelten
  // Namen, und der Fall prüfte nicht mehr das Layout, sondern eine Namenskollision.
  await seite.setViewportSize({ width: 1440, height: 900 });
  await seite.goto(teamAdresse, { waitUntil: "load" });
  await seite.getByRole("button", { name: "Team löschen …", exact: true }).click();
  await seite.getByRole("button", { name: "Löschen", exact: true }).click();
  await seite.waitForURL(`${lauf.url}/teams`, { timeout: 15_000 });
  await seite.waitForSelector("main");

  await seite.getByRole("link", { name: "Team aus Vorlage", exact: true }).click();
  await seite.waitForURL(`${lauf.url}/team-entwurf`, { timeout: 15_000 });
  await seite.getByRole("button", { name: "Vorschau öffnen", exact: true }).first().click();
  const anlegenKnopf = seite.getByRole("button", { name: "Team anlegen", exact: true });
  await anlegenKnopf.waitFor({ timeout: 15_000 });

  // Der Scroll-Bereich der Seite: `ScrollBereich` mit dem Namen der Seite. Er wird fokussierbar,
  // sobald sein Inhalt überläuft – daran hängt der Weg über die Tastatur.
  const scrollBereich = seite.locator("main [aria-label='Team aus Vorlage']");
  pruefe(
    "Team aus Vorlage: die Seite bringt ihren eigenen Scroll-Bereich mit",
    (await scrollBereich.count()) === 1,
  );

  // Drei Wege, auf denen ein Mensch scrollt. Jeder beginnt wieder oben, sonst prüft der zweite Weg
  // nur, dass der erste schon unten war.
  const wege = [
    ["Mausrad", (hoehe) => radBisAnsEnde(seite, hoehe)],
    ["Touchpad", (hoehe) => touchpadBisAnsEnde(seite, hoehe)],
    [
      "Tastatur",
      async () => {
        const stand = await tastaturBisAnsEnde(seite, scrollBereich);
        if (!stand.erreicht) throw new Error("Scroll-Bereich ist per Tabulator nicht erreichbar");
      },
    ],
  ];

  for (const [breite, hoehe] of [
    [1440, 900],
    // Olivers Fenster aus dem Bericht vom 29.11.2026 (Chrome am Schreibtisch, etwa 1630x1000).
    [1630, 1000],
    [1857, 1000],
    [390, 844],
  ]) {
    await seite.setViewportSize({ width: breite, height: hoehe });
    await seite.waitForTimeout(400);

    // Der Innenabstand oben: Die Überschrift der Vorschau darf nicht an der Kopfzeile kleben.
    // Vor dem Fix war er 0, weil die Seite keine eigene Spalte mit `padding` hatte.
    await anDenAnfang(seite, scrollBereich);
    const abstand = await abstandUeberschrift(seite);
    pruefe(
      `Team aus Vorlage (${breite}x${hoehe}): die Überschrift hat Abstand zur Kopfzeile`,
      abstand !== null && abstand >= 16,
      `Abstand: ${abstand}`,
    );

    for (const [name, fahre] of wege) {
      await anDenAnfang(seite, scrollBereich);
      let scheitert = "";
      try {
        await fahre(hoehe);
      } catch (e) {
        scheitert = String(e);
      }
      const griff = scheitert
        ? { ok: false, detail: scheitert }
        : await greifbar(seite, anlegenKnopf, breite, hoehe, "Team anlegen");
      pruefe(
        `Team aus Vorlage (${breite}x${hoehe}, ${name}): „Team anlegen“ ist nach dem Scrollen greifbar`,
        griff.ok,
        griff.detail,
      );
    }

    const b = await breiten(seite);
    pruefe(
      `Team aus Vorlage (${breite}x${hoehe}): kein waagerechter Balken`,
      b.dokument <= b.fenster && b.haupt <= b.fenster + 1,
      JSON.stringify(b),
    );
  }

  // Erreichbar heißt auch: Der Klick kommt an. Ohne `force`, damit Playwright denselben Weg geht
  // wie ein Mensch (sichtbar, stabil, nicht verdeckt).
  await seite.setViewportSize({ width: 1440, height: 900 });
  await radBisAnsEnde(seite, 900);
  await anlegenKnopf.click({ timeout: 5000 });
  const angelegt = seite.locator("[data-baustein='entwurf-angelegt']");
  const angekommen = await angelegt
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  pruefe(
    "Team aus Vorlage: der Klick auf „Team anlegen“ legt das Team an",
    angekommen,
    angekommen
      ? ""
      : // Ohne diesen Text steht am Ende nur „Zeitüberschreitung“, und man sucht im Layout,
        // obwohl die Seite vielleicht ganz ruhig einen Fachfehler anzeigt.
        `Meldung auf der Seite: ${
          (await seite.locator("[data-baustein='entwurf-fehler']").first().textContent()) ?? "keine"
        }`,
  );
  // 13. Ein Team löschen – über die Oberfläche, so wie ein Mensch es tut.
  //
  // Befund vom 29.11.2026: „Man kann Teams nicht löschen.“ Die Seite `/teams/[id]` brachte
  // keinen eigenen Scroll-Bereich mit; bei einem Team aus der Vorlage (mehrere Mitglieder) lag
  // „Team löschen …“ am schmalen Fenster unter der Falz und war mit dem Mausrad nicht erreichbar.
  // Darum wird hier ausdrücklich **nicht** mit `click()` allein gearbeitet: Das ruft intern
  // `scrollIntoViewIfNeeded` und verschiebt auch einen Bereich, den kein Mensch bewegen kann.
  //
  // Gegenprobe: in `apps/web/src/app/(app)/teams/[id]/TeamSeite.tsx` den `ScrollBereich` wieder
  // durch ein blankes Fragment ersetzen (oder in `team.module.css` bei `.seite` `flex: 1;
  // min-height: 0` streichen) → der Fall bei 390x844 wird rot.
  //
  // Das Team kommt aus der Vorlage und ist der harte Fall: Es hat Mitglieder, Zeilen in
  // `team_anlagen` und einen Entwurf im Stand `angelegt`. „Rückgängig“ räumt hier nichts mehr auf –
  // das Löschen selbst ist das Aufräumen.
  await seite.setViewportSize({ width: 1440, height: 900 });
  await radBisAnsEnde(seite, 900);
  const zumTeam = seite.getByRole("link", { name: "Zum Team", exact: true });
  pruefe("Team aus Vorlage: der Verweis „Zum Team“ steht da", (await zumTeam.count()) === 1);
  await zumTeam.click();
  await seite.waitForURL(/\/teams\/tea_/u, { timeout: 15_000 });
  await seite.waitForSelector("main");
  const vorlagenTeamAdresse = seite.url();
  const loeschenKnopf = seite.getByRole("button", { name: "Team löschen …", exact: true });

  // Erst der Stand, der die Ablehnung auslöst: ein Faden am Team. Die Oberfläche legt Fäden noch
  // nicht selbst an, der Stand kommt deshalb über die Schnittstelle – geprüft wird über die Seite.
  const FADEN_TITEL = "Probe-Faden aus dem Browser-Test";
  const teamId = vorlagenTeamAdresse.split("/teams/")[1];
  const faden = await api(seite, "POST", `/api/teams/${teamId}/faeden`, {
    title: FADEN_TITEL,
    ziel: "Etwas erledigen",
    fertigWenn: ["Es ist erledigt"],
  });
  pruefe(
    "Vorbereitung: ein Faden am Team ist angelegt",
    faden.status === 201 || faden.status === 200,
    `${faden.status} ${JSON.stringify(faden.koerper).slice(0, 200)}`,
  );

  // 13a. Der Knopf ist auf jeder Fenstergröße greifbar – auch am Handy.
  for (const [breite, hoehe] of [
    [1440, 900],
    [1857, 1000],
    [390, 844],
  ]) {
    await seite.setViewportSize({ width: breite, height: hoehe });
    await seite.goto(vorlagenTeamAdresse, { waitUntil: "load" });
    await seite.waitForSelector("main");
    await seite.waitForTimeout(400);
    await radBisAnsEnde(seite, hoehe);
    const griff = await greifbar(seite, loeschenKnopf, breite, hoehe, "Team löschen");
    pruefe(
      `Team verwalten (${breite}x${hoehe}): „Team löschen …“ ist nach dem Scrollen greifbar`,
      griff.ok,
      griff.detail,
    );
  }

  // 13b. Fachliche Ablehnung: Das Team hat einen Faden. Die Meldung muss den Grund nennen **und**
  // den nächsten Schritt, der heute wirklich gangbar ist.
  //
  // Gegenprobe: `conversations.team_id` in `packages/db/src/schema/unterhaltungen.ts` auf
  // `on delete cascade` stellen → das Team ist weg, und dieser Fall wird rot.
  await seite.setViewportSize({ width: 1440, height: 900 });
  await seite.goto(vorlagenTeamAdresse, { waitUntil: "load" });
  await seite.waitForSelector("main");
  await radBisAnsEnde(seite, 900);
  await loeschenKnopf.click({ timeout: 5000 });
  await seite.getByRole("alertdialog").waitFor({ state: "visible", timeout: 15_000 });
  await seite.getByRole("button", { name: "Löschen", exact: true }).click();
  const teamFehler = seite.locator("[data-baustein='team-fehler']");
  await teamFehler.waitFor({ timeout: 15_000 });
  const fehlerSatz = ((await teamFehler.textContent()) ?? "").replace(/\s+/gu, " ").trim();
  pruefe(
    "Team mit Faden: die Ablehnung nennt den Grund mit der Zahl der Fäden",
    fehlerSatz.includes("noch einen Faden"),
    fehlerSatz,
  );
  pruefe(
    "Team mit Faden: die Ablehnung nennt den nächsten Schritt (Suche, dann „Weitere Aktionen“)",
    fehlerSatz.includes("Suchfeld in der Seitenleiste") && fehlerSatz.includes("Weitere Aktionen"),
    fehlerSatz,
  );
  pruefe(
    "Team mit Faden: nichts wurde gelöscht, die Seite bleibt stehen",
    seite.url() === vorlagenTeamAdresse,
    seite.url(),
  );

  // 13c. Der genannte Weg wird wirklich gegangen: über die Suche in der Seitenleiste den Faden
  // finden, öffnen und dort löschen. Kommt der Faden dort nicht vor, ist der Satz eine Lüge.
  //
  // Der Dialog ist hier schon zu: `TeamSeite.loeschen` schließt ihn in jedem Fall und schreibt die
  // Ablehnung in den Hinweis der Seite (`[data-baustein='team-fehler']`), den 13b gelesen hat.
  //
  // `getByRole("alertdialog")`, nicht `[role='dialog']`: Die Rückfrage bekommt in
  // `packages/ui/src/ueberlagerung/Dialog.tsx` wegen `rueckfrage` die Rolle `alertdialog`. Ein
  // Wähler auf `[role='dialog']` findet sie nie und wäre hier ein stiller Blindgänger.
  pruefe(
    "Team mit Faden: die Rückfrage ist zu, die Ablehnung steht auf der Seite",
    (await seite.getByRole("alertdialog").count()) === 0,
  );
  // Das Suchfeld der Seitenleiste heißt „Unterhaltungen durchsuchen“ (`suche.label`). Es braucht
  // mindestens zwei Zeichen und fragt verzögert nach; darum wird auf den Treffer gewartet.
  await seite.getByLabel("Unterhaltungen durchsuchen", { exact: true }).fill(FADEN_TITEL);
  const treffer = seite.getByRole("link", { name: new RegExp(FADEN_TITEL, "u") }).first();
  const gefunden = await treffer
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  pruefe("Ausweg: die Suche in der Seitenleiste findet den Faden", gefunden);
  if (gefunden) {
    await treffer.click();
    await seite.waitForURL(/\/chat\//u, { timeout: 15_000 });
    await seite.waitForSelector("main");
    const fadenAdresse = seite.url();
    await seite.getByRole("button", { name: "Weitere Aktionen", exact: true }).first().click();
    // Der Eintrag heißt „Unterhaltung löschen …“; `exact: false` vergleicht ohne Rücksicht auf
    // Groß- und Kleinschreibung, trifft also genau diesen einen Eintrag.
    await seite.getByRole("menuitem", { name: "Löschen", exact: false }).first().click();
    await seite.getByRole("button", { name: "Löschen", exact: true }).click();
    // Nach dem Löschen führt die Seite zurück auf den Haupt-Chat, und der Faden ist wirklich weg.
    await seite.waitForURL(`${lauf.url}/`, { timeout: 15_000 });
    const nachher = await api(
      seite,
      "GET",
      `/api/unterhaltungen/${fadenAdresse.split("/chat/")[1]}`,
    );
    pruefe(
      "Ausweg: der Faden lässt sich im Faden selbst löschen und ist danach weg",
      nachher.status === 404,
      `GET nach dem Löschen: ${nachher.status}`,
    );
  }

  // 13d. Und jetzt geht das Löschen des Teams.
  await seite.goto(vorlagenTeamAdresse, { waitUntil: "load" });
  await seite.waitForSelector("main");
  await radBisAnsEnde(seite, 900);
  await loeschenKnopf.click({ timeout: 5000 });
  // Siehe 13c: Die Rückfrage trägt `role="alertdialog"`.
  const rueckfrage = seite.getByRole("alertdialog");
  await rueckfrage.waitFor({ state: "visible", timeout: 15_000 });
  pruefe(
    "Löschen: der Dialog sagt vorher, was mit den Bots geschieht",
    ((await rueckfrage.textContent()) ?? "").includes("Ohne Team"),
  );
  await seite.getByRole("button", { name: "Löschen", exact: true }).click();
  await seite.waitForURL(`${lauf.url}/teams`, { timeout: 15_000 });
  await seite.waitForSelector("main");
  await seite.waitForTimeout(500);
  const teamsInhalt = (await seite.locator("main").textContent()) ?? "";
  // Beide Teams dieses Laufs sind jetzt weg: das von Hand angelegte (Schritt 12) und das aus der
  // Vorlage. Also steht kein „Verwalten“ mehr da, und die Liste sagt, dass es kein Team gibt.
  pruefe(
    "Löschen: zurück auf „Bots und Teams“, kein Team mehr in der Liste",
    (await seite.locator("main").getByRole("link", { name: "Verwalten" }).count()) === 0 &&
      teamsInhalt.includes("Noch kein Team"),
    teamsInhalt.slice(0, 300),
  );
  // Die Zusage des Dialogs: Die Bots bleiben. „Redaktion“ und „Lektorat“ kommen aus der Vorlage.
  pruefe(
    "Löschen: die Bots des Teams stehen noch da, jetzt ohne Team",
    teamsInhalt.includes("Redaktion") && teamsInhalt.includes("Lektorat"),
    teamsInhalt.slice(0, 400),
  );

  // 13e. Kein toter Verweis: Der Entwurf bleibt „angelegt“, aber „Zum Team“ führte sonst auf eine
  // Adresse, die mit 404 antwortet (die Zeile in `team_anlagen` bleibt stehen).
  //
  // Gegenprobe: in `apps/web/src/lib/team/entwurf/seite.ts` die Prüfung mit `repo.teams.get` aus
  // `angelegtesTeam` entfernen → der Verweis steht wieder da und dieser Fall wird rot.
  await seite.goto(`${lauf.url}/team-entwurf`, { waitUntil: "load" });
  await seite.waitForSelector("main");
  await seite.waitForTimeout(400);
  pruefe(
    "Nach dem Löschen: „Zum Team“ steht nicht mehr da",
    (await seite.getByRole("link", { name: "Zum Team", exact: true }).count()) === 0,
  );
  pruefe(
    "Nach dem Löschen: auch „Rückgängig“ steht nicht mehr da (ohne Team ginge es nicht)",
    (await seite.getByRole("button", { name: "Rückgängig", exact: true }).count()) === 0,
  );

  pruefe("Seite: keine Fehler aus dem Skript", skriptFehler.length === 0, skriptFehler.join(" | "));
  pruefe(
    "Seite: keine Antwort einer Seite mit Fehler-Status",
    seitenFehler.length === 0,
    seitenFehler.join(" | "),
  );
  pruefe(
    "Seite: keine Meldung der Content-Security-Policy",
    cspMeldungen.length === 0,
    cspMeldungen.join(" | "),
  );
} finally {
  await browser.close();
}

console.log(fehler === 0 ? "Alle Fälle ok." : `${fehler} Fall/Fälle fehlgeschlagen.`);
process.exit(fehler === 0 ? 0 : 1);
