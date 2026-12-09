// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import type pg from "pg";
import type { ReceiptBody, ReceiptEntry, ReceiptEvent } from "../chain/receipt.js";
import { eventBody, sealReceipt, startBody } from "../chain/receipt.js";
import type { Signer } from "../chain/signing.js";
import { TABLE } from "./setup.js";

/** One lock for the whole chain, so appends from several processes never fork it. */
const LOCK = [0x50414942, 192] as const;
const LOCK_TIMEOUT = "10s";

/** A known event id came again with other content. Nothing of that post is appended. */
export class EventMismatchError extends Error {
  constructor(readonly eventId: string) {
    super("Ein bekanntes Ereignis kam mit anderem Inhalt.");
  }
}

interface Row {
  seq: string;
  hash: string;
  key_id: string;
  signature: string;
  body: string;
}

function toEntry(row: Row): ReceiptEntry {
  return {
    seq: Number(row.seq),
    hash: row.hash,
    keyId: row.key_id,
    signature: row.signature,
    body: JSON.parse(row.body) as ReceiptBody,
  };
}

/**
 * Appends one receipt per event that the chain does not hold yet, in the given order, in one
 * transaction. The first append writes the start receipt that names the signing key.
 */
export async function appendEvents(
  pool: pg.Pool,
  signer: Signer,
  events: readonly ReceiptEvent[],
  now: () => Date = () => new Date(),
): Promise<{ added: number; duplicates: number }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL lock_timeout = '${LOCK_TIMEOUT}'`);
    await client.query("SELECT pg_advisory_xact_lock($1, $2)", [...LOCK]);
    let head = await readHead(client);
    if (head === undefined) {
      head = sealReceipt(startBody(signer, now()), signer);
      await insert(client, head, null);
    } else {
      assertSameKey(await readStart(client), signer);
    }
    const ids = events.map((event) => event.id);
    const known = await client.query<{ ereignis_id: string; pruefsumme: string }>(
      `SELECT ereignis_id, (body::jsonb)->'ereignis'->>'pruefsumme' AS pruefsumme
       FROM ${TABLE} WHERE ereignis_id = ANY($1::text[])`,
      [ids],
    );
    const seen = new Map(known.rows.map((row) => [row.ereignis_id, row.pruefsumme]));
    let added = 0;
    for (const event of events) {
      const earlier = seen.get(event.id);
      if (earlier !== undefined) {
        if (earlier !== event.pruefsumme) throw new EventMismatchError(event.id);
        continue;
      }
      seen.set(event.id, event.pruefsumme);
      head = sealReceipt(eventBody(head.seq + 1, head.hash, event), signer);
      await insert(client, head, event.id);
      added++;
    }
    await client.query("COMMIT");
    return { added, duplicates: events.length - added };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** Fails when the configured key is not the one the chain started with. */
export async function checkSigningKey(pool: pg.Pool, signer: Signer): Promise<void> {
  const client = await pool.connect();
  try {
    assertSameKey(await readStart(client), signer);
  } finally {
    client.release();
  }
}

function assertSameKey(start: ReceiptEntry | undefined, signer: Signer): void {
  if (start?.body.art === "start" && start.body.schluessel.publicKey !== signer.publicKey)
    throw new Error(
      `BELEGE_SIGNING_KEY passt nicht zur Kette: sie begann mit Schlüssel ${start.body.schluessel.keyId}, eingestellt ist ${signer.keyId}.`,
    );
}

async function insert(
  client: pg.PoolClient,
  entry: ReceiptEntry,
  ereignisId: string | null,
): Promise<void> {
  await client.query(
    `INSERT INTO ${TABLE} (seq, ereignis_id, body, prev_hash, hash, key_id, signature)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entry.seq,
      ereignisId,
      JSON.stringify(entry.body),
      entry.body.prev,
      entry.hash,
      entry.keyId,
      entry.signature,
    ],
  );
}

const COLUMNS = "seq, hash, key_id, signature, body";

async function readHead(client: pg.PoolClient): Promise<ReceiptEntry | undefined> {
  const { rows } = await client.query<Row>(
    `SELECT ${COLUMNS} FROM ${TABLE} ORDER BY seq DESC LIMIT 1`,
  );
  return rows[0] && toEntry(rows[0]);
}

async function readStart(client: pg.PoolClient): Promise<ReceiptEntry | undefined> {
  const { rows } = await client.query<Row>(`SELECT ${COLUMNS} FROM ${TABLE} WHERE seq = 1`);
  return rows[0] && toEntry(rows[0]);
}

/**
 * The chain, oldest first, read page by page; with `upTo` only receipts up to that number, so an
 * export stays as long as its anchor says while the chain keeps growing.
 */
export async function* readChain(
  pool: pg.Pool,
  pageSize = 1000,
  upTo = Number.MAX_SAFE_INTEGER,
): AsyncIterable<ReceiptEntry> {
  let after = 0;
  for (;;) {
    const { rows } = await pool.query<Row>(
      `SELECT ${COLUMNS} FROM ${TABLE} WHERE seq > $1 AND seq <= $3 ORDER BY seq LIMIT $2`,
      [after, pageSize, upTo],
    );
    for (const row of rows) yield toEntry(row);
    const last = rows.at(-1);
    if (last === undefined || rows.length < pageSize) return;
    after = Number(last.seq);
  }
}

/** The first and the newest receipt, or nothing while the chain is empty. */
export async function readEnds(
  pool: pg.Pool,
): Promise<{ start: ReceiptEntry; head: ReceiptEntry } | undefined> {
  const { rows } = await pool.query<Row>(
    `(SELECT ${COLUMNS} FROM ${TABLE} ORDER BY seq ASC LIMIT 1)
     UNION ALL
     (SELECT ${COLUMNS} FROM ${TABLE} ORDER BY seq DESC LIMIT 1)`,
  );
  // UNION ALL promises no order, so the two ends are told apart by their number.
  const entries = rows.map(toEntry).sort((a, b) => a.seq - b.seq);
  const [start, head] = [entries[0], entries.at(-1)];
  return start && head ? { start, head } : undefined;
}

/**
 * Which of `ids` (audit event ids) have a receipt of this organization. Receipts of other
 * organizations never count, so an id from elsewhere cannot be probed.
 */
export async function findReceipted(
  pool: pg.Pool,
  organisation: string,
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const { rows } = await pool.query<{ ereignis_id: string }>(
    `SELECT ereignis_id FROM ${TABLE}
     WHERE ereignis_id = ANY($1::text[]) AND (body::jsonb)->'ereignis'->>'organisation' = $2`,
    [ids, organisation],
  );
  return rows.map((row) => row.ereignis_id);
}
