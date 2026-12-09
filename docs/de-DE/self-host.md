<!-- Übersetzt aus docs/self-host.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# PaiBot selbst hosten

[English](../self-host.md)

Betreibe API, Worker, Web-App, Datenbank und Bot-Computer auf einer Maschine, die du selbst kontrollierst.

Das angemeldete Produkt besteht aus einer dauerhaft laufenden API, einem Graphile Worker, Postgres und einem Computer-Anbieter (Docker-Supervisor, E2B, Daytona, CreateOS oder Boat). Es ist keine statische Seite.

## Was du brauchst

- Einen Server mit 2 vCPUs und 4 GB RAM. PaiBot selbst braucht etwa 1 GB; jeder laufende Bot-Computer
  kann bis zu 2 GB nutzen (`PAIBOT_COMPUTER_MEMORY`). Plane also mehr Speicher für mehrere ausgelastete Bots ein
  oder nutze einen entfernten Computer-Anbieter.
- Docker Engine 26 oder neuer mit dem Compose-Plugin, curl und OpenSSL. Unter Linux installiert der
  Installer Docker für dich, wenn du ihn als root ausführst. Für die veröffentlichten Images brauchst du sonst nichts.
- Ein Modell: einen OpenRouter-Schlüssel, eine Verbindung, die du nach der Registrierung in der App hinzufügst, oder einen Modell-Server, den du
  selbst betreibst ([Modelle](self-host-models.md)).
- Für einen öffentlichen Host eine Domain und TLS ([Produktivbetrieb](./self-host-production.md)).

## Veröffentlichte Images (ohne Checkout)

Lade Postgres und `ghcr.io/oliverhees/paibot/app` in einen beliebigen leeren Ordner. Kein Klonen, kein Image-Build.
Du brauchst Docker Engine 26+ (API 1.45+ für Unterpfade von Bot-Home-Volumes), das Compose-Plugin, curl und OpenSSL.

```bash
mkdir -p paibot && cd paibot &&
curl -fsSLO https://raw.githubusercontent.com/oliverhees/paibot/main/infra/compose/install-images.sh &&
bash install-images.sh
```

Der Installer lädt `docker-compose.images.yml` und `.env.images.example` herunter, erstellt `.env` mit
zufälligen Geheimnissen, lädt dann die Images und startet sie. Eine vorhandene `.env` behält er bei einem erneuten Lauf. Die
Liste der Geheimnisse des Installers, die Regeln gegen Wiederverwendung und die Wiederherstellung findest du in der
[Checkliste für Geheimnisse beim Selbst-Hosten](./self-host-secrets.md). Willst du vor dem Start die öffentliche URL, das Image-Tag oder
optionale Anbieter anpassen, führe `bash install-images.sh --prepare-only` aus, bearbeite `.env` und führe dann
`bash install-images.sh` aus. Die Optionen lassen sich in beliebiger Reihenfolge kombinieren: `--prepare-only`, `--local`.
Ist `PAIBOT_IMAGE_TAG` ein Release wie `v0.8.0`, lädt der Installer die Compose-Dateien
aus diesem Release statt aus `main`.

`SANDBOX_PROVIDER` ist standardmäßig `docker`. Die Images-Compose-Datei startet einen Sandbox-Supervisor
(aus dem App-Image, nur im internen Netzwerk) und lädt `ghcr.io/oliverhees/paibot/computer`.
Registrierung und lokale Docker-Computer funktionieren ohne E2B-Konto. Optionale entfernte Anbieter: Setze
`SANDBOX_PROVIDER` auf `e2b`, `novita`, `daytona`, `createos`, `boat` oder `digitalocean` und trage den passenden API-Schlüssel ein. Der Compose-Stack
mit veröffentlichten Images verlangt für jeden Anbieter `SANDBOX_SUPERVISOR_TOKEN`; lässt du ihn leer, schlägt `compose up` bewusst fehl.

