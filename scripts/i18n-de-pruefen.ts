// PaiBot: dauerhafte Messung und Pflicht-Prüfung, wie vollständig Deutsch in allen fünf
// Übersetzungs-Mechanismen ist. Ersetzt einen automatischen Sammel-PR mit fehlenden
// Übersetzungen: Hier scheitert der PR selbst, der eine Lücke einführt.
//
//   bun scripts/i18n-de-pruefen.ts messen    Zahlen je System (fehlend, leer, gleich wie Englisch)
//   bun scripts/i18n-de-pruefen.ts pruefen   nicht 0, wenn ein deutscher Schlüssel fehlt oder leer ist
//
// Referenz je System (der Maßstab, gegen den Deutsch geprüft wird):
// - packages/i18n (Lingui): das englische Katalog `en/messages.po`, von `pnpm intl:extract`
//   erzeugt. Zuverlässig: jeder Lingui-Schlüssel landet dort.
// - packages/page-kit: das eigene `en.ts`, die kanonische Typisierung `Messages`.
// - apps/mobile: Vereinigung der Schlüssel aller übrigen Sprachdateien unter `ios`. Es gibt keine
//   `en.json` (Englisch kommt aus `app.json`/Expo-Plugin-Defaults).
// - apps/desktop und packages/auth: keine eigene `en.ts`, die Schlüssel sind der englische Text
//   selbst (siehe `packages/core/src/locale/translate.ts`). Referenz ist deshalb die Vereinigung
//   aus (a) den Schlüsseln aller übrigen Sprachdateien und (b) den wörtlichen Aufrufen `t("…")`
//   bzw. `say("…")` im Quellcode. (b) erfasst keine zusammengesetzten Zeichenketten (Vorlagen,
//   Verkettungen); ein auf diese Weise erzeugter neuer Schlüssel bleibt eine bekannte Lücke dieser
//   Prüfung, bis er auch in einer anderen Sprache auftaucht.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parsePoFile } from "@lingui/format-po";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

export type Befund = {
  system: string;
  /** Schlüssel, die in der Referenz stehen, aber nicht in der deutschen Fassung. */
  fehlend: string[];
  /** Schlüssel, die es in der deutschen Fassung gibt, deren Text aber leer ist. */
  leer: string[];
  /** Deutscher Text ist wortgleich mit dem englischen Original; kein Fehlschlag, nur ein Hinweis. */
  gleichWieEnglisch: string[];
};

function poSchluessel(msgid: string, msgctxt: string | null): string {
  return msgctxt ? `${msgctxt}\u0000${msgid}` : msgid;
}

function pruefeLingui(root: string): Befund {
  const lesen = (locale: string) =>
    parsePoFile(
      readFileSync(path.join(root, `packages/i18n/locales/${locale}/messages.po`), "utf8"),
    );
  const en = lesen("en");
  const de = lesen("de");
  const deByKey = new Map(
    de.items
      .filter((item) => !item.obsolete)
      .map((item) => [poSchluessel(item.msgid, item.msgctxt), item]),
  );
  const fehlend: string[] = [];
  const leer: string[] = [];
  const gleichWieEnglisch: string[] = [];
  for (const item of en.items) {
    if (item.obsolete) continue;
    const schluessel = poSchluessel(item.msgid, item.msgctxt);
    const deItem = deByKey.get(schluessel);
    if (!deItem) {
      fehlend.push(schluessel);
      continue;
    }
    if (deItem.msgstr.length === 0 || deItem.msgstr.some((text) => text === "")) {
      leer.push(schluessel);
      continue;
    }
    if (!item.msgid_plural && deItem.msgstr[0] === item.msgid) gleichWieEnglisch.push(schluessel);
  }
  return { system: "packages/i18n (Lingui, Web + Mobile UI)", fehlend, leer, gleichWieEnglisch };
}

