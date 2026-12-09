// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: the method of the earlier PaiBot (packages/receipts/src/hash.ts, by Oliver Hees)
// with its own prefix, because these receipts have a different body.
import { createHash } from "node:crypto";
import { canonicalize } from "./canonical.js";

export const RECEIPT_HASH_PREFIX = "pb-audit-beleg/v1\n";

const DIGEST = /^sha256:([0-9a-f]{64})$/;

/** `sha256:<64 hex>` over the prefix and the canonical form of the receipt body. */
export function hashReceiptBody(body: unknown): string {
  return sha256(RECEIPT_HASH_PREFIX + canonicalize(body));
}

/** `sha256:<64 hex>` over the canonical form of any JSON value, such as a forwarded event. */
export function hashCanonical(value: unknown): string {
  return sha256(canonicalize(value));
}

function sha256(text: string): string {
  return `sha256:${createHash("sha256").update(text, "utf8").digest("hex")}`;
}

/** The 32 raw bytes of a `sha256:<hex>` digest, which the signature covers. */
export function digestBytes(digest: string): Uint8Array {
  const hex = DIGEST.exec(digest)?.[1];
  if (hex === undefined) throw new TypeError("Prüfsumme hat nicht die Form sha256:<64 Hex>.");
  return Buffer.from(hex, "hex");
}
