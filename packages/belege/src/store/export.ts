// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import type pg from "pg";
import { EXPORT_FORMAT, entryLine, headerLine } from "../chain/jsonl.js";
import { createAnchor } from "../chain/verify.js";
import { readChain, readEnds } from "./store.js";

/**
 * The export the `export` command writes (header line with the anchor, then one line per
 * receipt), as lines read page by page, so the chain is never held in memory. The anchor names the
 * newest receipt at the start; receipts that arrive while the export runs stay out, so the file
 * and its anchor agree. Nothing while the chain is empty.
 */
export async function exportLines(pool: pg.Pool): Promise<AsyncIterable<string> | undefined> {
  const ends = await readEnds(pool);
  if (ends === undefined || ends.start.body.art !== "start") return undefined;
  const anchor = createAnchor([ends.start, ends.head]);
  const header = headerLine({
    format: EXPORT_FORMAT,
    v: 1,
    publicKey: anchor.publicKey,
    keyId: anchor.keyId,
    anchor,
  });
  return (async function* () {
    yield header;
    for await (const entry of readChain(pool, 1000, ends.head.seq)) yield entryLine(entry);
  })();
}