/** Dateien unter `ordner`, deren Name auf `erweiterung` passt; `locales/`, `node_modules/` und Tests ausgeschlossen. */
function alleDateien(ordner: string, erweiterung: RegExp): string[] {
  const ergebnis: string[] = [];
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    if (eintrag.name === "locales" || eintrag.name === "node_modules") continue;
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) ergebnis.push(...alleDateien(voll, erweiterung));
    else if (erweiterung.test(eintrag.name) && !eintrag.name.includes(".test."))
      ergebnis.push(voll);
  }
  return ergebnis;
}

/** Wörtliche erste Argumente eines Aufrufs wie `t("…")` oder `say("…")` im Quellcode unter `ordner`. */
function ausQuellcode(ordner: string, aufruf: RegExp): Set<string> {
  const treffer = new Set<string>();
  for (const datei of alleDateien(ordner, /\.tsx?$/)) {
    const inhalt = readFileSync(datei, "utf8");
    for (const match of inhalt.matchAll(aufruf)) treffer.add(match[2]!);
  }
  return treffer;
}

async function ladeKatalog(datei: string): Promise<Record<string, string>> {
  const modul = (await import(datei)) as Record<string, unknown>;
  const [wert] = Object.values(modul);
  return wert as Record<string, string>;
}

async function pruefeRecordSystem(options: {
  system: string;
  ordner: string;
  quellOrdner: string;
  aufruf: RegExp;
}): Promise<Befund> {
  const de = await ladeKatalog(path.join(options.ordner, "de.ts"));
  const referenz = new Set<string>(ausQuellcode(options.quellOrdner, options.aufruf));
  const andereSprachen = readdirSync(options.ordner).filter(
    (datei) => datei.endsWith(".ts") && datei !== "de.ts",
  );
  for (const datei of andereSprachen) {
    const katalog = await ladeKatalog(path.join(options.ordner, datei));
    for (const schluessel of Object.keys(katalog)) referenz.add(schluessel);
  }

  const fehlend: string[] = [];
  const leer: string[] = [];
  const gleichWieEnglisch: string[] = [];
  for (const schluessel of referenz) {
    if (!Object.hasOwn(de, schluessel)) {
      fehlend.push(schluessel);
      continue;
    }
    const text = de[schluessel]!;
    if (text === "") {
      leer.push(schluessel);
      continue;
    }
    if (text === schluessel) gleichWieEnglisch.push(schluessel);
  }
  return { system: options.system, fehlend, leer, gleichWieEnglisch };
}

