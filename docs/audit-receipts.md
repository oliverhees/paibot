<!-- PaiBot: own page. -->

# Audit log receipts

## What it is for

PaiBot already keeps an [audit log](./self-host-audit-log.md): who took, allowed or denied which consequential action. Receipts copy each of these events into a separate chain. Every receipt carries a checksum, the checksum of the receipt before it, and a signature.

This lets you show later that receipts were not changed, removed or inserted after they were recorded, provided you kept an anchor outside the database (see Limits). You export the chain and check the file with one command, on another machine too and without a database.

Receipts are for operators of their own installation. They stay off until you set them up. Once they run, the app's [activity log](#in-the-app) shows whether the chain holds.

## How to use it

Every command runs in the PaiBot folder:

```bash
pnpm --filter @paibot/belege belege <command>
```

1. **Create a key:** `belege schluessel` prints a line `BELEGE_SIGNING_KEY=…`. Keep it like a password.
2. **Set up:** `belege einrichten` creates the table `paibot_belege.belege`, its lock and a database role of its own in the PaiBot database. It needs `BELEGE_ADMIN_DATABASE_URL` and `BELEGE_DATABASE_URL` (see Settings). Running it again is safe.
3. **Start the receiver:** `belege starten` takes the events. It runs until you stop it and belongs in your process manager like the other services.
4. **Turn on forwarding:** on the PaiBot server set `AUDIT_LOG_WEBHOOK_URL=http://127.0.0.1:4790/belege` and `AUDIT_LOG_WEBHOOK_AUTHORIZATION=Bearer <BELEGE_TOKEN>`, then restart it.
5. **Export:** `belege export /path/chain.jsonl` writes the whole chain to a file and prints the **anchor**. It never overwrites an existing file.
6. **Keep the anchor:** store it away from the server, for example in a password manager or a ticket. Only with it do missing receipts at the end of the chain, or a chain replaced as a whole, show up.
7. **Check:** `belege pruefen /path/chain.jsonl --anker '<anchor>'` (or `--anker anchor.json`). `belege anker /path/chain.jsonl` checks the file and prints its current anchor.

What the check returns:

| Exit code | Meaning                                                            |
| --------- | ------------------------------------------------------------------ |
| 0         | The chain is valid                                                 |
| 1         | The chain is invalid; the command names the first bad receipt      |
| 2         | Wrong call, file or anchor                                         |
| 4         | The file holds receipts from a newer version; it cannot be checked |

## In the app

Open **Settings, Organization**, then the menu in the header and **Activity log**. With receipts running, the page shows:

- **A box at the top.** Green "Receipt chain valid" with the time of the last check (and, for the operator, the number of receipts). "Valid" always comes with a reminder: without a saved anchor, missing receipts at the end of the chain, or a chain replaced as a whole, do not show, so keep the anchor away from the server. Red "Receipt chain broken at receipt N" when a receipt no longer matches (changed, removed or swapped); then compare with an older export and your anchor. Grey "Receipts are not set up" when forwarding is off, "No receipts yet" while the chain is empty, and "Receipts cannot be reached right now" when the receipt service does not answer.
- **A tick "Receipted" on each entry** that has a receipt. An entry without a tick is not a warning: new events get their receipt one to one and a half minutes later.
- **An "Export receipts" button for the operator.** It downloads the whole chain as a file and then shows the **anchor**. Copy it and keep it away from the server (see Limits). Only an address in `PAIBOT_ADMIN_EMAILS` sees this button, because the chain holds the ids of every organization. Everyone who may read the activity log sees the box and the ticks; a member sees the ticks only for their own entries.

![Settings, Organization, Activity log with the receipt chain valid, the exported anchor and ticks on the entries](assets/screenshots/en/audit-receipts-log.webp)

The app does not check the chain itself. The receipt service checks it and remembers the result for five minutes (`BELEGE_PRUEFABSTAND_SEKUNDEN`), so a changed receipt shows up within a few minutes, not at once. The box names the time of the check. Exporting is recorded in the audit log as `audit_receipts.exported`.

## Settings

| Variable                          | Purpose                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `BELEGE_DATABASE_URL`             | The receiver's connection, with its own user and password. That user may only read and append.     |
| `BELEGE_ADMIN_DATABASE_URL`       | Only for `einrichten`: a user that may create roles. It becomes the table's owner.                 |
| `BELEGE_TOKEN`                    | The forwarding secret, at least 32 characters. Same value as in `AUDIT_LOG_WEBHOOK_AUTHORIZATION`. |
| `BELEGE_SIGNING_KEY`              | The signing key from `belege schluessel`.                                                          |
| `BELEGE_PORT`, `BELEGE_HOST`      | The receiver's address, by default `127.0.0.1:4790`.                                               |
| `BELEGE_PRUEFABSTAND_SEKUNDEN`    | How long the receiver remembers the result of the full check, 1 to 86400 seconds. Default 300.     |
| `AUDIT_LOG_WEBHOOK_URL`           | The switch on the PaiBot server: without it nothing reaches the chain.                             |
| `AUDIT_LOG_WEBHOOK_AUTHORIZATION` | `Bearer ` followed by your `BELEGE_TOKEN`.                                                         |

