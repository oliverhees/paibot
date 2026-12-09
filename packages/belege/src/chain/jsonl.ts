// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: follows the export of the earlier PaiBot (packages/receipts/src/jsonl.ts, by Oliver
// Hees): a header line, then one receipt per line with its body in canonical form.
import { z } from "zod";
import { canonicalize } from "./canonical.js";
import type { ReceiptEntry } from "./receipt.js";
import type { ChainAnchor } from "./verify.js";

export const EXPORT_FORMAT = "pb-belege-audit";

export const ChainAnchorSchema = z.object({
  format: z.literal("pb-anker"),
  v: z.literal(1),
  seq: z.number().int().positive(),
  hash: z.string(),
  start: z.string(),
  keyId: z.string(),
  publicKey: z.string(),
});

const ExportHeader = z.object({
  format: z.literal(EXPORT_FORMAT),
  v: z.literal(1),
  publicKey: z.string(),
  keyId: z.string(),
  anchor: ChainAnchorSchema,
});
export type ExportHeader = z.infer<typeof ExportHeader>;

/** Only the shape of a line; whether it is a valid receipt is for `verifyChain` to say. */
const EntryLine = z.looseObject({
  seq: z.number(),
  hash: z.string(),
  keyId: z.string(),
  signature: z.string(),
  body: z.record(z.string(), z.unknown()),
});

export class ExportFormatError extends Error {
  constructor(
    readonly line: number,
    reason: string,
  ) {
    super(`Zeile ${line}: ${reason}`);
    this.name = "ExportFormatError";
  }
}

export function headerLine(header: ExportHeader): string {
  return `${canonicalize(header)}\n`;
}

export function entryLine(entry: ReceiptEntry): string {
  return `${canonicalize(entry)}\n`;
}

export function encodeAnchor(anchor: ChainAnchor): string {
  return canonicalize(anchor);
}

export function parseAnchor(text: string): ChainAnchor {
  return ChainAnchorSchema.parse(JSON.parse(text));
}

export function parseExport(text: string): { header: ExportHeader; entries: ReceiptEntry[] } {
  const lines = text.split("\n").map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
  while (lines.length > 0 && lines.at(-1)?.trim() === "") lines.pop();
  if (lines.length === 0) throw new ExportFormatError(1, "Datei ist leer.");
  const header = ExportHeader.safeParse(parseLine(lines[0] ?? "", 1));
  if (!header.success) throw new ExportFormatError(1, "keine Kopfzeile eines Beleg-Exports.");
  const entries = lines.slice(1).map((line, index) => {
    const value = parseLine(line, index + 2);
    if (!EntryLine.safeParse(value).success) throw new ExportFormatError(index + 2, "kein Beleg.");
    // Kept as read, so the hash is checked over exactly these values.
    return value as ReceiptEntry;
  });
  return { header: header.data, entries };
}

function parseLine(line: string, lineNumber: number): unknown {
  try {
    return JSON.parse(line);
  } catch {
    throw new ExportFormatError(lineNumber, "kein JSON.");
  }
}
