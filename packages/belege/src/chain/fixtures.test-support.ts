// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import type { ReceiptEntry } from "./receipt.js";
import { eventBody, receiptEvent, sealReceipt, startBody } from "./receipt.js";
import type { Signer } from "./signing.js";
import { createSigner, generateSigningKey } from "./signing.js";

/** An event shaped as the audit forwarder sends it, with every personal field filled. */
export function auditEvent(n: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `evt_${n}`,
    createdAt: new Date(Date.UTC(2026, 11, 7, 10, 0, n)).toISOString(),
    organizationId: "org_1",
    spaceId: "space_1",
    spaceName: "Finanzen",
    actorType: "user",
    actorId: "user_1",
    actorLabel: "ada@example.com",
    action: "credential.created",
    targetType: "credential",
    targetId: `cred_${n}`,
    targetLabel: "bob@example.com",
    outcome: "success",
    runId: null,
    threadId: null,
    ip: "203.0.113.7",
    userAgent: "Mozilla/5.0 (X11; Linux x86_64)",
    metadata: { note: "Inhalt einer Nachricht" },
    ...overrides,
  };
}

export function testSigner(): Signer {
  return createSigner(generateSigningKey().privateKey);
}

/** A start receipt and `events` event receipts, sealed with `signer`. */
export function buildChain(events: number, signer = testSigner()): ReceiptEntry[] {
  const chain = [sealReceipt(startBody(signer, new Date(Date.UTC(2026, 11, 7))), signer)];
  for (let n = 1; n <= events; n++) {
    const prev = chain.at(-1)!;
    chain.push(
      sealReceipt(eventBody(prev.seq + 1, prev.hash, receiptEvent(auditEvent(n))), signer),
    );
  }
  return chain;
}