You can create a token with `openssl rand -hex 32`.

## How it works

- The PaiBot server sends new events to the receiver one to one and a half minutes after writing them, oldest first. If that fails, it sends them again later.
- The receiver accepts calls with the right token only. The same token lets the PaiBot server read the status, ask which events have a receipt, and fetch the export; the app never connects to the receipt database itself, and the PaiBot server finds the receiver through `AUDIT_LOG_WEBHOOK_URL`.
- An event already in the chain never makes a second receipt.
- A receipt holds only: the event id, the kind of action, its outcome, the actor's kind and id, the target's kind and id, the organization, the time, and a checksum of the whole event. It **never** holds IP addresses, browser details, email addresses, names or content.
- The chain's first receipt names the public key. Every later receipt names its predecessor's checksum and is signed with that key.
- The database refuses every change, removal and emptying of the table, as long as its owner does not switch the lock off. The receiver's role may only read and append. `belege einrichten` takes over an existing user only if it created that user itself and the user has no memberships, own objects or foreign rights.
- Receipts are never deleted automatically.

## Limits

- The chain shows whether receipts were changed, removed or inserted **after they were recorded**. It does not show that PaiBot reported every action: what the audit log does not record (read-only calls, for example) is not in the chain either.
- An event reaches the chain one to one and a half minutes after the action, later during an outage. Someone who can write to the audit log in that time can change the event first.
- Without a kept anchor, missing receipts at the end, or a chain rewritten as a whole by someone with the key, do not show.
- Whoever holds the signing key can rewrite every receipt after the position of the last anchor, and the check with that anchor still says "valid". Keep new anchors regularly, and the key apart from the database.
- If the receiver is down for longer than the audit log's retention (`AUDIT_EVENT_RETENTION_DAYS`, default 365 days), PaiBot deletes events before they arrive. Retention ignores the forwarding position. Watch the server log for `audit.event.forward_failed`.
- Whoever may write to the table `audit_event_forwardings` can move the forwarding position ahead and so skip events.
- With `BELEGE_HOST` on an address other than `127.0.0.1`, the bearer token crosses the network unencrypted. Put `https` in front, or keep the receiver on `127.0.0.1`.
- Whoever runs the database as superuser or as the table's owner can switch the lock off or remove the table. A check against the anchor shows this afterwards; it does not prevent it.
- There is one key per chain. Changing it is not possible yet; the receiver does not start with another key.
- Forwarding has one destination. If you already send the audit log to a SIEM, you cannot do both.
- Without `https` the PaiBot server only forwards to `localhost`. A receiver in another container needs an `https` address.
- The legal side (retention, data protection) has not been reviewed.

## Troubleshooting

| Message or sign                                       | Cause and fix                                                                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `… ist nicht gesetzt` on start                        | The named variable is missing.                                                                                                                                                                                           |
| `BELEGE_SIGNING_KEY passt nicht zur Kette`            | The configured key is not the one the chain started with. Put the original key back.                                                                                                                                     |
| Server log `audit.event.forward_failed`, `status 401` | `AUDIT_LOG_WEBHOOK_AUTHORIZATION` is not exactly `Bearer ` plus `BELEGE_TOKEN`.                                                                                                                                          |
| `status 409` in the server log                        | A known event id came with other content. The receiver's log shows `belege.abweichend`. Nothing was appended; look into the cause.                                                                                       |
| `status 400` in the server log                        | An event has an unexpected shape, often after an update. Nothing is lost; the server sends it again. Report it.                                                                                                          |
| Server log names `TypeError` or `ECONNREFUSED`        | The receiver is not running, or runs at another address.                                                                                                                                                                 |
| `einrichten` asks for another user                    | `BELEGE_DATABASE_URL` and `BELEGE_ADMIN_DATABASE_URL` need different users.                                                                                                                                              |
| `Kette ungültig ab Beleg N`                           | From receipt N on, content, signature or link do not match. Compare with an older export and the anchor.                                                                                                                 |
| Box "Receipts cannot be reached right now"            | The receiver is not running, runs at another address than `AUDIT_LOG_WEBHOOK_URL`, or `AUDIT_LOG_WEBHOOK_AUTHORIZATION` is not exactly `Bearer ` plus `BELEGE_TOKEN`. The server log shows `audit.receipts.unreachable`. |
