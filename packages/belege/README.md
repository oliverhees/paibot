# @paibot/belege

PaiBot. Mirrors the audit
log's forwarded events into an append-only, hash-linked and signed chain, exports it as JSON Lines
and checks an export without a database. User guide: [docs/audit-receipts.md](../../docs/audit-receipts.md)
([Deutsch](../../docs/de-DE/audit-receipts.md)).

## Layout

| Folder      | What                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------- |
| `chain/`    | Canonical JSON (RFC 8785), hash, Ed25519, receipt body, verifier, export format. No database. |
| `store/`    | Setup SQL (schema, lock, role) and append/read in Postgres.                                   |
| `receiver/` | The HTTP endpoint the audit forwarder posts to.                                               |
| `cli/`      | The `belege` command; `service.ts` wires the real database and receiver.                      |

## Source and why it is a separate process

- Source: `AUDIT_LOG_WEBHOOK_URL` (`packages/adapters/src/webhooks/audit-forwarding.ts`). The forwarder
  posts JSON Lines, oldest first by `(createdAt, id)`, up to 500 per post, about 60 s after the write
  (`SETTLE_MS`), at least once, with the fixed header `AUDIT_LOG_WEBHOOK_AUTHORIZATION` and no
  signature; plain `http` only to loopback; no redirects; a failed post is retried with backoff.
- A separate process needs no change to the base project's code, and its connection uses a role that may only
  `SELECT` and `INSERT` on `paibot_belege.belege` and nothing else.
- The receiver answers 2xx only after the whole post is in the chain; any unreadable line rejects the
  post (400), so a format change upstream stops the chain instead of skipping events.

## Data model

Table `paibot_belege.belege`: `seq` (primary key), `ereignis_id` (unique, null for the start
receipt), `body` (JSON text), `prev_hash` (unique, null only for `seq = 1`), `hash` (unique),
`key_id`, `signature`, `aufgenommen_am`. Triggers refuse `UPDATE`, `DELETE` and `TRUNCATE`.

Body of an event receipt (keys sorted when hashed):

```json
{
  "v": 1,
  "seq": 2,
  "prev": "sha256:…",
  "art": "ereignis",
  "ereignis": {
    "id": "…",
    "zeit": "…",
    "organisation": "…",
    "aktion": "tool.call",
    "ergebnis": "success",
    "akteur": { "art": "user", "id": "…" },
    "ziel": { "art": "credential", "id": "…" },
    "pruefsumme": "sha256:…"
  }
}
```

`seq = 1` is the start receipt (`art: "start"`, `prev: null`, `schluessel: { keyId, publicKey }`).
`pruefsumme` is SHA-256 over the canonical form of the whole forwarded event, so the event can be
matched against the audit log's own export without storing its personal fields. Limit: the event is
read with `JSON.parse`, which rounds integers above 2^53 (also in `metadata`), so the checksum of an
event with such a number cannot be recomputed from the audit log's own text.

## Hash, signature, lock

- `hash = "sha256:" + hex(SHA-256("pb-audit-beleg/v1\n" + canonical(body)))`
- `signature = base64url(Ed25519(seed, 32 raw bytes of hash))`, `keyId` = first 8 bytes of
  SHA-256 of the public key.
- Appends hold `pg_advisory_xact_lock(0x50414942, 192)` with `lock_timeout = 10s`, read the head,
  skip ids already present and insert in one transaction.
- The role's password is sent as a SCRAM-SHA-256 verifier computed in the CLI, so it never reaches the
  server's statement log; for that the password must be ASCII (PostgreSQL would prepare other
  characters with SASLprep first). `einrichten` marks a role it created with `COMMENT ON ROLE` and
  takes over an existing role only with that mark, no memberships and no objects or rights outside
  `paibot_belege`. A known event id with another `pruefsumme` rejects the post (409,
  `belege.abweichend`); a post holds at most 1000 events (413).
- The signing key comes from `BELEGE_SIGNING_KEY`. Stored encrypted it would still need a master key
  from the environment, so the environment is the simpler place. Messages name the variable, never
  its value. The receiver refuses to start when the key is not the chain's start key.

## Export

Line 1: `{"anchor":{…},"format":"pb-belege-audit","keyId":"…","publicKey":"…","v":1}`, then one
receipt per line (`body`, `hash`, `keyId`, `seq`, `signature`), all in canonical form. The verifier
takes the key from the start receipt; the header key is only compared.

## Tests

`pnpm exec vitest run packages/belege/src`. The Postgres file runs with `VERIFY_DATABASE=1` and
`DATABASE_URL`; it creates and drops its own database `paibot_belege_test_*` and role
`belege_test_*`. `receiver.test.ts` posts with the audit log's real `createAuditEventForwarder`, so a change
in the forwarded format fails there.

## Taken from the earlier PaiBot

By Oliver Hees, adapted: `canonical.ts`, `hash.ts`, `signing.ts`, `verify.ts`, `jsonl.ts`, the exit
codes of `cli.ts` (`packages/receipts/src/`, `packages/crypto/src/signing.ts`) and the trigger of
`packages/db/drizzle/0002_nur_anhaengen.sql`. Each file names its source.

## Reading (for the app's activity log)

The receiver also answers three reads under the receiver path, with the same bearer token as the
forwarder (compared in constant time). They exist so the API can show receipts without ever
connecting to `paibot_belege`; the role stays read and append only.

| Call                 | Answer                                                                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET <path>/status`  | `{ zustand: "leer" \| "gueltig" \| "ungueltig", anzahl, geprueftAm, problem?: { art, seq? } }`. The verdict of the full check (`verifyChain`), remembered for `BELEGE_PRUEFABSTAND_SEKUNDEN` (default 300, at most 86400). Calls during a check wait for it. |
| `POST <path>/belegt` | Body `{ organisation, ids: [...] }` (at most 500 ids, no other fields). Answer `{ belegt: [...] }`: the ids that have a receipt of that organization. Receipts of other organizations never count.                                                           |
| `GET <path>/export`  | The same JSON Lines as `belege export` (header with anchor, one receipt per line), streamed page by page. The anchor names the newest receipt at the start; later receipts stay out. 409 while the chain is empty.                                           |

Why five minutes: the check reads and verifies every receipt, so its cost grows with the chain; a
changed receipt still shows within a few minutes, and the answer carries the time of the check.
Failures answer 503 with a fixed text, never a database message.
