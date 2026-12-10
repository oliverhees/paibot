<!-- Übersetzt aus docs/self-host-configuration.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Konfiguration

[English](../self-host-configuration.md)

PaiBot liest seine Einstellungen aus Umgebungsvariablen. Sie stehen normalerweise in der Datei `.env` neben der Compose-Datei.

## Wo die Einstellungen stehen

Jeder Dienst liest seine Einstellungen beim Start. Starte deshalb nach jeder Änderung die Dienste neu, die diese Einstellung lesen. `.env.example` (Quellcode-Checkout) und `.env.images.example` (veröffentlichte Images) listen die gängigen Einstellungen mit kurzen Hinweisen auf.

Committe `.env` nicht. Gib OpenRouter-Schlüssel und Anbieter-Tokens nie in Git, in Logs oder im Chat weiter.

## Einstellungen mit frei gewählten Namen

Die Compose-Dateien geben der API und dem Worker nicht die ganze `.env`, sondern nur die Einstellungen, die der jeweilige Dienst liest, einzeln mit Namen. Eine Einstellung, deren Namen du selbst wählst, zum Beispiel `TELEGRAM_BOT_TOKEN_<NAME>` oder `PHOTON_PROJECT_ID_<NAME>`, braucht deshalb eine eigene Zeile. Trage sie unter `environment` von `api` und `worker` ein, in einer Override-Datei, die nach der Basisdatei eingebunden wird (und in `PAIBOT_COMPOSE_FILE`, wenn der Updater aktiv ist). Lass den Wert leer, dann füllt Compose ihn aus `.env`. `install-images.sh` nennt jede `.env`-Einstellung, die kein Container erhält.

```yaml
# docker-compose.override.yml
services:
  api:
    environment:
      TELEGRAM_BOT_TOKEN_SUPPORT:
      TELEGRAM_WEBHOOK_SECRET_TOKEN_SUPPORT:
  worker:
    environment:
      TELEGRAM_BOT_TOKEN_SUPPORT:
      TELEGRAM_WEBHOOK_SECRET_TOKEN_SUPPORT:
```

`install-images.sh` bindet eine `docker-compose.override.yml` neben sich automatisch ein. Füge in deinen eigenen Befehlen `-f docker-compose.override.yml` nach der Basisdatei hinzu.

## Grundeinstellungen

Alle sind optional:

```env
PAIBOT_EXTRA_AUTH_ORIGINS=   # extra origins allowed to sign in and call the API; see below
SIGNUPS_ENABLED=true
SIGNUP_ALLOWLIST=you@example.com,@company.com
SCIM_BEARER_TOKEN=        # lets your identity provider add and remove accounts; see self-host-accounts.md
SANDBOX_PROVIDER=docker   # none, docker, e2b, novita, daytona, createos, boat, boxd, instabox, digitalocean, wuying, incus, exe, local-vm, kubernetes, railway; desktop runs commands on this host; keep fake only for pnpm test. Each provider's own keys are in .env.example.
AGENT_RUNTIME=pi          # Keep scripted only for pnpm test.
WAKEUP_DRIVER=graphile
SANDBOX_IDLE_MS=600000    # pause or stop after 10 minutes idle; 0 disables idle sleep
# Set 0 when self-hosting with Docker, where an idle computer costs nothing, to keep long-running apps and sessions up.
# E2B, CreateOS and Boat still apply their own timeouts.
COMPUTER_MAX_ACTIVE_MS=7200000 # uptime cap for providers that bill while running; minimum 60000; 0 disables
COMPUTER_MAX_ACTIVE_UNBILLED_MS=0 # uptime cap for providers that do not bill while running (Docker, Kubernetes, Incus); minimum 60000; 0 (default) disables; needs SANDBOX_IDLE_MS on
SANDBOX_COMMAND_TIMEOUT_MS=300000 # stop a shell command after 5 minutes; values above 3600000 (1 hour) use 3600000
MAX_TOOL_CALLS_PER_TURN=  # optional Pi turn tool-call fuse; unset/0 = unlimited; any non-integer fails at startup
PAIBOT_MESSAGE_USER_MAX_CHARS=500 # message_user length cap; narration stays at 500
PAIBOT_BOT_MEMORY_MAX_KB=4 # what a bot may save in its MEMORY.md; each turn carries up to 32 KB of memory, or 4x this when larger
E2B_API_KEY=              # when SANDBOX_PROVIDER=e2b
NOVITA_API_KEY=           # when SANDBOX_PROVIDER=novita; build its template first
DAYTONA_API_KEY=          # when SANDBOX_PROVIDER=daytona
CREATEOS_SANDBOX_API_KEY= # when SANDBOX_PROVIDER=createos
BOAT_API_KEY=             # when SANDBOX_PROVIDER=boat
```

