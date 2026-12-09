// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import type { ReceiptEntry } from "./receipt.js";
import { verifyChain } from "./verify.js";

/** `leer`: no receipt yet. `gueltig` and `ungueltig` are the verdict of the full check. */
export type StatusState = "leer" | "gueltig" | "ungueltig";

export interface ChainStatus {
  zustand: StatusState;
  /** Receipts the check read, the start receipt included. */
  anzahl: number;
  /** When the check ran (ISO 8601). */
  geprueftAm: string;
  /**
   * Only when invalid: the kind of the first problem and, where it has one, the number of the
   * receipt it was found at. Kinds are the checks (`inhalt`, `signatur`, `kette`) or a chain
   * finding (`ereignis_doppelt`, `kuerzer_als_anker`, ...).
   */
  problem?: { art: string; seq?: number };
}

/** Checks the whole chain. Pure: the verdict depends only on the receipts. */
export function chainStatus(entries: readonly ReceiptEntry[], now: Date): ChainStatus {
  const geprueftAm = now.toISOString();
  if (entries.length === 0) return { zustand: "leer", anzahl: 0, geprueftAm };
  const report = verifyChain(entries);
  if (report.ok) return { zustand: "gueltig", anzahl: report.checked, geprueftAm };
  const failed = report.firstFailure?.checks.find((check) => !check.ok);
  const finding = report.findings[0];
  const problem =
    report.firstFailure && failed
      ? { art: failed.check, seq: report.firstFailure.seq }
      : finding
        ? { art: finding.problem, ...(finding.seq === undefined ? {} : { seq: finding.seq }) }
        : { art: "unbekannt" };
  return { zustand: "ungueltig", anzahl: report.checked, geprueftAm, problem };
}

/**
 * Remembers the verdict for `intervalMs`. The full check reads and verifies every receipt, which
 * grows with the chain, so a reader who opens the page often does not start one each time. Calls
 * that arrive during a check wait for it instead of starting another. A failed read is not
 * remembered: the next call tries again.
 */
export function createStatusCache(options: {
  read: () => Promise<readonly ReceiptEntry[]>;
  intervalMs: number;
  now?: () => Date;
}): () => Promise<ChainStatus> {
  const now = options.now ?? (() => new Date());
  let cached: { status: ChainStatus; at: number } | undefined;
  let running: Promise<ChainStatus> | undefined;
  return () => {
    const time = now().getTime();
    if (cached && time - cached.at < options.intervalMs) return Promise.resolve(cached.status);
    running ??= options
      .read()
      .then((entries) => {
        const status = chainStatus(entries, now());
        cached = { status, at: now().getTime() };
        return status;
      })
      .finally(() => {
        running = undefined;
      });
    return running;
  };
}