Optional: Setze `OPENROUTER_API_KEY` oder verbinde nach der Registrierung ein Modell in der Oberfläche. Claude Pro oder Max
und passende ChatGPT-Tarife verbindest du mit ihrer eigenen Anmeldung unter **Einstellungen → Modelle**
([Modell-Abos](model-subscriptions.md)). Weitere Anbieter,
lokale Modelle und Freigaben stehen unter [Modelle](self-host-models.md).

Das Beispiel verwendet standardmäßig `latest`; das folgt nur stabilen Releases. Jede Veröffentlichung ist Multi-Arch
(`amd64` + `arm64`), arm64-Hosts brauchen also kein besonderes Tag. Ein stabiles Release muss existieren; die Einrichtung
greift nie auf einen Build von `main` zurück. Automatische Updates sind standardmäßig aus; wenn du magst, schalte
[geplante stabile Updates](self-host-upgrading.md#geplante-stabile-updates) ein.

Öffne [http://127.0.0.1:5173](http://127.0.0.1:5173). Die Registrierung vergibt nie Rechte zur Server-Administration. Setze für einen öffentlichen Host TLS vor `:5173` und stelle die drei öffentlichen Origins auf
diese HTTPS-URL.

Die Images-Compose-Datei bindet das Web an Loopback (`127.0.0.1:5173`). Beende TLS auf dem Host und leite
dort weiter. Vite Preview leitet `/api` und `/rpc` über denselben Origin weiter, veröffentliche also nicht `:3100`. Setze
`BETTER_AUTH_URL`, `WEB_ORIGIN` und `API_URL` auf genau diesen HTTPS-Origin und `PAIBOT_HOST`
auf seinen Hostnamen (zum Beispiel `app.example.com`). Cookies und CORS richten sich nach diesen
Origins.

Willst du die Web-App auch unter anderen Hostnamen erreichen (zum Beispiel einer LAN-IP oder einem Tailnet-Namen), trage
sie kommagetrennt in `PAIBOT_ALLOWED_HOSTS` ein. Vite Preview lehnt jeden anderen `Host`-Header ab, und
der Computer-Bildschirm bleibt dann leer.

```Caddyfile
app.example.com {
	reverse_proxy 127.0.0.1:5173
}
```

Öffne bei einem Bot **Agent computer** oder sende eine Nachricht, die den Desktop nutzt, um
den lokalen Docker-Computer zu sehen. Für Caddy im Stack plus entfernte E2B-Computer nimmst du statt dieses Host-Proxys den Weg
über die [Produktiv-Compose-Datei](./self-host-production.md#öffentliches-deployment-auf-einer-vm) und `infra/compose/Caddyfile.prod`.

### Über ein Docker-Panel

Server-Panels, die eine Compose-Datei von einer URL bereitstellen (Hostingers Docker Manager, Coolify, Dokploy
und ähnliche), brauchen keine Shell, keinen Installer und keine `.env`. Füge Folgendes ein:

```text
https://raw.githubusercontent.com/oliverhees/paibot/main/infra/compose/docker-compose.standalone.yml
```

Das ist die Images-Compose-Datei mit einer Ergänzung: Beim ersten Start erzeugt ein einmaliger `secrets`-Dienst
alle Geheimnisse, die auch der Installer erzeugen würde ([Checkliste für Geheimnisse](./self-host-secrets.md)), im
Volume `secrets`. Spätere Starts verwenden sie weiter und ersetzen nie eines. Jeder Dienst bekommt eine Kopie nur der
Geheimnisse, die er nutzt. Ein Wert, den du im Panel als Umgebungsvariable setzt, hat immer Vorrang vor dem
erzeugten. Setze ihn also vor dem ersten Start oder gar nicht: Ein geändertes Datenbank-Passwort oder ein geänderter
`ENCRYPTION_KEY` zerstört eine bestehende Installation.

Setze `PAIBOT_PUBLIC_URL` auf die Adresse, die die Leute öffnen, etwa `https://app.example.com`, sobald
sie PaiBot über etwas anderes als `127.0.0.1` erreichen: Sie setzt `BETTER_AUTH_URL`, `WEB_ORIGIN` und `API_URL`
und erlaubt ihren Host. Ohne sie lehnt die App diese Adresse ab. Optionale Variablen:

- `OPENROUTER_API_KEY`, oder füge nach der Registrierung ein Modell in der App hinzu.
- `PAIBOT_WEB_BIND`: Der Web-Port bleibt auf `127.0.0.1:5173`, damit nichts öffentlich ist, bis du es willst.
  Erreicht der Proxy des Panels den Dienst `web` über das Docker-Netzwerk auf Port 5173, lass es so.
  Um die App direkt unter der Adresse des Servers zu öffnen, setze `PAIBOT_WEB_BIND=0.0.0.0` und
  `PAIBOT_PUBLIC_URL=http://<server-address>:5173`. Dann läuft die Anmeldung über unverschlüsseltes HTTP. Nutze das daher
  nur zum Ausprobieren und setze vor dem echten Einsatz TLS davor.
- `PAIBOT_ALLOWED_HOSTS`: weitere Host-Namen, durch Komma getrennt, falls die Leute PaiBot über mehr als
  eine Domain erreichen. Jeder Host, der weder dort noch in `PAIBOT_PUBLIC_URL` steht, bekommt ein 403.
- `PAIBOT_IMAGE_TAG` und `PAIBOT_COMPUTER_IMAGE_TAG`: halten eine Version der App- und Computer-Images fest.
  Standard ist `latest`.

**Freie Host-Ports.** Die Datei veröffentlicht die API auf `127.0.0.1:3100` und die Web-App auf
`127.0.0.1:5173`. Beide Ports müssen auf dem Host frei sein. Ist einer belegt, schlägt der Start fehl (zum
Beispiel `port is already allocated`), und `api`, `web` und `worker` bleiben auf `created`. Setze
`PAIBOT_API_PORT` oder `PAIBOT_WEB_PORT` auf einen freien Port. Öffnest du die App direkt unter einem geänderten
Web-Port, muss `PAIBOT_PUBLIC_URL` diesen Port ebenfalls nennen, sonst scheitert die Registrierung mit `INVALID_ORIGIN`.

**Coolify.** Coolify setzt seine eigenen Proxy-Labels, sobald du einem Dienst eine Domain gibst. Die Datei braucht
also keine. Die Schritte folgen der Doku von Coolify. Ein kompletter Lauf in Coolify ist noch nicht ausprobiert.

1. Lege eine Docker-Compose-Ressource an und füge Inhalt oder Adresse der Datei ein. Wähle nicht den
   Raw-Modus.
2. Trage beim Dienst `web` die Domain mit dem Container-Port als Suffix ein, zum Beispiel
   `https://app.example.com:5173`. Das Suffix ist der Container-Port, nicht der Host-Port. Gib keinem
   anderen Dienst eine Domain.
3. Setze `PAIBOT_PUBLIC_URL` auf dieselbe Adresse mit `https://` und ohne Port, zum Beispiel
   `https://app.example.com`. Ergänze `PAIBOT_ALLOWED_HOSTS` für weitere Domains. Setze `PAIBOT_API_PORT`
   auf einen freien Port, wenn 3100 belegt ist. Lass `PAIBOT_WEB_PORT` in Ruhe, außer 5173 ist belegt.
   Setze keine Geheimnisse.
4. Starte das Deployment.

Nach dem Start zeigen `secrets`, `computer`, `data-init` und `migrate` den Status `Exited (0)`. Das ist
richtig: Sie laufen nur einmal. `postgres`, `supervisor`, `api` und `worker` werden gesund, und `web`
läuft ohne Gesundheitsstatus. Prüfe `https://app.example.com/health`: Die Antwort ist `{"ok":true}`.
Manche Panels zeigen die beendeten Einmal-Dienste womöglich als fehlgeschlagen. Das ist nicht geprüft.

**Docker-Socket.** Der Dienst `supervisor` bindet `/var/run/docker.sock` ein und läuft als root. Er kann damit
Container auf dem Host starten. Betreibe den Stack nur auf einem Server, dem du das zutraust.

Das Volume `secrets` enthält `ENCRYPTION_KEY`, sichere es also zusammen mit der Datenbank: Verschlüsselte Inhalte
sind ohne ihn nicht lesbar. Löschst du die Volumes des Stacks, gehen beide verloren.

[Admin-Befehle](#admin-befehle) laufen über denselben Startschritt, der die erzeugten
Geheimnisse liest: `docker compose exec api sh /run/paibot-secrets/start node dist/cli/admin.js …`.

### Eingeschränkte Netzwerke / Downloads über Spiegel

Sind der Installer, Compose-Downloads oder Image-Pulls blockiert, findest du Einstellungen für Spiegel und lokale Dateien in der
[Anleitung für eingeschränkte Netzwerke](./self-host-restricted-network.md).

## Docker Compose (eine Maschine)

1. Kopiere `.env.example` nach `.env` und setze `POSTGRES_PASSWORD` und `POSTGRES_APP_PASSWORD` (jeweils `openssl rand -hex 16`) sowie `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY` und `SCREEN_PROXY_SECRET` auf voneinander unabhängige lange Zufallsstrings (32+ Zeichen; 64 Hex-Zeichen für `ENCRYPTION_KEY`). Docker-Sandboxes brauchen außerdem ein eigenes `SANDBOX_SUPERVISOR_TOKEN`. Behalte vorhandene `ENCRYPTION_KEY`-Werte, damit gespeicherte Zugangsdaten entschlüsselbar bleiben.
2. Optional: Setze `OPENROUTER_API_KEY` für eine Modell-Verbindung für die ganze Installation oder füge nach der Registrierung eine Modell-Verbindung in der App hinzu.
3. Baue das Computer-Image: `pnpm sandbox:build` (Compose baut es auch über den Dienst `computer`).
4. `docker compose --env-file .env -f infra/compose/docker-compose.yml up --build`
5. Öffne den Web-Origin (standardmäßig `http://127.0.0.1:5173`). Die Registrierung vergibt nie Rechte zur Server-Administration.

Hängt unter Windows bei einem älteren Klon mit `core.autocrlf=true` der Computer-Bereich beim Start (`bash\r` in den Sandbox-Logs): Setze in einem sauberen Worktree `git config core.autocrlf false`, führe `git add --renormalize . && git checkout -- .` aus und baue dann mit `pnpm sandbox:build` neu.

Compose startet Postgres, den Sandbox-Supervisor (Docker-Socket), API, Worker und eine Vite-Preview der Web-App. Bot-Computer sind Geschwister-Container (`paibot/computer:local`) in getrennten Netzwerken pro Bot; nur der Supervisor und der Screen-Proxy treten jedem bei. Der API-Prozess bekommt keinen uneingeschränkten Docker-Socket; der Supervisor steuert den Lebenszyklus.

Postgres bleibt nur im Compose-Netzwerk (nicht auf dem Host veröffentlicht), wie in der Images-Compose-Datei.
Die Zugangsdaten kommen aus `.env` (`POSTGRES_PASSWORD` ist Pflicht). Nimm einen URI-sicheren Wert
(`openssl rand -hex 16`); Zeichen wie `@ : / ? # %` zerstören die eingesetzte `DATABASE_URL`
in Compose. Offizielle Postgres-Images setzen Benutzer, Passwort und Datenbank nur bei der ersten Initialisierung des Volumes,
ein bestehendes Datenbank-Volume behält also seine ursprüngliche Identität: Behalte diese Werte in `.env` oder
ändere sie direkt mit `ALTER ROLE` / Umbenennen. Lege das Volume nur nach einer Sicherung neu an (oder wenn
die Daten wegwerfbar sind); `docker compose down -v` löscht den gesamten Postgres-Zustand. Für Clients auf dem Host
(`pnpm db:migrate`, GUI-Werkzeuge)
füge `infra/compose/docker-compose.postgres-host.yml` hinzu, damit Postgres auf dem Loopback
`127.0.0.1:5433` erreichbar ist, oder nutze
`docker compose --env-file .env -f infra/compose/docker-compose.yml exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'`.
Veröffentliche Postgres nie auf einer öffentlichen Schnittstelle.

## Lokal (Source-Checkout)

Wie der Schnellstart in der README: `.env` aus `.env.example`, `pnpm sandbox:build`, `pnpm dev`, dann die URL, die ausgegeben wird ([http://127.0.0.1:5173](http://127.0.0.1:5173) standardmäßig oder `http://localhost:5173`; beide Loopback-Hosts sind vertrauenswürdig). Electron: `pnpm --filter @paibot/desktop dev`, während dieser Stack läuft; wähle dort **Bestehende Instanz** mit dieser Adresse. Die Option **Dieser Computer** der Desktop-App verwaltet einen getrennten lokalen Stack und nutzt standardmäßig Port 45173, damit sie neben `pnpm dev` laufen kann. Ist dieser Port belegt, wählt die App einen anderen Loopback-Port und merkt ihn sich. Der gesamte Desktop-Verkehr läuft über den Web-Origin. Dieser Server ist nur vom selben Computer aus erreichbar, Handys können sich also nicht verbinden; siehe [Desktop-Server „Dieser Computer“](./self-host-clients.md#desktop-server-dieser-computer).

Auf Apple-Silicon-Macs mit macOS 26 oder neuer können Builds mit einem Server-Bundle diesen Stack ohne Docker betreiben. Neue Einrichtungen nutzen diesen Weg und laden den Server und die Computer-Laufzeit bei Bedarf herunter. Bestehenden Docker-Einrichtungen wird ein Wechsel angeboten, solange Docker läuft; **Docker behalten** behält den Docker-Weg. Beim Wechsel werden die Bots und Daten kopiert und der alte Docker-Stack wird gestoppt, aber nicht entfernt. Der Server ohne Docker stoppt, wenn die Desktop-App beendet wird.

Andere Builds und Plattformen nutzen Docker Compose und die veröffentlichten Images (siehe [Veröffentlichte Images](#veröffentlichte-images-ohne-checkout)); ihre verwaltete API bekommt einen von Docker zugewiesenen Loopback-Port. Diese Docker-Container laufen weiter, wenn die App beendet wird. **Beenden und Bots stoppen** im Anwendungsmenü stoppt den verwalteten Stack und beendet die App, für beide Laufzeiten; auch der Wechsel zu einem anderen Server stoppt ihn. Nicht paketierte Entwicklungs-Builds haben normalerweise kein Server-Bundle; nutze **Bestehende Instanz** für den Entwicklungs-Stack aus dem Quellcode.

Installiere auf Linux-Hosts ohne Oberfläche, auf denen API und Worker direkt laufen, Fontconfig und eine lateinische Schrift für PNG-Diagrammbeschriftungen. Unter Debian und Ubuntu installierst du `fontconfig` und `fonts-dejavu-core`.

Halte bei der Entwicklung aus dem Quellcode in WSL den Checkout und das Verzeichnis `data` im Linux-Dateisystem (zum Beispiel `~/paibot`) und führe `pnpm dev` als normaler Benutzer aus. Der auf dem Host laufende Supervisor gleicht UID/GID der Bot-Container an diesen Benutzer an. Sind die Container-IPs von Docker Desktop nicht erreichbar, setze `SANDBOX_CONTROL_VIA_LOOPBACK=true` in `.env`; das veröffentlicht den token-geschützten Steuerdienst auf einem zufälligen Loopback-Port. Lass das ungesetzt, wenn der Supervisor in Compose läuft.

Bot-Homes in Compose binden nur ihr eigenes Unterverzeichnis des Anwendungs-Volumes ein, mit der Semantik von Docker-Volumes. Die internen Volume-Pfade von Docker werden nie als Bind-Mounts des Hosts verwendet.

## Konfigurieren und betreiben

- [Konfiguration](self-host-configuration.md): wie Einstellungen jeden Dienst erreichen, Laufzeitgrenzen, die
  Datenbank und ausgehende Proxys.
- [Geheimnisse](./self-host-secrets.md): die nötigen Schlüssel und wie du sie aufbewahrst.
- [Anmeldung und Konten](./self-host-accounts.md): wer sich registrieren darf, [ein Team einrichten](./self-host-accounts.md#ein-team-einrichten),
  E-Mail, SSO, Passkeys und Passwörter.
- [Modelle](self-host-models.md): Modell-Anbieter, lokale Modelle, Freigaben, Medien-Erzeugung und
  Stimme.
- [Werkzeuge und Integrationen](./self-host-integrations.md): Websuche, Gedächtnis, MCP-Server,
  Messaging-Apps, Coding-Agenten in der Cloud und Zahlungen.
- [E-Mail-Adressen der Bots](./self-host-inbound-email.md): eine Adresse für jeden Bot, damit Mails, die du
  weiterleitest oder in CC setzt, seine Routinen starten.
- [Webhooks in einem privaten Netzwerk](./self-host-webhooks.md): Webhooks empfangen, während die App
  in deinem Tailnet, LAN oder VPN bleibt.
- [Computer-Anbieter](./self-host-sandbox-providers.md) und
  [Docker-Computer](./self-host-docker-computers.md): wo Bot-Computer laufen und wie sie
  begrenzt werden.
- [Installation mit Kubernetes / k3s](./self-host-kubernetes.md): ein gestuftes Rezept für einen einzelnen Knoten,
  Computer-Isolation und Fehlersuche am Login-Gate. <!-- weggelassen: Verweis auf die koreanische Fassung, keine deutsche Entsprechung -->
- [Speicher und Verschlüsselung](./self-host-storage.md): Inhaltsverschlüsselung, Objektspeicher und Upload-
  Grenzen.
- [Produktivbetrieb](./self-host-production.md): eine öffentliche Installation auf einer einzelnen VM mit automatischem
  HTTPS.
- [Sicherung und Wiederherstellung](self-host-backups.md) und [Upgrade](self-host-upgrading.md).
- [Logs und Überwachung](./self-host-observability.md): Logs, Fehlerberichte, Traces, Sicherheitsereignisse
  und Alarme.
- [Audit-Log](./self-host-audit-log.md): wer in jeder Organisation was getan hat, Aufbewahrung, Export
  und Weiterleitung an SIEM.
- [Apps und Clients](./self-host-clients.md): Mobile- und Desktop-Apps, Push, Client-Updates und Einstellungen der Web-
  Seite.
- [Eingeschränkte Netzwerke](./self-host-restricted-network.md): Spiegel, wenn Downloads blockiert sind.

## Admin-Befehle

`admin.js` führt Betreiber-Aufgaben im API-Container aus. Es braucht Shell-Zugriff auf den Server und öffnet
keinen Port.

```bash
docker compose --env-file .env -f docker-compose.images.yml exec api \
  node dist/cli/admin.js bot webhook-key <bot-id> [--rotate] [--json]
```

`bot webhook-key` gibt einem Bot ohne Webhook-Schlüssel einen neuen und gibt seine Webhook-URL aus
(die [veröffentlichte Webhook-Adresse](./self-host-webhooks.md), wenn es eine gibt, sonst `API_URL` +
`/api/v1/bots/<bot-id>/webhook`) und den Schlüssel. Hat der Bot schon einen, gibt es
nur die URL aus; `--rotate` ersetzt den Schlüssel, und der alte funktioniert nicht mehr. `--json` gibt
eine Zeile aus, `{"botId","url","key","created"}`, zum Weiterreichen an ein anderes Programm, damit der Schlüssel nicht
in Chat und Logs landet. Jeder neue Schlüssel wird als [Sicherheitsereignis](./self-host-observability.md#sicherheitsereignisse)
`credential.changed` mit `by: operator` festgehalten.

### Einen Space pausieren

```sh
node dist/cli/admin.js space pause <space-id>
node dist/cli/admin.js space status <space-id>
node dist/cli/admin.js space resume <space-id>
```

`space pause` friert einen Space ein, zum Beispiel während seine Datenbank anderswohin kopiert wird. Seine laufenden
Läufe werden abgebrochen. Kein neuer Lauf startet aus irgendeinem Auslöser, seine Routinen und Jobs in der Warteschlange warten,
und seine Mitglieder und API-Schlüssel bekommen den Fehler „This space is paused“. Chat-Nachrichten und Webhooks,
die an ihn gehen, werden angenommen und verworfen, damit beim Fortsetzen nichts erneut abläuft. E-Mail an seine Bots wird
dagegen als vorübergehender Fehler abgelehnt, sodass der Mailserver des Absenders sie behält und zustellt, sobald
der Space fortgesetzt wird oder auf seinem neuen Server ankommt. Seine Computer
bleiben, wie sie sind. `space status` meldet, ob noch Läufe aktiv sind; führe `space pause`
erneut aus, falls ja. Der Worker eines gestoppten Laufs kann seinen aktuellen Schritt noch einige Minuten beenden. Nennt
`status` eine Uhrzeit, warte also bis dahin, bevor du kopierst. `space resume` stellt ihn wieder her, wie er war:
wartende Jobs laufen, und Routinen, die während der Pause fällig wurden, laufen einmal. Beides wird im
Audit-Log festgehalten.

### Einen Computer löschen

```sh
node dist/cli/admin.js computer delete <computer-id> --confirm
```

`computer delete` entfernt dauerhaft einen Cloud-Computer, den kein Bot nutzt: seine Sandbox beim Anbieter,
seine gespeicherten Dateien und seine Zeile. Sein Nutzungsverlauf bleibt. Es verweigert die Ausführung, solange noch ein Bot auf dem
Computer ist. Lass `--confirm` weg, um eine Vorschau zu sehen.

### Konto löschen

Führe das im API-Container aus. Lass `--confirm` weg, um eine Vorschau von Ziel und Aktion zu sehen.

```sh
node dist/cli/admin.js account delete person@example.test --confirm
```

Der Befehl nutzt dieselbe Bereinigung wie die Einstellungen, entfernt das Konto und die
zugehörigen Spaces dauerhaft und braucht den Job-Runner der Datenbank.

## Ein Problem melden

Hänge einen Diagnose-Bericht an ein [Self-Host-Issue](https://github.com/oliverhees/paibot/issues/new?template=self-host.yml):

```bash
docker compose -f docker-compose.images.yml exec api node dist/cli/diagnostics.js
```

Aus einem Checkout führst du es stattdessen im Wurzelverzeichnis des Repositorys aus, mit
`infra/compose/docker-compose.prod.yml` für einen Produktivbetrieb:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.yml exec api node dist/cli/diagnostics.js
```

Der Bericht listet die Revision, welche Funktionen an sind, den Migrationsstatus, den Zustand der Job-Warteschlange, die MCP-Server
jedes Bots mit ihrem Zustand, fehlgeschlagene Läufe des letzten Tages nach Art gruppiert und die letzten
Läufe. Er gibt keine Geheimnisse, Einstellungswerte, Namen, Adressen,
Pfade oder Nachrichteninhalte aus; Server, Bots und Läufe erscheinen nur als kurze Hashes.

Bittet ein Nutzer seinen Bot, einen Fehler zu melden oder Feedback zu senden, wird der Bericht auf deinem Server
in der Tabelle `feedback_reports` gespeichert, mit dem Chat, dem Bot und dem Lauf, aus dem er stammt. Nichts wird an das
PaiBot-Projekt gesendet.
