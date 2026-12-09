<!-- Übersetzt aus docs/self-host-secrets.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Checkliste für Geheimnisse beim Selbst-Hosten

[English](../self-host-secrets.md)

Pflicht- und optionale Zugangsdaten für Deploys mit veröffentlichten Images und mit Compose.

**Committe nie die `.env`, füge nie geheime Werte in Issues oder PRs ein und überschreibe nie eine vorhandene `.env`
ohne ausdrückliches Backup und Zustimmung des Betreibers.**

## Veröffentlichte Images: was der Installer ausfüllt

`bash install-images.sh` (ohne vorhandene `.env`) kopiert `.env.images.example` und füllt leere Schlüssel mit
`openssl`:

| Schlüssel                  | Füllung durch den Installer | Aufgabe                                                                               |
| -------------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`        | `openssl rand -hex 16`      | Passwort des Postgres-Eigentümers in Compose (Migrationen)                            |
| `POSTGRES_APP_PASSWORD`    | `openssl rand -hex 16`      | Passwort des App-Logins `paibot_app`, für den Row-Level-Security gilt                 |
| `BETTER_AUTH_SECRET`       | `openssl rand -hex 32`      | Signiert Anmeldung und Sitzungen                                                      |
| `ENCRYPTION_KEY`           | `openssl rand -hex 32`      | Verschlüsselt gespeicherte Zugangsdaten im Ruhezustand                                |
| `SCREEN_PROXY_SECRET`      | `openssl rand -hex 32`      | Signiert kurzlebige Bildschirm-Capabilities für `/novnc/*`                            |
| `SANDBOX_SUPERVISOR_TOKEN` | `openssl rand -hex 32`      | Anmeldung zwischen API und Sandbox-Supervisor                                         |
| `PAIBOT_UPDATER_TOKEN`     | `openssl rand -hex 32`      | Eigene Zugangsdaten des Updaters; ungenutzt, bis das Updater-Profil eingeschaltet ist |

Erneute Läufe **behalten** eine vorhandene `.env` (sie tauschen keine Geheimnisse aus). Sie ergänzen nur
`POSTGRES_APP_PASSWORD`, wenn es in einer älteren `.env` fehlt. Leere Pflichtschlüssel lassen die Prüfung durch
Compose weiterhin sicher fehlschlagen (`${VAR:?Set … in .env}`).

Von Hand erzeugen (in denselben Formen wie der Installer):

```bash
openssl rand -hex 16   # POSTGRES_PASSWORD, POSTGRES_APP_PASSWORD
openssl rand -hex 32   # BETTER_AUTH_SECRET, ENCRYPTION_KEY, SCREEN_PROXY_SECRET, SANDBOX_SUPERVISOR_TOKEN
```

Die `.env.example` des Source-Checkouts verlangt für `infra/compose/docker-compose.yml` ebenfalls
`POSTGRES_PASSWORD` und `POSTGRES_APP_PASSWORD` (dieselbe Form `openssl rand -hex 16`). Trage sie auf dem Host in
`DATABASE_MIGRATION_URL` und `DATABASE_URL` ein, wenn du das optionale Overlay `docker-compose.postgres-host.yml`
nutzt. Halte das Passwort URI-sicher: Compose setzt es genauso in `DATABASE_URL` ein wie der Images-Stack. Hex aus
`openssl rand` ist sicher, Zeichen wie `@ : / ? # %` sind es nicht.

Vorhandene `pgdata`-Volumes eines Source-Checkouts behalten Nutzer, Passwort und Datenbank aus der ersten
Initialisierung (oft das früher fest eingetragene `paibot` / `paibot`). Behalte diese Werte in der `.env` oder ändere
sie direkt mit `ALTER ROLE` bzw. durch Umbenennen. Erstelle das Volume nur nach einem Backup neu (oder wenn die Daten
entbehrlich sind). `docker compose down -v` löscht den gesamten Postgres-Zustand.

Die `.env.example` des Source-Checkouts verlangt in Kommentaren ein `ENCRYPTION_KEY` aus **64 Hex-Zeichen**. Der
Installer für veröffentlichte Images nutzt 32 Bytes Hex (64 Hex-Zeichen) über `openssl rand -hex 32`. Nimm in beiden
Fällen lieber lange, voneinander unabhängige Zufallswerte. Verwende keine Zeichenkette für mehrere Schlüssel.

## Regeln für unterschiedliche Werte

Diese Werte müssen **unabhängige** Zufallswerte sein (kopiere nicht dasselbe Geheimnis in mehrere Schlüssel):

- `BETTER_AUTH_SECRET`
- `ENCRYPTION_KEY`
- `SCREEN_PROXY_SECRET`
- `SANDBOX_SUPERVISOR_TOKEN`
- `PAIBOT_UPDATER_TOKEN` (nur wenn das Updater-Profil eingeschaltet ist; mindestens 32 Zeichen, ebenfalls
  verschieden von den vier oben)

Tauschst du `ENCRYPTION_KEY` aus, nachdem Zugangsdaten gespeichert wurden, lässt sich der alte Geheimtext nicht mehr
lesen. Behalte für ein vorhandenes Deployment den ursprünglichen Schlüssel, außer du willst verschlüsseltes Material
bewusst löschen.

Aus `ENCRYPTION_KEY` wird auch der Standard-Hauptschlüssel für die Verschlüsselung von Chats, Erinnerungen und
Dateien abgeleitet. Ein Wechsel macht also auch diese Inhalte unlesbar. Um Inhalte davon wegzubewegen, setze
`ENCRYPTION_MASTER_KEYS` und führe die Rotation aus [content-encryption.md](content-encryption.md) aus. Sie verpackt
die Space-Schlüssel neu, ohne Inhalte zurückzulassen. Lass `ENCRYPTION_KEY` danach unverändert: Gespeicherte
Zugangsdaten hängen weiter davon ab.

Mit `MASTER_KEY_PROVIDER=aws-kms` können diese und die übrigen Geheimnisse von API und Worker in der `.env` vom
Schlüsseldienst verpackt liegen statt im Klartext ([verpackte Einstellungen](content-encryption.md#umhüllte-einstellungen)).

## Optionale Schlüssel (leer lassen, wenn ungenutzt)

Aus `.env.images.example` (Images-Installer). Lass sie leer, wenn du sie nicht nutzt:

| Schlüssel                                                                 | Wann nötig                                                                                                |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`                                                      | OpenRouter-Modelle für das ganze Deployment                                                               |
| `TYPESAFE_API_KEY`                                                        | Optionaler Prüfer TypeSafe Jev Auto Review (`PAIBOT_AUTO_REVIEW_PROVIDER=jev`)                            |
| `DIGITALOCEAN_ACTION_GATEWAY_TOKEN`                                       | Verwalteter Katalog DigitalOcean Action Gateway                                                           |
| `MCP_OAUTH_DEFAULT_CLIENTS`                                               | Ersatz für die MCP-OAuth-Clients aus Admin → Server-Standards (enthält Geheimnisse)                       |
| `E2B_API_KEY` / `DAYTONA_API_KEY` / `BOAT_API_KEY` / `DIGITALOCEAN_TOKEN` | Entfernte Computer, wenn `SANDBOX_PROVIDER` nicht `docker` ist                                            |
| `EMAIL_PROVIDER` / `EMAIL_API_KEY` / `SMTP_URL` / `EMAIL_FROM`            | Optionale Konto-E-Mails über die Resend-API oder SMTP                                                     |
| `BOT_EMAIL_SMTP_URL`                                                      | Eigene TLS-SMTP-Verbindung zum Senden durch Bots; siehe [Bot-E-Mail](./self-host-inbound-email.md#senden) |
| `EXPO_ACCESS_TOKEN`                                                       | Mobile Push-Nachrichten, wenn das Expo-Projekt erweiterte Push-Sicherheit einschaltet                     |
| Tokens für Chat-Apps (Slack, Telegram, …)                                 | Nur wenn du diese Oberflächen einschaltest                                                                |

Die optionalen `APNS_VOIP_KEY_ID`, `APNS_VOIP_TEAM_ID` und `APNS_VOIP_PRIVATE_KEY` schalten
[VoIP-Klingeln unter iOS](./self-host-clients.md#eingehende-anrufe-auf-dem-handy) ein. Bewahre den Inhalt der `.p8`-Datei im
Geheimnis-Manager auf.

Leere optionale Schlüssel sind für einen minimalen Start mit veröffentlichten Images normal. Schlüssel für Pipedream
Connect stehen nur in der `.env.example` von Source und Compose, nicht im Images-Beispiel.

## Ablauf für Betreiber

```bash
bash install-images.sh --prepare-only   # creates .env + fills empties
# inspect key NAMES only if debugging; never log values
bash install-images.sh                  # pull + up; preserves .env
curl -fsS http://127.0.0.1:3100/internal/health
```

Wenn `sandbox` in `/internal/health` `"none"` ist oder der Supervisor nie gesund wird, prüfe, ob
`SANDBOX_SUPERVISOR_TOKEN` für den Weg mit Docker-Computern gesetzt und nicht leer ist. Ein fehlendes Token ist ein
Fehler bei der Einrichtung, kein Punkt zum „später optional nachschärfen“.

## Wiederherstellen, ohne Geheimnisse neu auszugeben

- Passwort für die Oberfläche verloren: Nutze die Wiederherstellung per SMTP, wenn sie eingerichtet ist. Sonst läuft
  die Wiederherstellung der Identität durch den Betreiber außerhalb der App (Datenbank). Tausche
  `BETTER_AUTH_SECRET` in einem laufenden Deployment möglichst nicht leichtfertig aus.
- `.env` verloren: nur aus dem Backup. Erzeugst du neue Zufallsgeheimnisse auf einem Volume, das noch Postgres-Daten
  enthält, passen Passwörter und Verschlüsselung nicht mehr zusammen.
- Host wechseln: Kopiere `.env` und Volumes zusammen. Behandle die `.env` beim Übertragen als geheimes Material.

## Verwandte Seiten

- [Selbst hosten](./self-host.md)
- [Konfiguration](./self-host-configuration.md)
- [Speicher und Verschlüsselung](./self-host-storage.md)

## Optionale Ablage für Zugangsdaten

Gespeicherte Zugangsdaten können ein selbst gehostetes Infisical nutzen, während kurzlebige Geheimnisse verschlüsselt
in Postgres bleiben. Siehe [Infisical einrichten, migrieren und zurückrollen](./infisical-secrets.md).
