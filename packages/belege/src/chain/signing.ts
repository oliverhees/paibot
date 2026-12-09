// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: taken from the earlier PaiBot (packages/crypto/src/signing.ts, by Oliver Hees),
// shortened to what the receipt chain needs.
import type { KeyObject } from "node:crypto";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign as edSign,
  verify as edVerify,
  generateKeyPairSync,
} from "node:crypto";

/** Fixed DER headers that let Node read raw Ed25519 keys as PKCS#8 and SPKI. */
const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const KEY_BYTES = 32;
const SIGNATURE_BYTES = 64;

/** Both halves are the 32 raw bytes as base64url without padding; `privateKey` is the seed. */
export interface SigningKeyPair {
  publicKey: string;
  privateKey: string;
}

export interface Signer {
  publicKey: string;
  keyId: string;
  sign(bytes: Uint8Array): string;
}

function rawKey(text: string): Buffer {
  const bytes = Buffer.from(text, "base64url");
  if (bytes.length !== KEY_BYTES || bytes.toString("base64url") !== text)
    throw new TypeError("Schlüssel hat nicht die Form von 32 Byte base64url.");
  return bytes;
}

function privateKeyObject(privateKey: string): KeyObject {
  return createPrivateKey({
    key: Buffer.concat([PKCS8_PREFIX, rawKey(privateKey)]),
    format: "der",
    type: "pkcs8",
  });
}

export function generateSigningKey(): SigningKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pub = publicKey.export({ format: "jwk" }).x;
  const priv = privateKey.export({ format: "jwk" }).d;
  if (pub === undefined || priv === undefined) throw new Error("Schlüsselpaar nicht erzeugt");
  return { publicKey: pub, privateKey: priv };
}

/** A signer for the seed; throws a `TypeError` that never contains the seed. */
export function createSigner(privateKey: string): Signer {
  const key = privateKeyObject(privateKey);
  const publicKey = createPublicKey(key).export({ format: "jwk" }).x;
  if (publicKey === undefined) throw new TypeError("Öffentlicher Schlüssel fehlt.");
  return {
    publicKey,
    keyId: keyIdOf(publicKey),
    sign: (bytes) => edSign(null, bytes, key).toString("base64url"),
  };
}

/** True only for a valid signature; false for any key or signature in the wrong shape. */
export function verifySignature(publicKey: string, bytes: Uint8Array, signature: string): boolean {
  try {
    const raw = Buffer.from(signature, "base64url");
    if (raw.length !== SIGNATURE_BYTES) return false;
    const key = createPublicKey({
      key: Buffer.concat([SPKI_PREFIX, rawKey(publicKey)]),
      format: "der",
      type: "spki",
    });
    return edVerify(null, bytes, key, raw);
  } catch {
    return false;
  }
}

/** Short form of a public key: the first 8 bytes of its SHA-256, e.g. `3f9c-2ab1-77d0-e4c5`. */
export function keyIdOf(publicKey: string): string {
  const digest = createHash("sha256").update(rawKey(publicKey)).digest("hex").slice(0, 16);
  return digest.replace(/(.{4})(?=.)/g, "$1-");
}
