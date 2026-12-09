// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditEvent, testSigner } from "../chain/fixtures.test-support.js";
import { receiptEvent } from "../chain/receipt.js";
import { verifyChain } from "../chain/verify.js";
import { ConfigError } from "../config-error.js";
import { ROLE_MARK, setUpStore, TABLE } from "./setup.js";
import { appendEvents, EventMismatchError, readChain } from "./store.js";

// The owner login: it creates and drops its own database and role. In CI DATABASE_URL is the
// restricted runtime login, which may do neither.
const databaseUrl = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
const describePostgres = process.env.VERIFY_DATABASE && databaseUrl ? describe : describe.skip;

describePostgres("receipt chain (PostgreSQL)", () => {
  const suffix = `${process.pid}_${Date.now()}`;
  const database = `paibot_belege_test_${suffix}`;
  const role = `belege_test_${suffix}`;
  const signer = testSigner();
  let adminUrl: string;
  let receiverUrl: string;
  let admin: pg.Client;
  let pool: pg.Pool;

  beforeAll(async () => {
    const server = new pg.Client({ connectionString: databaseUrl });
    await server.connect();
    await server.query(`CREATE DATABASE ${database}`);
    await server.end();
    const url = new URL(databaseUrl!);
    url.pathname = `/${database}`;
    adminUrl = url.toString();
    url.username = role;
    url.password = randomBytes(16).toString("hex");
    receiverUrl = url.toString();
    await setUpStore(adminUrl, receiverUrl);
    admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    pool = new pg.Pool({ connectionString: receiverUrl, max: 4 });
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.end();
    const server = new pg.Client({ connectionString: databaseUrl });
    await server.connect();
    await server.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await server.query(`DROP ROLE IF EXISTS ${role}`);
    await server.end();
  });

  const events = (...ns: number[]) => ns.map((n) => receiptEvent(auditEvent(n)));

  it("appends a resent event once and keeps a chain that verifies", async () => {
    expect(await appendEvents(pool, signer, events(1, 2))).toEqual({ added: 2, duplicates: 0 });
    expect(await appendEvents(pool, signer, events(2, 3, 3))).toEqual({ added: 1, duplicates: 2 });

    const chain = [];
    for await (const entry of readChain(pool, 2)) chain.push(entry);
    expect(chain.map((entry) => entry.body.art === "ereignis" && entry.body.ereignis.id)).toEqual([
      false,
      "evt_1",
      "evt_2",
      "evt_3",
    ]);
    expect(verifyChain(chain).ok).toBe(true);
  });

  it("never forks the chain when two appends run at once", async () => {
    await Promise.all([
      appendEvents(pool, signer, events(10, 11)),
      appendEvents(pool, signer, events(20, 21)),
    ]);
    const chain = [];
    for await (const entry of readChain(pool)) chain.push(entry);
    expect(verifyChain(chain)).toMatchObject({ ok: true, checked: 8 });
  });

  it("refuses a signing key the chain did not start with", async () => {
    await expect(appendEvents(pool, testSigner(), events(30))).rejects.toThrow(
      /passt nicht zur Kette/,
    );
  });

  it("stops even the table owner from changing, removing or emptying receipts", async () => {
    for (const statement of [
      `UPDATE ${TABLE} SET key_id = 'x' WHERE seq = 2`,
      `DELETE FROM ${TABLE} WHERE seq = 2`,
      `TRUNCATE ${TABLE}`,
    ])
      await expect(admin.query(statement)).rejects.toThrow(/Belege sind unveränderlich/);
  });

  it("lets the receiver's role read and append only", async () => {
    for (const statement of [
      `UPDATE ${TABLE} SET key_id = 'x'`,
      `DELETE FROM ${TABLE}`,
      `TRUNCATE ${TABLE}`,
    ])
      await expect(pool.query(statement)).rejects.toMatchObject({ code: "42501" });
    await expect(pool.query(`ALTER TABLE ${TABLE} DISABLE TRIGGER ALL`)).rejects.toMatchObject({
      code: "42501",
    });
  });

  it("sets up again without change, and never for the role that runs the setup", async () => {
    await setUpStore(adminUrl, receiverUrl);
    const { rows } = await admin.query(`SELECT count(*)::int AS n FROM ${TABLE}`);
    expect(rows[0].n).toBe(8);
    await expect(setUpStore(adminUrl, adminUrl)).rejects.toBeInstanceOf(ConfigError);
  });

  it("stores a SCRAM verifier for the role, never the password", async () => {
    const { rows } = await admin.query("SELECT rolpassword FROM pg_authid WHERE rolname = $1", [
      role,
    ]);
    expect(rows[0].rolpassword).toMatch(/^SCRAM-SHA-256\$4096:/);
    expect((await pool.query("SELECT 1 AS ok")).rows[0].ok).toBe(1);
  });

  it("refuses a known event id that comes with other content, and appends nothing", async () => {
    await appendEvents(pool, signer, events(40));
    const before = await admin.query(`SELECT count(*)::int AS n FROM ${TABLE}`);
    await expect(
      appendEvents(pool, signer, [
        ...events(41),
        receiptEvent(auditEvent(40, { action: "credential.deleted" })),
      ]),
    ).rejects.toBeInstanceOf(EventMismatchError);
    const after = await admin.query(`SELECT count(*)::int AS n FROM ${TABLE}`);
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });

  describe("a role that exists already", () => {
    const urlFor = (name: string) => {
      const url = new URL(receiverUrl);
      url.username = name;
      url.password = randomBytes(16).toString("hex");
      return url.toString();
    };
    const created: string[] = [];
    const newRole = async (name: string, statement: string, mark = false) => {
      created.push(name);
      await admin.query(`CREATE ROLE ${name} LOGIN PASSWORD 'x'`);
      if (mark) await admin.query(`COMMENT ON ROLE ${name} IS '${ROLE_MARK}'`);
      if (statement) await admin.query(statement);
      return urlFor(name);
    };
    afterAll(async () => {
      for (const name of created) {
        await admin.query(`DROP OWNED BY ${name}`);
        await admin.query(`DROP ROLE ${name}`);
      }
    });

    it("is not taken over when `einrichten` did not create it", async () => {
      const url = await newRole(`${role}_fremd`, "");
      const before = await admin.query("SELECT rolpassword FROM pg_authid WHERE rolname = $1", [
        `${role}_fremd`,
      ]);
      await expect(setUpStore(adminUrl, url)).rejects.toThrow(/nicht von `belege einrichten`/);
      const { rows } = await admin.query("SELECT rolpassword FROM pg_authid WHERE rolname = $1", [
        `${role}_fremd`,
      ]);
      expect(rows[0].rolpassword).toBe(before.rows[0].rolpassword);
    });

    it("is not taken over with a membership, an own object or a right elsewhere", async () => {
      for (const [name, statement, reason] of [
        ["mitglied", `GRANT pg_monitor TO ${role}_mitglied`, /Mitgliedschaften/],
        [
          "objekt",
          `CREATE TABLE public.${role}_objekt (a int); ALTER TABLE public.${role}_objekt OWNER TO ${role}_objekt`,
          /Objekte oder Rechte/,
        ],
        [
          "recht",
          `CREATE TABLE public.${role}_recht (a int); GRANT SELECT ON public.${role}_recht TO ${role}_recht`,
          /Objekte oder Rechte/,
        ],
      ] as const) {
        const url = await newRole(`${role}_${name}`, statement, true);
        await expect(setUpStore(adminUrl, url)).rejects.toThrow(reason);
      }
      await admin.query(`DROP TABLE public.${role}_objekt, public.${role}_recht`);
    });

    it("is taken over again when `einrichten` created it and nothing was added", async () => {
      await expect(setUpStore(adminUrl, urlFor(role))).resolves.toBe(role);
    });
  });
});