function pruefeDesktop(root: string): Promise<Befund> {
  return pruefeRecordSystem({
    system: "apps/desktop/src/main/locales (Menüs, Dialoge)",
    ordner: path.join(root, "apps/desktop/src/main/locales"),
    quellOrdner: path.join(root, "apps/desktop/src/main"),
    aufruf: /\bt\(\s*(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g,
  });
}

function pruefeAuth(root: string): Promise<Befund> {
  return pruefeRecordSystem({
    system: "packages/auth/src/locales (E-Mail-Vorlagen)",
    ordner: path.join(root, "packages/auth/src/locales"),
    quellOrdner: path.join(root, "packages/auth/src"),
    aufruf: /\bsay\(\s*(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g,
  });
}

async function pruefePageKit(root: string): Promise<Befund> {
  const ordner = path.join(root, "packages/page-kit/src/kit/locales");
  const en = ((await import(path.join(ordner, "en.ts"))) as { en: Record<string, unknown> }).en;
  const de = ((await import(path.join(ordner, "de.ts"))) as { de: Record<string, unknown> }).de;
  const fehlend: string[] = [];
  const leer: string[] = [];
  const gleichWieEnglisch: string[] = [];
  for (const [schluessel, wert] of Object.entries(en)) {
    const deWert = de[schluessel];
    if (deWert === undefined) {
      fehlend.push(schluessel);
      continue;
    }
    if (typeof wert === "string") {
      if (typeof deWert !== "string" || deWert === "") {
        leer.push(schluessel);
        continue;
      }
      if (deWert === wert) gleichWieEnglisch.push(schluessel);
    } else {
      // Plural (`{ other, ... }`): fehlende Einzelkategorien fallen in der App auf `other`
      // zurück, kein eigener Fund; nur ein ganz leeres oder fehlendes `other` ist eine Lücke.
      const plural = deWert as { other?: unknown } | null;
      if (!plural || typeof plural !== "object" || !plural.other) leer.push(schluessel);
    }
  }
  return { system: "packages/page-kit (Diagramme, Seiten-Kit)", fehlend, leer, gleichWieEnglisch };
}

function pruefeMobile(root: string): Befund {
  const ordner = path.join(root, "apps/mobile/locales");
  type Katalog = { ios?: Record<string, string> };
  const lesen = (datei: string): Katalog =>
    JSON.parse(readFileSync(path.join(ordner, datei), "utf8"));
  const de = lesen("de.json");
  const referenz = new Set<string>();
  for (const datei of readdirSync(ordner)) {
    if (!datei.endsWith(".json") || datei === "de.json") continue;
    for (const schluessel of Object.keys(lesen(datei).ios ?? {})) referenz.add(schluessel);
  }
  const fehlend: string[] = [];
  const leer: string[] = [];
  for (const schluessel of referenz) {
    const text = de.ios?.[schluessel];
    if (text === undefined) {
      fehlend.push(schluessel);
      continue;
    }
    if (text === "") leer.push(schluessel);
  }
  return {
    system: "apps/mobile/locales (native iOS/Android-Texte)",
    fehlend,
    leer,
    gleichWieEnglisch: [],
  };
}

export async function alleBefunde(root: string = REPO_ROOT): Promise<Befund[]> {
  return [
    pruefeLingui(root),
    await pruefeDesktop(root),
    await pruefeAuth(root),
    await pruefePageKit(root),
    pruefeMobile(root),
  ];
}

function gekuerzt(schluessel: string[]): string {
  const sichtbar = schluessel.slice(0, 20).map((s) => JSON.stringify(s));
  return schluessel.length > 20
    ? `${sichtbar.join(", ")}, … (${schluessel.length} insgesamt)`
    : sichtbar.join(", ");
}

export function messen(befunde: Befund[]): void {
  for (const b of befunde) {
    console.log(
      `${b.system}: ${b.fehlend.length} fehlend, ${b.leer.length} leer, ${b.gleichWieEnglisch.length} gleich wie Englisch`,
    );
    if (b.fehlend.length) console.log(`  fehlend: ${gekuerzt(b.fehlend)}`);
    if (b.leer.length) console.log(`  leer: ${gekuerzt(b.leer)}`);
  }
}

export function pruefen(befunde: Befund[]): number {
  let fehler = 0;
  for (const b of befunde) {
    for (const schluessel of b.fehlend) {
      console.error(
        `::error::${b.system}: deutscher Schlüssel fehlt: ${JSON.stringify(schluessel)}`,
      );
      fehler++;
    }
    for (const schluessel of b.leer) {
      console.error(
        `::error::${b.system}: deutscher Schlüssel ist leer: ${JSON.stringify(schluessel)}`,
      );
      fehler++;
    }
  }
  if (fehler === 0) console.log(`${befunde.length} Systeme geprüft, Deutsch vollständig.`);
  return fehler === 0 ? 0 : 1;
}

async function main(modus: string | undefined): Promise<number> {
  const befunde = await alleBefunde();
  switch (modus) {
    case "messen":
      messen(befunde);
      return 0;
    case "pruefen":
      return pruefen(befunde);
    default:
      console.error("Aufruf: bun scripts/i18n-de-pruefen.ts messen|pruefen");
      return 2;
  }
}

if (import.meta.main) process.exit(await main(process.argv[2]));
