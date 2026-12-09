// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { describe, expect, it } from "vitest";
import { auditEvent, buildChain, testSigner } from "./fixtures.test-support.js";
import type { ReceiptEntry } from "./receipt.js";
import { eventBody, receiptEvent, sealReceipt } from "./receipt.js";
import type { Signer } from "./signing.js";
import { createAnchor, verifyChain } from "./verify.js";

/** The whole chain written again with `signer`, receipt `changeAt` carrying another action. */
function rewrite(chain: ReceiptEntry[], signer: Signer, changeAt: number): ReceiptEntry[] {
  const copy = buildChain(0, signer);
  for (let n = 1; n < chain.length; n++) {
    const prev = copy.at(-1)!;
    const event = receiptEvent(
      auditEvent(n, n + 1 === changeAt ? { action: "credential.deleted" } : {}),
    );
    copy.push(sealReceipt(eventBody(prev.seq + 1, prev.hash, event), signer));
  }
  return copy;
}

describe("an attacker who rewrites the chain", () => {
  it("A1: with a key of their own shows only against a kept anchor", () => {
    const chain = buildChain(4);
    const forged = rewrite(chain, testSigner(), 3);
    expect(verifyChain(forged).ok).toBe(true);
    expect(verifyChain(forged, { anchor: createAnchor(chain) }).ok).toBe(false);
  });

  it("A2: with the real key after the anchor's position is not found (known limit)", () => {
    const signer = testSigner();
    const chain = buildChain(4, signer);
    const anchor = createAnchor(chain.slice(0, 3));
    const forged = rewrite(chain, signer, 4);
    expect(forged[3]?.hash).not.toBe(chain[3]?.hash);
    // Known limit, written in the user guide: whoever holds the key can rewrite every receipt
    // after the anchor's position, and the check with that anchor still says "valid".
    expect(verifyChain(forged, { anchor }).ok).toBe(true);
  });

  it("A4: is not caught by comparing with the key from the export's header", () => {
    const forged = rewrite(buildChain(4), testSigner(), 3);
    const headerKey = forged[0]?.body.art === "start" && forged[0].body.schluessel.publicKey;
    expect(verifyChain(forged, { publicKey: headerKey || undefined }).ok).toBe(true);
  });
});
