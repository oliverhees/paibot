// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import {
  EXPORT_FORMAT,
  ExportFormatError,
  encodeAnchor,
  entryLine,
  headerLine,
  parseAnchor,
  parseExport,
} from "../chain/jsonl.js";
import type { ReceiptEntry } from "../chain/receipt.js";
import { generateSigningKey } from "../chain/signing.js";
import type { ChainAnchor, ChainProblem, ChainReport } from "../chain/verify.js";
import { createAnchor, verifyChain } from "../chain/verify.js";
import { ConfigError, safeDescription } from "../config-error.js";

/**
 * Exit codes as in the earlier PaiBot: 0 valid, 1 invalid, 2 wrong call, file or anchor,
 * 4 holds receipts from a newer version. 3 (a key change without attestation) cannot occur:
 * this chain has one key.
 */
export const EXIT = { gueltig: 0, ungueltig: 1, fehler: 2, nichtPruefbar: 4 } as const;

export interface CliIo {
  env: Record<string, string | undefined>;
  readFile(path: string): Promise<string>;
  writeFile(path: string, text: string): Promise<void>;
  out(line: string): void;
  err(line: string): void;
  /** Runs commands that need the database or start the receiver. */
  service: {
    setUp(adminUrl: string, receiverUrl: string): Promise<string>;
    readChain(databaseUrl: string): Promise<ReceiptEntry[]>;
    start(env: Record<string, string | undefined>): Promise<void>;
  };
}

const USAGE = [
  "Aufruf: pnpm --filter @paibot/belege belege <befehl>",
  "  schluessel                      neuen Signaturschlüssel erzeugen",
  "  einrichten                      Tabelle, Sperre und Datenbank-Rolle anlegen",
  "  starten                         Empfänger für die Audit-Weiterleitung starten",
  "  export <datei.jsonl>            Kette mit Anker exportieren",
  "  pruefen <datei.jsonl> [--anker <anker|datei>]",
  "  anker <datei.jsonl>             Kette prüfen und ihren Anker ausgeben",
  "Exit-Codes: 0 gültig, 1 ungültig, 2 Aufruf/Datei/Anker fehlerhaft, 4 neuere Fassung",
];

const PROBLEMS: Record<ChainProblem, string> = {
  leer: "Die Kette ist leer.",
  ohne_start: "Der erste Beleg ist kein Start-Beleg.",
  fassung_unbekannt: "Die Kette enthält Belege einer neueren Fassung.",
  ereignis_doppelt: "Ein Ereignis steht zweimal in der Kette.",
  schluessel_abweichend: "Die Kopfzeile nennt einen anderen Schlüssel als der Start-Beleg.",
  anker_start_abweichend: "Die Kette beginnt anders als die Kette des Ankers.",
  anker_hash_abweichend: "An der Stelle des Ankers steht ein anderer Beleg.",
  anker_schluessel_abweichend: "Die Kette nutzt einen anderen Schlüssel als der Anker.",
  kuerzer_als_anker: "Die Kette ist kürzer als der Anker: Belege am Ende fehlen.",
};

const CHECKS = { inhalt: "Inhalt", signatur: "Signatur", kette: "Verkettung" } as const;

export async function runCli(argv: readonly string[], io: CliIo): Promise<number> {
  const [command, ...rest] = argv.filter((arg) => arg !== "--");
  try {
    switch (command) {
      case "schluessel":
        return rest.length === 0 ? newKey(io) : usage(io);
      case "einrichten":
        return rest.length === 0 ? await setUp(io) : usage(io);
      case "starten":
        if (rest.length > 0) return usage(io);
        await io.service.start(io.env);
        return EXIT.gueltig;
      case "export":
        return rest.length === 1 && rest[0] ? await exportChain(rest[0], io) : usage(io);
      case "pruefen":
      case "anker":
        return await check(command, rest, io);
      default:
        return usage(io);
    }
  } catch (error) {
    // An unexpected error may carry connection details, so only its kind and code are shown.
    io.err(error instanceof ConfigError ? error.message : `Fehler: ${safeDescription(error)}`);
    return EXIT.fehler;
  }
}

function required(io: CliIo, name: string): string {
  const value = io.env[name]?.trim();
  if (!value) throw new ConfigError(`${name} ist nicht gesetzt.`);
  return value;
}

function usage(io: CliIo): number {
  for (const line of USAGE) io.err(line);
  return EXIT.fehler;
}

function newKey(io: CliIo): number {
  const key = generateSigningKey();
  io.out(`BELEGE_SIGNING_KEY=${key.privateKey}`);
  io.err(`Öffentlicher Schlüssel: ${key.publicKey}`);
  io.err("Den Signaturschlüssel wie ein Passwort aufbewahren. Ohne ihn wächst die Kette nicht.");
  return EXIT.gueltig;
}