`STUCK_WORK_NOTIFY_AFTER_MS` (Standard `14400000`, 4 Stunden) legt fest, wie lange ein Lauf in der Warteschlange stehen darf, bevor der Worker eine „wartet noch“-Erinnerung sendet. `STUCK_WORK_EXPIRE_AFTER_MS` (Standard `86400000`, 24 Stunden) legt fest, wann der Worker den Lauf beendet, im Thread eine Statuszeile hinterlässt und den Computer des Bots freigibt. Beide nehmen Millisekunden von `60000` bis `2592000000` (30 Tage); jeder andere Wert behält den Standard. Liegt das Ablaufen unter der Erinnerungszeit, entfällt die Erinnerung. Eine Übernahme-Anfrage, auf die niemand reagiert, endet trotzdem nach 30 Minuten. `UNATTENDED_APPROVAL_EXPIRE_AFTER_MS` (Standard `1800000`, 30 Minuten) legt fest, wie lange eine Freigabe-Karte offen bleibt, die ein unbeaufsichtigter Lauf stellt, bevor die Aktion verworfen wird. Sie nimmt denselben Bereich `60000`–`2592000000`. Eine Karte aus einem Chat, in dem jemand anwesend ist, bleibt offen, bis sie beantwortet wird. Die Aktivitätsliste markiert alte Läufe in der Warteschlange weiterhin nach 4 Stunden. Eine Frage des Bots bleibt offen, bis jemand antwortet. Eine Ausnahme: Hält der Lauf eine Anmeldung oder einen Code, den er nur für sich genommen hat, endet er trotzdem zum Ablauf.

`MODEL_STREAM_MAX_RETRIES` (0 bis 5, Standard `1`) wiederholt einen Modell-Stream, der mittendrin fehlschlägt. Mehr Wiederholungen helfen langen Durchläufen, kurze Ausfälle des Anbieters zu überstehen.

Die Zeitlimits für Modelle lassen sich in Millisekunden einstellen. Ungültige Werte oder Werte außerhalb des Bereichs behalten ihren Standard. Längere Zeitlimits können helfen, wenn sich mehrere Bots einen lokalen Inferenz-Server teilen, der Anfragen in eine Warteschlange stellt. Für `PAIBOT_LOCAL_MODELS`-Server und kompatible Modell-Verbindungen, die du in der App hinzufügst, sind diese Einstellungen die einzigen Grenzen, die PaiBot anwendet. Ein abgebrochener Stream nennt den Grund in den Fehlerdetails des Laufs, zum Beispiel `terminated (other side closed)`. Eingebaute Anbieter verwerfen eine Antwort weiterhin nach 5 Minuten ohne Daten. Ein Proxy oder Load Balancer dazwischen kann einen stillen Stream auch früher abbrechen.

