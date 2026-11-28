/**
 * PaiBot – prüft, dass jedes Muster in `.github/CODEOWNERS` zu mindestens einem vorhandenen Pfad passt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

// Prüft `.github/CODEOWNERS`: jedes Muster (ohne Kommentar- und Leerzeilen) muss zu mindestens
// einem vorhandenen Pfad im Repo passen. Unterstützt werden nur root-verankerte Muster (führendes
// `/`): ein Verzeichnis (endet auf `/`), ein Muster mit genau einem `*` im letzten Abschnitt
// (z. B. `/packages/shared/src/tor-fassung-*.ts`) oder ein einzelner, bestehender Pfad.
//
//   node scripts/codeowners-check.mjs   meldet fehlende Muster (Exit-Code 1) oder bestätigt (Exit 0)

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATEI = ".github/CODEOWNERS";

/** Eine Zeile aus CODEOWNERS ohne Kommentar- und Leerzeilen. */
function zeilenLesen(text) {
  return text
    .split("\n")
    .map((zeile) => zeile.trim())
    .filter((zeile) => zeile.length > 0 && !zeile.startsWith("#"))
    .map((zeile) => zeile.split(/\s+/)[0]);
}

function escapeRegExp(stueck) {
  return stueck.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Passt mindestens ein Pfad unter `wurzel` zum Muster? */
function musterPasstZuPfad(muster, wurzel) {
  if (!muster.startsWith("/")) {
    throw new Error(`Muster ohne führenden „/“ wird nicht unterstützt: ${muster}`);
  }
  const ohneSlash = muster.slice(1);
  if (ohneSlash.endsWith("/")) {
    const ziel = path.join(wurzel, ohneSlash);
    return existsSync(ziel) && statSync(ziel).isDirectory();
  }
  if (ohneSlash.includes("*")) {
    const ordner = path.join(wurzel, path.dirname(ohneSlash));
    const dateiMuster = path.basename(ohneSlash);
    if (!existsSync(ordner)) return false;
    const regel = new RegExp(`^${dateiMuster.split("*").map(escapeRegExp).join(".*")}$`);
    return readdirSync(ordner).some((name) => regel.test(name));
  }
  return existsSync(path.join(wurzel, ohneSlash));
}

/** Prüft alle Muster von `.github/CODEOWNERS` unter `wurzel`; gibt die fehlenden zurück. */
export function pruefeCodeowners(wurzel) {
  const text = readFileSync(path.join(wurzel, DATEI), "utf8");
  const muster = zeilenLesen(text);
  const fehlend = muster.filter((m) => !musterPasstZuPfad(m, wurzel));
  return { anzahl: muster.length, fehlend };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { anzahl, fehlend } = pruefeCodeowners(process.cwd());
  if (fehlend.length > 0) {
    console.error("Diese Muster in .github/CODEOWNERS passen zu keinem vorhandenen Pfad:");
    for (const muster of fehlend) console.error(`  ${muster}`);
    process.exit(1);
  }
  console.log(`CODEOWNERS-Check bestanden (${anzahl} Muster geprüft).`);
}
