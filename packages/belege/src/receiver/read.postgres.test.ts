// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditEvent, testSigner } from "../chain/fixtures.test-support.js";
import { parseExport } from "../chain/jsonl.js";
import { receiptEvent } from "../chain/receipt.js";
import { createStatusCache } from "../chain/status.js";
import { verifyChain } from "../chain/verify.js";
import { EXIT, runCli } from "../cli/cli.js";
import { exportLines } from "../store/export.js";
import { setUpStore, TABLE } from "../store/setup.js";
import { appendEvents, findReceipted, readChain } from "../store/store.js";
import { createReceiver } from "./receiver.js";

// The owner login: it creates and drops its own database and role. In CI DATABASE_URL is the
// restricted runtime login, which may do neither.
const databaseUrl = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
const describePostgres = process.env.VERIFY_DATABASE && databaseUrl ? describe : describe.skip;

describePostgres("reading the chain (PostgreSQL)", () => {
  const suffix = `${process.pid}_${Date.now()}`;
  const database = `paibot_belege_test_read_${suffix}`;
  const role = `belege_test_read_${suffix}`;
  const authorization = "Bearer test-token-test-token-test-token";
  const signer = testSigner();
  const interval = 300_000;
  let admin: pg.Client;
  let pool: pg.Pool;
  let server: ReturnType<typeof createReceiver>;
  let base: string;
  let time = Date.UTC(2026, 11, 8, 10);

  const events = (...ns: number[]) =>
    ns.map((n) => receiptEvent(auditEvent(n, { organizationId: n > 100 ? "org_2" : "org_1" })));
  const get = (path: string) => fetch(`${base}${path}`, { headers: { authorization } });
  const status = async () => (await get("/status")).json() as Promise<Record<string, unknown>>;

  /** Changes a receipt behind the lock, as someone with the table owner's rights could. */
  async function tamper(seq: number, from: string, to: string) {
    await admin.query(`ALTER TABLE ${TABLE} DISABLE TRIGGER ALL`);
    await admin.query(`UPDATE ${TABLE} SET body = replace(body, $1, $2) WHERE seq = $3`, [
      from,
      to,
      seq,
    ]);
    await admin.query(`ALTER TABLE ${TABLE} ENABLE TRIGGER ALL`);
  }

  beforeAll(async () => {
    const root = new pg.Client({ connectionString: databaseUrl });
    await root.connect();
    await root.query(`CREATE DATABASE ${database}`);
    await root.end();
    const url = new URL(databaseUrl!);
    url.pathname = `/${database}`;
    const adminUrl = url.toString();
    url.username = role;
    url.password = randomBytes(16).toString("hex");
    await setUpStore(adminUrl, url.toString());
    admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    pool = new pg.Pool({ connectionString: url.toString(), max: 4 });
    await appendEvents(pool, signer, events(1, 2, 3, 101, 102));

    const check = createStatusCache({
      read: async () => {
        const entries = [];
        for await (const entry of readChain(pool)) entries.push(entry);
        return entries;
      },
      intervalMs: interval,
      now: () => new Date(time),
    });
    server = createReceiver({
      path: "/belege",
      authorization,
      append: (batch) => appendEvents(pool, signer, batch),
      read: {
        status: check,
        receipted: (organisation, ids) => findReceipted(pool, organisation, ids),
        exportLines: () => exportLines(pool),
      },
      log: () => {},
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/belege`;
  });

  afterAll(async () => {
    server?.close();
    await pool?.end();
    await admin?.end();
    const root = new pg.Client({ connectionString: databaseUrl });
    await root.connect();
    await root.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await root.query(`DROP ROLE IF EXISTS ${role}`);
    await root.end();
  });

  it("reports a valid chain, and a broken one at the receipt that was changed", async () => {
    expect(await status()).toMatchObject({ zustand: "gueltig", anzahl: 6 });

    await tamper(3, "credential.created", "credential.deleted");
    // The remembered verdict holds inside the interval, the new one comes after it.
    expect(await status()).toMatchObject({ zustand: "gueltig" });
    time += interval + 1;
    expect(await status()).toMatchObject({
      zustand: "ungueltig",
      problem: { art: "inhalt", seq: 3 },
    });

    await tamper(3, "credential.deleted", "credential.created");
    time += interval + 1;
    expect(await status()).toMatchObject({ zustand: "gueltig" });
  });

  it("answers the lookup for the asked organization only", async () => {
    const lookup = async (organisation: string, ids: string[]) => {
      const response = await fetch(`${base}/belegt`, {
        method: "POST",
        headers: { authorization },
        body: JSON.stringify({ organisation, ids }),
      });
      return ((await response.json()) as { belegt: string[] }).belegt.sort();
    };
    const ids = ["evt_1", "evt_3", "evt_101", "evt_999"];
    expect(await lookup("org_1", ids)).toEqual(["evt_1", "evt_3"]);
    expect(await lookup("org_2", ids)).toEqual(["evt_101"]);
    expect(await lookup("org_3", ids)).toEqual([]);
  });

  it("exports a chain that `belege pruefen` calls valid, and keeps to its anchor while the chain grows", async () => {
    const lines = (await exportLines(pool))![Symbol.asyncIterator]();
    const header = await lines.next();
    await appendEvents(pool, signer, events(4, 5)); // arrives while the export runs
    let text = header.value as string;
    for (let next = await lines.next(); !next.done; next = await lines.next()) text += next.value;
    const parsed = parseExport(text);
    expect(parsed.entries).toHaveLength(parsed.header.anchor.seq);
    expect(verifyChain(parsed.entries, { anchor: parsed.header.anchor })).toMatchObject({
      ok: true,
    });

    const response = await get("/export");
    expect(response.status).toBe(200);
    const file = await response.text();
    const out: string[] = [];
    const code = await runCli(["pruefen", "kette.jsonl"], {
      env: {},
      readFile: async () => file,
      writeFile: async () => {},
      out: (line) => out.push(line),
      err: (line) => out.push(line),
      service: { setUp: async () => "", readChain: async () => [], start: async () => {} },
    });
    expect(code).toBe(EXIT.gueltig);
    expect(out.join("\n")).toMatch(/Kette gültig \(8 Belege geprüft\)/);
  });

  it("refuses a read without the token", async () => {
    expect((await fetch(`${base}/status`)).status).toBe(401);
    expect((await fetch(`${base}/export`)).status).toBe(401);
  });
});
