// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { z } from "zod";
import { digestBytes, hashCanonical, hashReceiptBody } from "./hash.js";
import type { Signer } from "./signing.js";

export const RECEIPT_VERSION = 1;

/**
 * What a forwarded audit event must carry. Everything else it holds (labels, IP address,
 * browser, space name, metadata) is read only to compute `pruefsumme` and never stored.
 */
export const ForwardedAuditEvent = z.looseObject({
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  organizationId: z.string().min(1),
  actorType: z.string().min(1),
  actorId: z.string().nullable(),
  action: z.string().min(1),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  outcome: z.string().min(1),
});
export type ForwardedAuditEvent = z.infer<typeof ForwardedAuditEvent>;

/** The recorded facts of one event: ids, kinds and time only. */
export interface ReceiptEvent {
  id: string;
  zeit: string;
  organisation: string;
  aktion: string;
  ergebnis: string;
  akteur: { art: string; id: string | null };
  ziel: { art: string | null; id: string | null };
  /** SHA-256 over the canonical form of the whole event as it arrived. */
  pruefsumme: string;
}

export type ReceiptBody =
  | {
      v: number;
      seq: number;
      prev: null;
      art: "start";
      zeit: string;
      schluessel: { keyId: string; publicKey: string };
    }
  | { v: number; seq: number; prev: string; art: "ereignis"; ereignis: ReceiptEvent };

/** One link of the chain, as stored and as exported. */
export interface ReceiptEntry {
  seq: number;
  hash: string;
  keyId: string;
  signature: string;
  body: ReceiptBody;
}

/** Keeps only the fields the receipt records; nothing personal beyond ids reaches the chain. */
export function receiptEvent(raw: unknown): ReceiptEvent {
  const event = ForwardedAuditEvent.parse(raw);
  return {
    id: event.id,
    zeit: event.createdAt,
    organisation: event.organizationId,
    aktion: event.action,
    ergebnis: event.outcome,
    akteur: { art: event.actorType, id: event.actorId },
    ziel: { art: event.targetType, id: event.targetId },
    pruefsumme: hashCanonical(raw),
  };
}

export function startBody(signer: Signer, zeit: Date): ReceiptBody {
  return {
    v: RECEIPT_VERSION,
    seq: 1,
    prev: null,
    art: "start",
    zeit: zeit.toISOString(),
    schluessel: { keyId: signer.keyId, publicKey: signer.publicKey },
  };
}

export function eventBody(seq: number, prev: string, ereignis: ReceiptEvent): ReceiptBody {
  return { v: RECEIPT_VERSION, seq, prev, art: "ereignis", ereignis };
}

export function sealReceipt(body: ReceiptBody, signer: Signer): ReceiptEntry {
  const hash = hashReceiptBody(body);
  return {
    seq: body.seq,
    hash,
    keyId: signer.keyId,
    signature: signer.sign(digestBytes(hash)),
    body,
  };
}
