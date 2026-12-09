// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: the append-only lock follows the earlier PaiBot
// (packages/db/drizzle/0002_nur_anhaengen.sql and packages/db/src/rollen.ts, by Oliver Hees).
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import pg from "pg";
import { ConfigError } from "../config-error.js";
import { parseDatabaseUrl } from "./database-url.js";

export const SCHEMA = "paibot_belege";
export const TABLE = `${SCHEMA}.belege`;

/** Marks a role that `einrichten` created, so a role that was there before is never taken over. */
export const ROLE_MARK = "paibot-belege: von einrichten angelegt";

const SCRAM_ITERATIONS = 4096;

/**
 * The SCRAM-SHA-256 verifier of a password, as PostgreSQL stores it. Sending the verifier keeps
 * the password out of the server's statement log (`log_statement = ddl`).
 */
export function scramVerifier(password: string, salt: Buffer = randomBytes(16)): string {
  const hmac = (key: Buffer, text: string) => createHmac("sha256", key).update(text).digest();
  const salted = pbkdf2Sync(password, salt, SCRAM_ITERATIONS, 32, "sha256");
  const storedKey = createHash("sha256").update(hmac(salted, "Client Key")).digest();
  const serverKey = hmac(salted, "Server Key");
  return `SCRAM-SHA-256$${SCRAM_ITERATIONS}:${salt.toString("base64")}$${storedKey.toString("base64")}:${serverKey.toString("base64")}`;
}

/** Statements that are safe to run again: a second run changes nothing. */
const SETUP = `
CREATE SCHEMA IF NOT EXISTS ${SCHEMA};
REVOKE ALL ON SCHEMA ${SCHEMA} FROM PUBLIC;
CREATE TABLE IF NOT EXISTS ${TABLE} (
  seq bigint PRIMARY KEY CHECK (seq > 0),
  ereignis_id text UNIQUE,
  body text NOT NULL,
  prev_hash text UNIQUE,
  hash text NOT NULL UNIQUE,
  key_id text NOT NULL,
  signature text NOT NULL,
  aufgenommen_am timestamptz NOT NULL DEFAULT now(),
  CHECK ((seq = 1) = (prev_hash IS NULL)),
  CHECK ((seq = 1) = (ereignis_id IS NULL))
);
REVOKE ALL ON ${TABLE} FROM PUBLIC;
CREATE OR REPLACE FUNCTION ${SCHEMA}.unveraenderlich() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Belege sind unveränderlich: % ist nicht erlaubt.', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;
CREATE OR REPLACE TRIGGER belege_kein_update_delete
  BEFORE UPDATE OR DELETE ON ${TABLE}
  FOR EACH ROW EXECUTE FUNCTION ${SCHEMA}.unveraenderlich();
CREATE OR REPLACE TRIGGER belege_kein_truncate
  BEFORE TRUNCATE ON ${TABLE}
  FOR EACH STATEMENT EXECUTE FUNCTION ${SCHEMA}.unveraenderlich();
`;

/**
 * Creates the table, its lock and the role that may only read and append. The role comes from
 * the receiver's own connection URL; it must not be the role that runs this setup, because the
 * table's owner could switch the lock off.
 */
export async function setUpStore(adminUrl: string, receiverUrl: string): Promise<string> {
  const receiver = parseDatabaseUrl("BELEGE_DATABASE_URL", receiverUrl);
  parseDatabaseUrl("BELEGE_ADMIN_DATABASE_URL", adminUrl);
  let role: string;
  let password: string;
  try {
    role = decodeURIComponent(receiver.username);
    password = decodeURIComponent(receiver.password);
  } catch {
    throw new ConfigError("BELEGE_DATABASE_URL ist keine gültige URL.");
  }
  if (!role || !password)
    throw new ConfigError("BELEGE_DATABASE_URL braucht einen eigenen Benutzer mit Passwort.");
  // PostgreSQL prepares a password with SASLprep before it derives the verifier; only ASCII
  // gives the same verifier here.
  if (!/^[\x21-\x7e]+$/.test(password))
    throw new ConfigError("BELEGE_DATABASE_URL: das Passwort darf nur ASCII-Zeichen enthalten.");
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ name: string }>("SELECT current_user AS name");
    if (rows[0]?.name === role)
      throw new ConfigError(
        "BELEGE_DATABASE_URL braucht einen anderen Benutzer als BELEGE_ADMIN_DATABASE_URL.",
      );
    await client.query("BEGIN");
    const quotedRole = client.escapeIdentifier(role);
    const exists = await client.query<{ oid: number }>(
      "SELECT oid FROM pg_roles WHERE rolname = $1",
      [role],
    );
    const existing = exists.rows[0];
    if (existing) await assertOwnRole(client, existing.oid);
    await client.query(
      `${existing ? "ALTER" : "CREATE"} ROLE ${quotedRole} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD ${client.escapeLiteral(scramVerifier(password))}`,
    );
    await client.query(`COMMENT ON ROLE ${quotedRole} IS ${client.escapeLiteral(ROLE_MARK)}`);
    await client.query(SETUP);
    await client.query(`GRANT USAGE ON SCHEMA ${SCHEMA} TO ${quotedRole}`);
    await client.query(`REVOKE ALL ON ${TABLE} FROM ${quotedRole}`);
    await client.query(`GRANT SELECT, INSERT ON ${TABLE} TO ${quotedRole}`);
    await client.query("COMMIT");
    return role;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * A role that exists already is taken over only when an earlier `einrichten` created it and
 * nothing has been added to it since: no membership, no object of its own, no right outside the
 * schema. Otherwise the role is someone else's (the app's, for example) and would be changed.
 */
async function assertOwnRole(client: pg.Client, roleOid: number): Promise<void> {
  const refuse = (reason: string) =>
    new ConfigError(
      `BELEGE_DATABASE_URL nennt einen Benutzer, der schon besteht und ${reason}. Nimm einen neuen Benutzer.`,
    );
  const mark = await client.query<{ mark: string | null }>(
    "SELECT shobj_description($1::oid, 'pg_authid') AS mark",
    [roleOid],
  );
  if (mark.rows[0]?.mark !== ROLE_MARK) throw refuse("nicht von `belege einrichten` stammt");
  const members = await client.query(
    "SELECT 1 FROM pg_auth_members WHERE member = $1 OR roleid = $1",
    [roleOid],
  );
  if (members.rowCount) throw refuse("Mitgliedschaften in anderen Rollen hat");
  // Owned objects and rights in this database and in the shared catalogs, except the rights on
  // this schema and table that `einrichten` itself grants.
  const foreign = await client.query(
    `SELECT 1 FROM pg_shdepend d
     WHERE d.refclassid = 'pg_authid'::regclass AND d.refobjid = $1
       AND d.dbid IN (0, (SELECT oid FROM pg_database WHERE datname = current_database()))
       AND NOT (d.deptype = 'a' AND (
         (d.classid = 'pg_namespace'::regclass AND d.objid = to_regnamespace($2)::oid)
         OR (d.classid = 'pg_class'::regclass AND d.objid = to_regclass($3)::oid)))`,
    [roleOid, SCHEMA, TABLE],
  );
  if (foreign.rowCount) throw refuse("Objekte oder Rechte außerhalb von paibot_belege hat");
}
