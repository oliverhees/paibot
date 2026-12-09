// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { once } from "node:events";
import pg from "pg";
import { createSigner } from "../chain/signing.js";
import { createStatusCache } from "../chain/status.js";
import { ConfigError } from "../config-error.js";
import { createReceiver } from "../receiver/receiver.js";
import { parseDatabaseUrl } from "../store/database-url.js";
import { exportLines } from "../store/export.js";
import { setUpStore } from "../store/setup.js";
import { appendEvents, checkSigningKey, findReceipted, readChain } from "../store/store.js";
import type { CliIo } from "./cli.js";

export const RECEIVER_PATH = "/belege";
const DEFAULT_PORT = 4790;
const MIN_TOKEN_LENGTH = 32;
/**
 * The full check reads and verifies every receipt, so its verdict is kept for this long. Five
 * minutes keeps the cost low for a chain of many thousand receipts, while a changed receipt still
 * shows within a few minutes. `BELEGE_PRUEFABSTAND_SEKUNDEN` changes it.
 */
const DEFAULT_CHECK_INTERVAL_SECONDS = 300;
const MAX_CHECK_INTERVAL_SECONDS = 86_400;

function log(event: string, fields: Record<string, number | string> = {}): void {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...fields }));
}

/** Reads the receiver's settings; messages name a variable, never its value. */
export function receiverConfig(env: Record<string, string | undefined>) {
  const databaseUrl = env.BELEGE_DATABASE_URL?.trim();
  const token = env.BELEGE_TOKEN?.trim();
  const seed = env.BELEGE_SIGNING_KEY?.trim();
  if (!databaseUrl) throw new ConfigError("BELEGE_DATABASE_URL ist nicht gesetzt.");
  parseDatabaseUrl("BELEGE_DATABASE_URL", databaseUrl);
  if (!token || token.length < MIN_TOKEN_LENGTH)
    throw new ConfigError(`BELEGE_TOKEN braucht mindestens ${MIN_TOKEN_LENGTH} Zeichen.`);
  if (!seed) throw new ConfigError("BELEGE_SIGNING_KEY ist nicht gesetzt.");
  let signer: ReturnType<typeof createSigner>;
  try {
    signer = createSigner(seed);
  } catch {
    throw new ConfigError("BELEGE_SIGNING_KEY ist kein Schlüssel aus `belege schluessel`.");
  }
  const port = Number(env.BELEGE_PORT?.trim() || DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65_535)
    throw new ConfigError("BELEGE_PORT ist keine Portnummer.");
  const interval = Number(
    env.BELEGE_PRUEFABSTAND_SEKUNDEN?.trim() || DEFAULT_CHECK_INTERVAL_SECONDS,
  );
  if (!Number.isInteger(interval) || interval < 1 || interval > MAX_CHECK_INTERVAL_SECONDS)
    throw new ConfigError(
      `BELEGE_PRUEFABSTAND_SEKUNDEN braucht eine ganze Zahl von 1 bis ${MAX_CHECK_INTERVAL_SECONDS}.`,
    );
  return {
    databaseUrl,
    checkIntervalMs: interval * 1000,
    authorization: `Bearer ${token}`,
    signer,
    port,
    host: env.BELEGE_HOST?.trim() || "127.0.0.1",
  };
}

export const service: CliIo["service"] = {
  setUp: setUpStore,
  async readChain(databaseUrl) {
    parseDatabaseUrl("BELEGE_DATABASE_URL", databaseUrl);
    const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
    try {
      const entries = [];
      for await (const entry of readChain(pool)) entries.push(entry);
      return entries;
    } finally {
      await pool.end();
    }
  },
  async start(env) {
    const config = receiverConfig(env);
    const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 4 });
    await checkSigningKey(pool, config.signer);
    const server = createReceiver({
      path: RECEIVER_PATH,
      authorization: config.authorization,
      append: (events) => appendEvents(pool, config.signer, events),
      read: {
        status: createStatusCache({
          read: async () => {
            const entries = [];
            for await (const entry of readChain(pool)) entries.push(entry);
            return entries;
          },
          intervalMs: config.checkIntervalMs,
        }),
        receipted: (organisation, ids) => findReceipted(pool, organisation, ids),
        exportLines: () => exportLines(pool),
      },
      log,
    });
    server.listen(config.port, config.host);
    await once(server, "listening");
    log("belege.bereit", {
      adresse: `http://${config.host}:${config.port}${RECEIVER_PATH}`,
      schluessel: config.signer.keyId,
    });
    await Promise.race([once(process, "SIGTERM"), once(process, "SIGINT")]);
    server.close();
    await once(server, "close");
    await pool.end();
  },
};
