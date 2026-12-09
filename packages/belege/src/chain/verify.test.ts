// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { describe, expect, it } from "vitest";
import { auditEvent, buildChain, testSigner } from "./fixtures.test-support.js";
import type { ReceiptEntry } from "./receipt.js";
import { eventBody, receiptEvent, sealReceipt } from "./receipt.js";
import { createAnchor, verifyChain } from "./verify.js";

function failedChecks(entries: ReceiptEntry[]) {
  const report = verifyChain(entries);
  return {
    seq: report.firstFailure?.seq,
    failed: report.firstFailure?.checks.filter((check) => !check.ok).map((check) => check.check),
  };
}

describe("verifyChain", () => {
  it("accepts a chain as written and reports its head", () => {
    const chain = buildChain(3);
    const report = verifyChain(chain);
    expect(report).toMatchObject({ ok: true, checked: 4, findings: [] });
    expect(report.head).toEqual({ seq: 4, hash: chain[3]?.hash });
  });

  it("finds a changed receipt at its own number", () => {
    const chain = buildChain(3);
    const changed = structuredClone(chain);
    const body = changed[2]?.body;
    if (body?.art !== "ereignis") throw new Error("expected an event receipt");
    body.ereignis.aktion = "credential.deleted";
    expect(failedChecks(changed)).toEqual({ seq: 3, failed: ["inhalt"] });
  });

  it("finds a receipt that was rehashed after the change, by its signature", () => {
    const chain = buildChain(3);
    const forger = testSigner();
    const prev = chain[1]!;
    const event = receiptEvent(auditEvent(2, { action: "credential.deleted" }));
    const forged = sealReceipt(eventBody(3, prev.hash, event), forger);
    const changed = [
      ...chain.slice(0, 2),
      { ...forged, keyId: chain[2]!.keyId },
      ...chain.slice(3),
    ];
    expect(failedChecks(changed)).toEqual({ seq: 3, failed: ["signatur"] });
  });

  it("finds a removed receipt where the gap begins", () => {
    const chain = buildChain(3);
    expect(failedChecks([...chain.slice(0, 2), ...chain.slice(3)])).toEqual({
      seq: 4,
      failed: ["kette"],
    });
  });

  it("finds a receipt inserted with the signing key", () => {
    const signer = testSigner();
    const chain = buildChain(3, signer);
    const prev = chain[1]!;
    const inserted = sealReceipt(eventBody(3, prev.hash, receiptEvent(auditEvent(9))), signer);
    expect(failedChecks([...chain.slice(0, 2), inserted, ...chain.slice(2)])).toEqual({
      seq: 3,
      failed: ["kette"],
    });
  });

  it("finds a chain cut at its end only with the anchor kept before", () => {
    const chain = buildChain(3);
    const anchor = createAnchor(chain);
    expect(verifyChain(chain.slice(0, 3)).ok).toBe(true);
    expect(verifyChain(chain.slice(0, 3), { anchor }).findings).toEqual([
      { problem: "kuerzer_als_anker", seq: 4 },
    ]);
  });

  it("finds a chain rewritten with another key against the anchor", () => {
    const anchor = createAnchor(buildChain(2));
    const report = verifyChain(buildChain(2), { anchor });
    expect(report.findings.map((finding) => finding.problem)).toEqual([
      "anker_start_abweichend",
      "anker_hash_abweichend",
      "anker_schluessel_abweichend",
    ]);
  });
});
