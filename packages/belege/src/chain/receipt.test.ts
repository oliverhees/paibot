// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { describe, expect, it } from "vitest";
import { canonicalize } from "./canonical.js";
import { auditEvent } from "./fixtures.test-support.js";
import { hashCanonical } from "./hash.js";
import { receiptEvent } from "./receipt.js";

describe("receiptEvent", () => {
  it("keeps ids, kinds and time and drops addresses, browser, labels and content", () => {
    const event = auditEvent(1);
    const receipt = receiptEvent(event);
    expect(receipt).toEqual({
      id: "evt_1",
      zeit: event.createdAt,
      organisation: "org_1",
      aktion: "credential.created",
      ergebnis: "success",
      akteur: { art: "user", id: "user_1" },
      ziel: { art: "credential", id: "cred_1" },
      pruefsumme: hashCanonical(event),
    });
    const text = canonicalize(receipt);
    for (const value of [
      event.ip,
      event.userAgent,
      event.actorLabel,
      event.targetLabel,
      "Finanzen",
      "Inhalt",
    ])
      expect(text).not.toContain(value);
  });

  it("gives the same checksum whatever order the event's keys arrive in", () => {
    const event = auditEvent(1);
    const reordered = Object.fromEntries(Object.entries(event).reverse());
    expect(receiptEvent(reordered).pruefsumme).toBe(receiptEvent(event).pruefsumme);
  });

  it("rejects an event without the fields a receipt records", () => {
    const { action: _, ...withoutAction } = auditEvent(1);
    expect(() => receiptEvent(withoutAction)).toThrow();
  });
});