- `MODEL_STREAM_TIMEOUT_MS` (Standard `120000`, Bereich `1000`–`2147483647`) ist das Zeitbudget für Wiederholungen mit demselben Modell. Es steuert auch das Warten auf die Antwort-Header bei OpenAI Chat Completions, Responses oder Codex API, Anthropic Messages, Mistral oder Azure OpenAI. Andere APIs, etwa Google, Vertex AI, Bedrock und einige geroutete Modelle, nutzen ihre eigenen Client-Zeitlimits.
- `MODEL_STREAM_IDLE_TIMEOUT_MS` (Standard `180000`, Bereich `0`–`2147483647`) begrenzt, wie lange eine begonnene Antwort still bleiben darf. Setze `0`, um PaiBots Inaktivitäts-Wächter abzuschalten. Ein ausdrücklicher Abbruch der Anfrage bleibt möglich. Wenn du diesen Schutz abschaltest, können hängende Anfragen unbegrenzt warten, falls weder der Anbieter noch der Aufrufer sie beendet.
- `MODEL_CONNECT_TIMEOUT_MS` (Standard `30000`, Bereich `1000`–`300000`) begrenzt den Verbindungsaufbau zu einer OpenAI-kompatiblen Modell- oder Sprach-Verbindung, die du in der App hinzugefügt hast. `PAIBOT_LOCAL_MODELS`-Server und eingebaute Anbieter behalten das eigene Verbindungs-Zeitlimit von Node.

### PaiBot über eine zweite Adresse erreichen

Anmeldung und API-Aufrufe werden nur von `WEB_ORIGIN`, `API_URL`, `BETTER_AUTH_URL` und der mobilen App angenommen. Öffnest du dieselbe Installation auch über eine andere Adresse, etwa einen Tailscale-Namen oder eine LAN-IP, bekommen Browser oder Desktop-App `403 INVALID_ORIGIN`. Trage diese Adresse in `PAIBOT_EXTRA_AUTH_ORIGINS` ein, durch Kommas getrennt:

```env
PAIBOT_EXTRA_AUTH_ORIGINS=https://paibot.your-tailnet.ts.net,http://192.168.1.20:5173
```

Jeder Eintrag muss ein reiner Origin sein (Schema, Host, optional Port; kein Pfad). `https://` wird für jeden Host akzeptiert. `http://` wird nur für Loopback, `.local` und IPs aus privaten Netzen akzeptiert (RFC 1918 und Tailscales 100.64.0.0/10). Alles andere wird ignoriert und als Warnung protokolliert. Nur die Origins, die du einträgst, gelten als vertrauenswürdig; standardmäßig ist es keiner. `WEB_ORIGIN` bleibt die Adresse für Links, Passkeys und OAuth-Callbacks.

## Funktionsschalter