async function setUp(io: CliIo): Promise<number> {
  const role = await io.service.setUp(
    required(io, "BELEGE_ADMIN_DATABASE_URL"),
    required(io, "BELEGE_DATABASE_URL"),
  );
  io.out(`Eingerichtet: Tabelle paibot_belege.belege, Rolle ${role} darf lesen und anhängen.`);
  return EXIT.gueltig;
}

async function exportChain(path: string, io: CliIo): Promise<number> {
  const entries = await io.service.readChain(required(io, "BELEGE_DATABASE_URL"));
  const start = entries[0];
  if (start?.body.art !== "start") {
    io.err("Die Kette hat noch keinen Beleg.");
    return EXIT.fehler;
  }
  const anchor = createAnchor(entries);
  const header = headerLine({
    format: EXPORT_FORMAT,
    v: 1,
    publicKey: anchor.publicKey,
    keyId: anchor.keyId,
    anchor,
  });
  await io.writeFile(path, header + entries.map(entryLine).join(""));
  io.out(`${entries.length} Belege exportiert nach ${path}.`);
  io.out(`Anker (außerhalb aufbewahren): ${encodeAnchor(anchor)}`);
  return EXIT.gueltig;
}

async function check(
  command: "pruefen" | "anker",
  args: readonly string[],
  io: CliIo,
): Promise<number> {
  const parsed = parseCheckArgs(args);
  if (parsed === undefined || (command === "anker" && parsed.anchor !== undefined))
    return usage(io);

  let text: string;
  try {
    text = await io.readFile(parsed.path);
  } catch {
    io.err(`Datei nicht lesbar: ${parsed.path}`);
    return EXIT.fehler;
  }
  let file: ReturnType<typeof parseExport>;
  try {
    file = parseExport(text);
  } catch (error) {
    if (!(error instanceof ExportFormatError)) throw error;
    io.err(`Kein gültiger Beleg-Export. ${error.message}`);
    return EXIT.fehler;
  }
  let anchor: ChainAnchor | undefined;
  if (parsed.anchor !== undefined) {
    anchor = await readAnchor(parsed.anchor, io);
    if (anchor === undefined) return EXIT.fehler;
  }

  const report = verifyChain(file.entries, {
    publicKey: file.header.publicKey,
    ...(anchor ? { anchor } : {}),
  });
  const exit = printReport(report, io);
  if (command === "anker" && exit === EXIT.gueltig)
    io.out(encodeAnchor(createAnchor(file.entries)));
  return exit;
}

function parseCheckArgs(args: readonly string[]): { path: string; anchor?: string } | undefined {
  const rest: string[] = [];
  let anchor: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index] ?? "";
    if (arg === "--anker" && anchor === undefined && args[index + 1] !== undefined) {
      anchor = args[++index];
    } else if (arg.startsWith("--anker=") && anchor === undefined) {
      anchor = arg.slice("--anker=".length);
    } else rest.push(arg);
  }
  const path = rest[0];
  if (rest.length !== 1 || !path || path.startsWith("-")) return undefined;
  return anchor === undefined ? { path } : { path, anchor };
}

/** An anchor as text (starting with `{`) or from a file. */
async function readAnchor(value: string, io: CliIo): Promise<ChainAnchor | undefined> {
  let text = value;
  if (!value.trim().startsWith("{")) {
    try {
      text = await io.readFile(value);
    } catch {
      io.err(`Datei nicht lesbar: ${value}`);
      return undefined;
    }
  }
  try {
    return parseAnchor(text.trim());
  } catch {
    io.err("Der Anker ist ungültig.");
    return undefined;
  }
}

function printReport(report: ChainReport, io: CliIo): number {
  const exit = report.ok ? EXIT.gueltig : report.unreadable ? EXIT.nichtPruefbar : EXIT.ungueltig;
  const result =
    exit === EXIT.gueltig
      ? "gültig"
      : exit === EXIT.nichtPruefbar
        ? "mit dieser Fassung nicht prüfbar"
        : report.firstFailure
          ? `ungültig ab Beleg ${report.firstFailure.seq}`
          : "ungültig";
  io.out(`Kette ${result} (${report.checked} Belege geprüft).`);
  if (report.ok && report.head) io.out(`Kopf: Beleg ${report.head.seq}, ${report.head.hash}`);
  for (const check of report.firstFailure?.checks ?? [])
    io.out(`  ${check.ok ? "✓" : "✗"} ${CHECKS[check.check]}`);
  for (const finding of report.findings)
    io.out(
      `  ✗ ${PROBLEMS[finding.problem]}${finding.seq === undefined ? "" : ` (${finding.seq})`}`,
    );
  if (!report.anchorChecked)
    io.out(
      "Ohne Anker fällt nicht auf, wenn am Ende Belege fehlen oder die Kette ganz ersetzt wurde.",
    );
  return exit;
}
