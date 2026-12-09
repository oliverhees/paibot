// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: follows the verifier of the earlier PaiBot (packages/receipts/src/verify.ts, by
// Oliver Hees) without its gate checks and key changes.
import { digestBytes, hashReceiptBody } from "./hash.js";
import type { ReceiptEntry } from "./receipt.js";
import { RECEIPT_VERSION } from "./receipt.js";
import { verifySignature } from "./signing.js";

export type CheckName = "inhalt" | "signatur" | "kette";
export interface CheckResult {
  check: CheckName;
  ok: boolean;
}

export type ChainProblem =
  | "leer"
  | "ohne_start"
  | "fassung_unbekannt"
  | "ereignis_doppelt"
  | "schluessel_abweichend"
  | "anker_start_abweichend"
  | "anker_hash_abweichend"
  | "anker_schluessel_abweichend"
  | "kuerzer_als_anker";

export interface ChainFinding {
  problem: ChainProblem;
  seq?: number;
}

/** The chain head to keep outside the database, so a shortened or replaced chain shows. */
export interface ChainAnchor {
  format: "pb-anker";
  v: 1;
  seq: number;
  hash: string;
  start: string;
  keyId: string;
  publicKey: string;
}

export interface ChainReport {
  ok: boolean;
  /** No problem but one: a receipt from a newer version that this verifier cannot read. */
  unreadable: boolean;
  checked: number;
  head?: { seq: number; hash: string };
  firstFailure?: { seq: number; checks: CheckResult[] };
  findings: ChainFinding[];
  anchorChecked: boolean;
}

/**
 * Checks a chain from its first receipt: content (hash), signature with the key the start receipt
 * names, and the link to the receipt before (number and hash). Finds changed, removed, inserted
 * and swapped receipts. Without an anchor a chain cut short at its end, or rewritten with another
 * key, still looks whole.
 */
export function verifyChain(
  entries: readonly ReceiptEntry[],
  options: { anchor?: ChainAnchor; publicKey?: string } = {},
): ChainReport {
  const findings: ChainFinding[] = [];
  const start = entries[0];
  const startBody = start?.body?.art === "start" ? start.body : undefined;
  if (start === undefined) findings.push({ problem: "leer" });
  else if (startBody === undefined) findings.push({ problem: "ohne_start", seq: 1 });
  const key = startBody?.schluessel;
  if (key && options.publicKey !== undefined && options.publicKey !== key.publicKey)
    findings.push({ problem: "schluessel_abweichend" });

  const seenEvents = new Set<string>();
  let firstFailure: ChainReport["firstFailure"];
  let unreadable = false;
  let prev: ReceiptEntry | undefined;
  for (const entry of entries) {
    const body = entry.body;
    if (typeof body?.v === "number" && body.v > RECEIPT_VERSION) unreadable = true;
    const checks: CheckResult[] = [
      { check: "inhalt", ok: contentMatches(entry) },
      {
        check: "signatur",
        ok:
          key !== undefined &&
          entry.keyId === key.keyId &&
          typeof entry.signature === "string" &&
          verifySignatureOf(entry, key.publicKey),
      },
      { check: "kette", ok: linkMatches(entry, prev) },
    ];
    if (firstFailure === undefined && checks.some((check) => !check.ok))
      firstFailure = { seq: entry.seq, checks };
    if (body?.art === "ereignis") {
      if (seenEvents.has(body.ereignis?.id))
        findings.push({ problem: "ereignis_doppelt", seq: entry.seq });
      seenEvents.add(body.ereignis?.id);
    }
    prev = entry;
  }
  if (unreadable) findings.push({ problem: "fassung_unbekannt" });
  if (options.anchor) compareAnchor(options.anchor, entries, findings);

  return {
    ok: firstFailure === undefined && findings.length === 0,
    unreadable: unreadable && firstFailure === undefined && findings.length === 1,
    checked: entries.length,
    ...(prev ? { head: { seq: prev.seq, hash: prev.hash } } : {}),
    ...(firstFailure ? { firstFailure } : {}),
    findings,
    anchorChecked: options.anchor !== undefined,
  };
}

function contentMatches(entry: ReceiptEntry): boolean {
  try {
    return entry.body?.seq === entry.seq && hashReceiptBody(entry.body) === entry.hash;
  } catch {
    // A body that cannot be canonicalized cannot match its hash.
    return false;
  }
}

function verifySignatureOf(entry: ReceiptEntry, publicKey: string): boolean {
  try {
    return verifySignature(publicKey, digestBytes(entry.hash), entry.signature);
  } catch {
    // A hash in the wrong shape carries no valid signature.
    return false;
  }
}

function linkMatches(entry: ReceiptEntry, prev: ReceiptEntry | undefined): boolean {
  if (prev === undefined) return entry.seq === 1 && entry.body?.prev === null;
  return entry.seq === prev.seq + 1 && entry.body?.prev === prev.hash;
}

function compareAnchor(
  anchor: ChainAnchor,
  entries: readonly ReceiptEntry[],
  findings: ChainFinding[],
): void {
  const start = entries[0];
  if (start?.hash !== anchor.start) findings.push({ problem: "anker_start_abweichend" });
  const atAnchor = entries.find((entry) => entry.seq === anchor.seq);
  if (atAnchor === undefined) {
    findings.push({ problem: "kuerzer_als_anker", seq: anchor.seq });
    return;
  }
  if (atAnchor.hash !== anchor.hash)
    findings.push({ problem: "anker_hash_abweichend", seq: anchor.seq });
  if (atAnchor.keyId !== anchor.keyId || start?.body?.art !== "start")
    findings.push({ problem: "anker_schluessel_abweichend", seq: anchor.seq });
  else if (start.body.schluessel.publicKey !== anchor.publicKey)
    findings.push({ problem: "anker_schluessel_abweichend", seq: anchor.seq });
}

/** The anchor for a chain's current head; the chain must start with its start receipt. */
export function createAnchor(entries: readonly ReceiptEntry[]): ChainAnchor {
  const start = entries[0];
  const head = entries.at(-1);
  if (start?.body.art !== "start" || head === undefined)
    throw new Error("Kette ohne Start-Beleg hat keinen Anker.");
  return {
    format: "pb-anker",
    v: 1,
    seq: head.seq,
    hash: head.hash,
    start: start.hash,
    keyId: start.body.schluessel.keyId,
    publicKey: start.body.schluessel.publicKey,
  };
}