| Variable                  | Standard          | Wirkung                                                                                                                                                                                            |
| ------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TICKET_BOARD_ENABLED`    | `false`           | Schaltet das Ticket-Board für alle Konten ein. Sonst schaltet es jede Person selbst unter **Einstellungen → Labs** ein. Setze es bei API und Worker.                                               |
| `USER_DEVICES_ENABLED`    | an                | `false` verhindert, dass angemeldete Desktop-Apps Bots Befehle auf dem eigenen Computer des Nutzers ausführen lassen. Setze es bei API und Worker.                                                 |
| `PI_SESSION_RECORDING`    | aus               | `true` zeichnet Agent-Sitzungen als JSONL unter `DATA_DIR/pi-sessions` auf. Die Dateien sind nicht verschlüsselt; nutze es nicht auf einer gemeinsam genutzten oder mandantenfähigen Installation. |
| `PRIVACY_POLICY_URL`      | PaiBots Erklärung | Die Datenschutzerklärung, auf die der Hinweis zur KI-Datenweitergabe verlinkt. Setze sie bei der API.                                                                                              |
| `IMPRINT_URL`             | nicht gesetzt     | Die Seite, die in der Fußzeile der System-E-Mails als „Impressum“ verlinkt wird. Setze sie bei API und Worker; setze dort auch `PRIVACY_POLICY_URL` für den Link „Datenschutz“. |
| `AUTH_RATE_LIMIT_ENABLED` | in Produktion an  | Begrenzt die Rate bei Anmeldung und anderen Zugangsdaten-Routen. `true` schaltet es für eine Installation ein, die ohne `NODE_ENV=production` läuft. Setze es bei der API.                         |

## Aufbewahrung des Chat-Verlaufs

PaiBot behält den Chat-Verlauf, bis jemand den Chat leert oder den Bot löscht. Um ihn automatisch zu löschen, setze `CHAT_HISTORY_RETENTION_DAYS` bei API und Worker auf eine ganze Zahl von Tagen:

```env
CHAT_HISTORY_RETENTION_DAYS=180
```

Etwa einmal pro Stunde löscht eine Instanz die Nachrichten und Chat-Ereignisse, die älter sind, beginnend mit den ältesten. So behält jeder Chat einen lückenlosen jüngeren Verlauf. Ein Chat mit laufendem Bot-Lauf oder mit einer Frage oder Übernahme, die auf Antwort wartet, bleibt unangetastet, bis das vorbei ist. Dasselbe gilt für eine Nachricht, die noch hinter einem Lauf in der Warteschlange steht. Eine gespeicherte Zusammenfassung älterer Nachrichten wird mit ihnen gelöscht. Nicht gesetzt oder leer behält alles. Jeder andere Wert, der keine ganze Zahl von 1 bis 36500 ist (auch `0`), verhindert den Start des Workers und einer API, die ihre eigenen Jobs ausführt (`WAKEUP_DRIVER=memory`). So bleibt ein Tippfehler nie unbemerkt und der Verlauf wird nicht versehentlich behalten. Chats, die in einer App schon offen sind, zeigen gelöschte Nachrichten weiter an, bis sie neu laden.

Diese Einstellung löscht nicht: Lauf-Aufzeichnungen (Aufgaben-Prompts und Fehler), Dateien und Screenshots, die Bots gespeichert haben, Gedächtnis, das ein Bot gespeichert hat, den zitierten Auszug, den eine Antwort von der Nachricht behält, auf die sie antwortet, Nachrichten, die in eine verbundene Chat-App kopiert wurden, und das [Audit-Log](./self-host-audit-log.md#aufbewahrung), das eine eigene Aufbewahrung hat. Gelöschten Verlauf kannst du in der App nicht wiederherstellen; [Backups](self-host-backups.md) behalten ihn für ihre eigene Aufbewahrungszeit.

## Datenbank-Rollen

PaiBot nutzt zwei Postgres-Logins:

- Der Eigentümer (`POSTGRES_USER`, außerhalb von Compose `DATABASE_MIGRATION_URL`) führt Migrationen aus und besitzt die Tabellen.
- Das App-Login (`paibot_app` mit `POSTGRES_APP_PASSWORD`, oder `DATABASE_URL`) ist kein Superuser, kann Row-Level-Security nicht umgehen, kann keine Objekte anlegen und darf nur die App-Tabellen lesen und schreiben.

`pnpm db:migrate` (in Containern die vorgebaute Form `pnpm --filter @paibot/api db:deploy`, die der einmalige `migrate`-Container vor dem Start der API ausführt) wendet die Migrationen und das Schema der Job-Warteschlange als Eigentümer an. Nur dieser Container erhält das Eigentümer-Login. Code in API oder Worker findet also keines, das Row-Level-Security umgeht. Danach legt es das App-Login aus `DATABASE_URL` an oder aktualisiert dessen Passwort und erteilt ihm die Rolle `paibot_app`. Laufen Migrationen als Rolle ohne `CREATEROLE`, etwa bei manchen verwalteten Postgres-Diensten, lege das Login selbst an und führe `GRANT paibot_app TO <login>` aus.

Nachrichten, Ereignisse, Threads, Gedächtnis, Artefakte, Geheimnisse, Modell- und Sprach-Zugangsdaten, Skills, Bots, Läufe, Aufgaben, Routinen, Verbindungen, MCP-Server und -Anmeldungen, Computer, Boards und Tickets, Messaging-Identitäten und Postausgang, externe Unterhaltungen, Steuer-Nachrichten, Nutzung, Notizblock-Einträge und Freigabe-Regeln haben Row-Level-Security. Jede angemeldete Anfrage sieht nur die Zeilen ihres Space, dazu die Zugangsdaten auf Kontoebene der Person. Eine Abfrage ohne Space-Filter liefert nichts aus anderen Spaces. Ein Hintergrund-Job, der für einen Lauf, eine Routine, einen Computer, einen Skill, einen Thread oder einen Cloud-Agenten handelt, läuft als Space und Nutzer dieser Zeile, sodass Agent-Werkzeuge denselben Rückhalt haben. Sicherheitsereignisse werden nur im System-Scope geschrieben und gelesen. Abgleicher, Queue-Sweeps, Chat-Zustellung und Webhooks laufen in einem benannten System-Scope (`runAsSystem` in `packages/db`). Dieser Scope sendet außerdem einen Schlüssel, der aus dem Passwort des App-Logins abgeleitet und von `pnpm db:migrate` registriert wird. So kann sich SQL, das für einen Space läuft, nicht selbst in den System-Scope schalten. Ein App-Login ohne Passwort in `DATABASE_URL` hat keinen Schlüssel, und `pnpm db:migrate` warnt. Die Tabellen der Job-Warteschlange (`graphile_worker`) enthalten Job-Metadaten, keine Space-Inhalte: graphile-worker schaltet dafür Row-Level-Security ein, und `pnpm db:migrate` fügt eine Richtlinie hinzu, die dem App-Login jede Zeile gibt.

Ist nur `DATABASE_URL` gesetzt, teilen sich Migrationen und App ein Login. Alles funktioniert weiter, aber `pnpm db:migrate`, API und Worker warnen, dass Row-Level-Security nicht durchgesetzt wird. Setze zur Abhilfe `DATABASE_MIGRATION_URL` auf den Eigentümer und `DATABASE_URL` auf ein neues Login.

Führe `pg_dump` als Eigentümer aus. Das App-Login würde nur die Zeilen sichern, die es sehen darf.

## Datenbank-Verbindungen

Die API hält einen Pool von 4 Postgres-Verbindungen, der Worker einen von 8. `DB_POOL_MAX` setzt beide auf denselben Wert; richte ihn also nach dem Worker: Graphile Worker braucht mindestens 6, und der Worker hält außerdem drei lauschende Verbindungen und eine Leader-Verbindung.

`REALTIME_DATABASE_URL` schickt die langlebigen `LISTEN`-Verbindungen, die Live-Updates liefern, an eine andere Adresse als `DATABASE_URL`, zum Beispiel an eine direkte Verbindung, wenn `DATABASE_URL` über einen Transaction-Pooler läuft. Standard ist `DATABASE_URL`.

`GRAPHILE_WORKER_CONCURRENCY` (Standard `4`) begrenzt gleichzeitige Zustellungen aus der älteren interaktiven Job-Warteschlange bei rollenden Upgrades. Neue Agent-Läufe werden direkt aus Postgres gestartet und belegen diese Plätze nicht.

`RUN_DRAIN_ENABLED=true` lässt einen Worker, der gerade stoppt, die Durchläufe, die er ausführt, bis zu fünf Minuten lang beenden, bevor er sie zurückgibt. Sonst gibt er sie sofort zurück, und der nächste Worker wiederholt den Modellaufruf, der gerade lief. `docker-compose.prod.yml` schaltet es ein. Schalte es nur dort ein, wo ein stoppender Worker länger als diese Zeit in Ruhe gelassen wird, wie es Composes `stop_grace_period` tut: Ein Worker, der früher beendet wird, lässt einen Lauf mitten im Durchlauf zurück, der auf den Ablauf seiner Lease wartet.

## Speicher von API und Worker

Chat-Läufe laufen in dem API-Container, der die Nachricht erhält. Routinen und andere Hintergrund-Läufe laufen im Worker. Beide halten also laufende Agent-Durchläufe. In der Produktions-Compose-Datei begrenzen `PAIBOT_API_MEMORY_LIMIT` und `PAIBOT_WORKER_MEMORY_LIMIT` sie (Compose-Größen wie `2g` oder `3072m`, Standard je `2g`). Erhöhe sie auf einem größeren Host. Bei Deploys laufen kurz alter und neuer Container jeder Seite nebeneinander; lass also Platz für beide. Die Container swappen nie: Ein Prozess, der seine Grenze überschreitet, startet neu, statt alle Anfragen zu blockieren. Gib ihm daher Luft über seiner üblichen Spitze.

## Mehr API- und Worker-Container

Jeder API- und Worker-Container läuft auf etwa einem CPU-Kern. Auf einem Host mit mehr Kernen starten `PAIBOT_API_REPLICAS` und `PAIBOT_WORKER_REPLICAS` (Standard je `1`) mehrere. Sie teilen sich die Arbeit über Postgres, und Caddy verteilt Anfragen auf die API-Container. Das Deploy-Skript wendet eine neue Anzahl bei seinem nächsten Lauf an: Es startet so viele neue Container, bevor es die alten stoppt. Lass also beim Deploy Speicher für die doppelte Anzahl. Gib bei mehr als einem API-Container Telegram-Bots und iMessage-Projekten ein Webhook-Geheimnis: Ohne eines fragt jede API dieselben Nachrichten ab.

Ein Deploy braucht außerdem kurz doppelt so viele Datenbank-Verbindungen. Jeder API- und Worker-Container hält bis zu `DB_POOL_MAX` Verbindungen plus einige für Live-Updates, und Postgres erlaubt standardmäßig insgesamt 100. Kommt die doppelte Summe der Container in die Nähe, führe `ALTER SYSTEM SET max_connections = 200;` als Eigentümer (`POSTGRES_USER`) aus und starte Postgres neu. Sonst scheitern bei einem Deploy einige Anfragen mit „too many clients“.

## Postgres-Speicher

Die Produktions-Compose-Datei dimensioniert Postgres für einen Host mit 8 GB: `POSTGRES_MEMORY_LIMIT` begrenzt den Container (Standard `2560m`), `POSTGRES_SHARED_BUFFERS` legt seinen Cache fest (Standard `1GB`, zählt zu dieser Grenze) und `POSTGRES_EFFECTIVE_CACHE_SIZE` sagt dem Planer, wie viele Daten im Cache bleiben (Standard `2GB`). Senke sie auf einem kleineren Host zusammen mit den Grenzen für API und Worker oben. Eine Änderung startet Postgres neu. Postgres swappt nie; lass unter der Grenze neben `shared_buffers` also Platz für seine Verbindungen und etwas Datei-Cache.

## Lauschadressen

Die API lauscht auf `API_HOST` (Standard `127.0.0.1`) und `API_PORT` (Standard `3100`). Bleib bei Loopback, es sei denn, ein Container oder ein vertrauenswürdiger Reverse-Proxy muss sie erreichen; die Compose-Dateien setzen das für dich. Erreicht eine andere API-Instanz oder ein Worker die API, die den Socket besitzt, über einen separaten privaten Listener, setze bei dieser API `USER_DEVICE_FORWARD_ORIGIN` auf den HTTP(S)-Origin des Listeners. Setze es in der Prozess-Umgebung dieser Instanz, etwa in einem Compose-Override für einen eigenen API-Dienst. Jede konfigurierte Adresse muss genau eine API-Instanz erreichen, die den WebSocket hält.

Der Stack mit veröffentlichten Images veröffentlicht die Web-App auf `127.0.0.1:5173` und die API auf `127.0.0.1:3100`. Setze `PAIBOT_WEB_PORT` oder `PAIBOT_API_PORT`, um andere Host-Ports zu nutzen. Für Zugriff im LAN setze `PAIBOT_WEB_BIND`, wie unter [Ein Handy im selben Netzwerk verbinden](./self-host-clients.md#ein-handy-im-selben-netzwerk-verbinden) beschrieben.

## Ausgehender Proxy

Um den ausgehenden Verkehr von API und Worker über einen Firmen-Proxy zu schicken, setze `HTTP_PROXY`, `HTTPS_PROXY` und `NO_PROXY` (Groß- oder Kleinschreibung) in `.env`. Nenne die Dienstnamen des Stacks in `NO_PROXY`, damit interner Verkehr den Proxy überspringt:

```env
HTTPS_PROXY=http://proxy.example.com:3128
NO_PROXY=localhost,127.0.0.1,postgres,supervisor,api,worker,web
```

Geschützte Abrufe bauen einen Tunnel zu der Adresse auf, die die Prüfung auf öffentliche Adressen bestanden hat, sodass der Proxy den Namen nie auflöst. Ein Proxy, der Verkehr nach dem CONNECT-Ziel einordnet, verwirft eine nackte Adresse. Setze für die HTTPS-Hosts, die er per Namen zulässt, `PAIBOT_PROXY_CONNECT_BY_HOSTNAME_HOSTS` auf eine kommagetrennte Liste dieser Hosts. Ein Eintrag `*.example.com` passt nur auf Subdomains. Ein nacktes `*` und ein öffentliches Suffix wie `*.com` werden abgelehnt. Gelistete Hosts werden weiterhin gegen lokales DNS und ihr Zertifikat geprüft, und einfaches HTTP bleibt an die geprüfte Adresse gebunden. Lass es ungesetzt, damit jeder Tunnel bei der geprüften Adresse bleibt.

```env
PAIBOT_PROXY_CONNECT_BY_HOSTNAME_HOSTS=api.example.com,*.downloads.example.com
```

Spiegel für Installer und Images findest du unter [eingeschränkte Netzwerke](./self-host-restricted-network.md).

## Geschützte Anmeldung für gemeinsame Logins

Organisations-Inhaber und -Admins können gemeinsame Login-Sitzungen in den Organisations-Einstellungen von Web und Desktop speichern und widerrufen. Das Anmeldeformular unterstützt Websites mit einem Feld für den Nutzernamen, einem Passwortfeld und einem Absende-Knopf auf derselben Seite. Es wartet auf die Überschrift, die du auf der angemeldeten Seite angibst, bevor es speichert.

Um die geschützte Anmeldung zu aktivieren, betreibe die API auf einem vertrauenswürdigen Linux-Host mit Zugriff auf seine lokale Container-Engine und ein für den Host sichtbares temporäres Verzeichnis. Baue das Image aus `infra/sandboxes/protected-browser/Dockerfile`. Setze dann `PROTECTED_BROWSER_IMAGE` auf den lokalen Image-Namen und `PROTECTED_BROWSER_SECCOMP_PROFILE` auf den absoluten Host-Pfad des Chromium-Sandbox-Profils, das der Workflow des geschützten Browsers nutzt. Die API startet jede Anmeldung in einem frischen Container und verschlüsselt die gespeicherte Sitzung mit dem Verschlüsselungsschlüssel der Installation. Wenn du eine gespeicherte Sitzung in PaiBot entfernst, entfällt ihre lokale Kopie.

Jede Organisation kann jeweils eine Anmeldung ausführen. Die lokale Container-Engine kann zwei geschützte Browser gleichzeitig ausführen, geteilt von allen API-Replikaten, die ihren Socket nutzen. Eine Anfrage, die eine der beiden Grenzen erreicht, kommt sofort zurück und kann wiederholt werden. Eine spätere Anmeldung kann einen Container des geschützten Browsers übernehmen, der vor mindestens zwei Minuten erstellt und nie gestartet wurde, auch nach einer langsamen Container-Erstellung oder einer Unterbrechung der API. Hat eine ältere Installation einen Container zurückgelassen, entferne ihn, nachdem du bestätigt hast, dass seine Anmeldung beendet ist.
