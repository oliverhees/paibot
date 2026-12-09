<!-- Übersetzt aus docs/self-host-production.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Produktivbetrieb

[English](../self-host-production.md)

Betreibe PaiBot auf einem öffentlichen Server mit automatischem HTTPS, gehärteten Hosts und Deploys ohne Ausfallzeit.

Für einen persönlichen Server reicht der [Ein-Zeilen-Installer](./self-host.md#veröffentlichte-images-ohne-checkout) auf
einem beliebigen VPS mit 4 GB RAM. Sobald dein Konto auf
einem öffentlichen Host existiert, setze `SIGNUPS_ENABLED=false` ([Konten](./self-host-accounts.md)). Dann kann sich
niemand sonst registrieren. Diese Seite beschreibt einen öffentlichen Server für deine eigene Installation, auf Wunsch mit mehreren Personen.

Für einen Cluster mit einem Knoten siehe [Installation mit Kubernetes / k3s](./self-host-kubernetes.md).
Wenn du ein Login-Gate mit Cookies vor ein Deployment setzt, brauchst du außerdem
[Bildschirm-Routing über Capabilities](./self-host-kubernetes.md#ein-login-gate-hinzufügen-ohne-den-computer-zu-stören):
Einem Bildschirm-iframe kann das äußere Cookie fehlen, auch nachdem sich die Person angemeldet hat.

## Öffentliches Deployment auf einer VM

`infra/compose/docker-compose.prod.yml` betreibt PaiBot mit Postgres, API, Worker, Web-App und
automatischem HTTPS über Caddy. Für Bot-Computer nutzt es E2B. Die VM stellt also nie einen Docker-Supervisor oder
Browser-Container bereit. `infra/compose/docker-compose.prod.docker.yml` ist das optionale Overlay, das lokale
Docker-Computer im selben Stack betreibt (siehe unten). Der Updater-Sidecar hat Root-gleiche Rechte und ist ein
Profil, das du ausdrücklich einschalten musst.

Bevor du auf einen neuen Ubuntu-Host deployst, lege ein `deploy`-Konto an, das sich nur mit Schlüssel anmeldet, und
prüfe es. Wende dann die idempotente Grundhärtung des Hosts an. Sie schaltet SSH-Passwörter und Root-Login ab,
begrenzt die Rate von SSH, lässt über UFW nur SSH/HTTP/HTTPS durch und schaltet fail2ban, unbeaufsichtigte
Sicherheitsupdates, AppArmor, Audit-Regeln und zurückhaltende Kernel- und Netzwerk-Schutzmaßnahmen ein. Dazu gehört,
eingehende IPv4-TCP-Pakete mit IP-Optionen zu verwerfen und Multipath-TCP abzuschalten. Unbeaufsichtigte Upgrades
installieren Kernel-Korrekturen, starten aber nie neu. Starte also nach Kernel-Updates selbst neu. Lass die Konsole
des Anbieters offen, bis eine frische SSH-Anmeldung klappt, nachdem das Skript SSH neu geladen hat.

```bash
sudo --preserve-env=SSH_CONNECTION DEPLOY_USER=deploy bash infra/compose/harden-host.sh
```

Der Produktiv-Host nutzt außerdem `infra/compose/docker-daemon.json`. Damit sind Live-Restore, begrenzte lokale
Container-Logs und standardmäßig no-new-privileges eingeschaltet, und statt des Userland-Proxys von Docker wird der
NAT-Weg des Kernels genutzt.

1. Richte einen `A`/`AAAA`-Eintrag wie `app.example.com` auf die VM und erlaube eingehend TCP 80/443 und UDP 443.
   Wenn du Cloudflare nutzt, schalte den Proxy mit TLS **Full (strict)** ein und kopiere
   `Caddyfile.cloudflare.example` an einen Pfad außerhalb des öffentlichen Checkouts, den du als Betreiber
   kontrollierst. Setze `CADDYFILE_PATH` auf diesen absoluten Pfad. Das Beispiel verwirft Anfragen an die Anwendung,
   die nicht aus den [veröffentlichten IP-Bereichen](https://www.cloudflare.com/ips/) von Cloudflare kommen. Gleiche
   diese Bereiche ab, wann immer Cloudflare eine Änderung veröffentlicht. Ein Cloudflare Tunnel kann die öffentlichen
   Web-Listener ersetzen.
2. Klone das Repository auf die VM und lege eine `.env` im Wurzelverzeichnis mit Werten nur für die Produktion an.
   Setze mindestens `POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD`, `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`,
   `SCREEN_PROXY_SECRET`, `OPENROUTER_API_KEY`, den API-Schlüssel deines gewählten Sandbox-Anbieters, `PAIBOT_HOST`
   und die drei öffentlichen Origins. Setze `PAIBOT_DEPLOY_DIR`, wenn der Checkout nicht am unterstützten
   Linux-Standardort `/srv/paibot` liegt. Nutze für Datenbank-Zugangsdaten URL-sichere Zufallswerte. Wenn du das
   Profil `updater` einschaltest, setze außerdem ein eigenes `PAIBOT_UPDATER_TOKEN` (mindestens 32 Zeichen), das sich
   von `BETTER_AUTH_SECRET`, `SANDBOX_SUPERVISOR_TOKEN` und `SCREEN_PROXY_SECRET` unterscheidet.
3. Lass die Registrierung auf eine Liste beschränkt, solange der Dienst privat ist:

```env
NODE_ENV=production
PAIBOT_HOST=app.example.com
# Optional operator-owned override, for example the Cloudflare allowlist file:
# CADDYFILE_PATH=/etc/paibot/Caddyfile.prod
BETTER_AUTH_URL=https://app.example.com
WEB_ORIGIN=https://app.example.com
API_URL=https://app.example.com
SIGNUPS_ENABLED=true
SIGNUP_ALLOWLIST=owner@example.com,reviewer@example.com
# e2b, novita, daytona, or boat
SANDBOX_PROVIDER=e2b
AGENT_RUNTIME=pi
WAKEUP_DRIVER=graphile
DATA_DIR=/data
# Absolute path of this checkout as the Docker daemon sees it. /srv/paibot is the Linux default;
# set this explicitly for every other layout. See "The deploy directory must be one path" in Upgrading.
PAIBOT_DEPLOY_DIR=/srv/paibot
PAIBOT_IMAGE_TAG=local
# Optional: required only with `--profile updater`.
# PAIBOT_UPDATER_TOKEN=replace-with-32-plus-character-updater-token
```

4. Hole die Images für Datenbank und Proxy, baue die App-Images aus deinem Checkout, starte den Stack und prüfe dann
   seinen öffentlichen Health-Endpunkt:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  pull --ignore-buildable
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  build --build-arg GIT_SHA="$(git rev-parse HEAD)"
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  up -d --wait --pull never
curl --fail https://app.example.com/health
```

**Baue die App-Images beim ersten Deployment, statt sie zu holen.** `PAIBOT_IMAGE_TAG` steht ab Werk auf `local`.
Diesen Tag liefert keine Registry aus. Die Befehle oben bauen deshalb `api`, `worker` und `web` aus dem Checkout, den
du gerade geklont hast. `pull --ignore-buildable` holt nur Postgres und Caddy, die nicht gebaut werden. Der optionale
Befehl unter [Updater-Sidecar](./self-host-upgrading.md#updater-sidecar) baut `updater`, wenn er gebraucht wird.

Das öffentliche `/health` meldet nur, ob der Dienst lebt. Details zu Laufzeit, Sandbox und Revision bleiben auf dem
API-Port unter `/internal/health`. Diesen Pfad leitet der Edge-Proxy nicht weiter:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml exec api \
  node -e "fetch('http://127.0.0.1:3100/internal/health').then(r=>r.text()).then(console.log)"
```

Erst durch `GIT_SHA` meldet `/internal/health` eine `"revision"`. Ein lokal gebautes Image kennt seinen Commit sonst
nicht. Fertige Images aus der Registry bekommen ihn beim Veröffentlichen eingebaut. Für den Wechsel auf einen
Release-Tag brauchst du also nichts weiter: Die Container melden die Revision, aus der das Image gebaut wurde, nicht
ein `GIT_SHA` aus der `.env`.

Sobald ein Release veröffentlicht ist, kannst du diesen Host auf fertige Images umstellen. Setze dazu
`PAIBOT_IMAGE_TAG` auf den Release-Tag und führe `pull` und danach `up -d --wait --pull never` aus. Was ein Tag
zusagt, steht unter [Veröffentlichte Images und Tags](./self-host-upgrading.md#veröffentlichte-images-und-tags).

Die `.env` im Wurzelverzeichnis ist sowohl von Git als auch vom Docker-Build-Kontext ausgeschlossen. Datenbank,
Anwendungsdaten und Caddy-Zertifikate liegen in benannten Docker-Volumes. Das Volume `webassets` hält die gehashten
Web-Assets der letzten Builds (bis zu 20, jedes eine Woche lang, nachdem es ersetzt wurde). So laden offene Tabs nach
einem Update weiter. Es braucht keine Einrichtung und kann jederzeit gelöscht werden.

Die Produktiv-Compose-Datei pinnt Postgres und Caddy auf Digests von Multi-Architektur-Manifesten. Die
veröffentlichten Builds von Anwendung und Updater pinnen die Digests ihrer Basis-Images. Erneuere diese Pins bewusst,
wenn du Sicherheitsupdates von upstream übernimmst. Solange ein Digest gesetzt ist, ändert ein anderer sichtbarer
Major-Tag allein den Inhalt nicht.

## Client-Adressen

Sitzungen, Logs und Sicherheitsereignisse tragen die Adresse des Aufrufers. Die API glaubt einem weitergeleiteten
Header nur, wenn der TCP-Partner in `TRUSTED_PROXIES` steht (IPs, CIDR-Bereiche oder Hostnamen wie der Name eines
Compose-Dienstes). Sie liest diesen Header (`CLIENT_IP_HEADER`, Standard `x-forwarded-for`) von rechts nach links an
vertrauenswürdigen Stationen vorbei. Bei allen anderen gilt der TCP-Partner. Ein Client kann sich seine Adresse also
nicht aussuchen. Ohne Wert ist `TRUSTED_PROXIES` in einem Container `local-networks`: Loopback und jedes Netz, in dem
die API eine Schnittstelle hat. Außerhalb eines Containers ist es nur Loopback, denn die Netze des Hosts können direkte
Clients enthalten. `none` vertraut keinem Proxy. In Compose sind diese Netze die des Stacks selbst. Darin liegen der
Web-Container und das Netzwerk-Gateway, über das sich ein Reverse-Proxy auf dem Docker-Host verbindet. Ein Host-Proxy,
der `X-Forwarded-For` setzt (Caddy tut das; nginx braucht `proxy_set_header X-Forwarded-For
$proxy_add_x_forwarded_for`), wird also ohne Konfiguration geglaubt. Bot-Computer sind nie in diesen Netzen und können
deshalb keine Adresse wählen. Produktiv-Compose setzt stattdessen `caddy`. Für jeden anderen Aufbau liste jeden Proxy
zwischen Internet und API auf. Anmelde-Ratenlimits zählen je Client-Adresse. Wird ein Proxy nicht geglaubt, teilen
sich alle Nutzer ein Limit.

Caddy ermittelt den Client zuerst. `Caddyfile.prod` nimmt den TCP-Partner und überschreibt `X-Forwarded-For` damit.
Hinter einem CDN muss Caddy den Bereichen des CDN vertrauen und dessen Client-Header lesen.
`Caddyfile.cloudflare.example` macht das mit den Bereichen von Cloudflare und `CF-Connecting-IP`. Für ein anderes CDN
kopierst du diese Datei und änderst Bereiche und Header. Wenn du das Cloudflare-Beispiel vor dieser Änderung kopiert
hast, kopiere es erneut.

## Änderungen an der Firewall

Die Härtung des Hosts behält vorhandene Firewall-Regeln bei und installiert `firewall-change.sh` als
`/usr/local/sbin/paibot-firewall-change`. Für spätere Änderungen an der Firewall nutze
`sudo --preserve-env=SSH_CONNECTION /usr/local/sbin/paibot-firewall-change apply COMMAND...`.
Dafür muss `SSH_CONNECTION` erhalten bleiben. Der Befehl sichert `/etc/ufw` und `/etc/default/ufw` und stellt vor dem
Ausführen eine Rücknahme nach drei Minuten scharf. Öffne eine **neue SSH-Verbindung** und führe den ausgegebenen
Befehl `confirm TOKEN` aus. Eine Bestätigung aus der ursprünglichen Verbindung wird abgelehnt. Eine unbestätigte
Änderung stellt die gesicherten Regeln und Standard-Richtlinien wieder her. Der Schutz gilt nicht für beliebige direkte
`ufw`-Befehle oder Änderungen an der Konfiguration des SSH-Daemons.

## Deployen aus CI

Um aus CI zu deployen, installiere `infra/compose/deploy-launcher.sh` als `/usr/local/sbin/paibot-deploy-main` und
gib CI einen Schlüssel, der in den `authorized_keys` des Deploy-Nutzers darauf beschränkt ist
(`restrict,command="/usr/local/sbin/paibot-deploy-main" ssh-ed25519 …`). CI deployt einen Commit auf main erst,
wenn seine Prüfungen bestanden sind und `ci.yml` seine Images veröffentlicht hat. Der Host holt dann
`<PAIBOT_DEPLOY_IMAGE>:sha-<commit>`, statt neben dem laufenden Verkehr zu bauen. `PAIBOT_DEPLOY_IMAGE` ist
standardmäßig `ghcr.io/<owner>/<repo>/app` für das GitHub-Repository, dem der Checkout folgt. Ein Fork holt also, was
seine eigene CI veröffentlicht hat. Schlägt das Holen fehl oder dauert es länger als `PAIBOT_DEPLOY_PULL_TIMEOUT`
(Standard `5m`), schreibt der Deploy eine Warnung ins Log und baut stattdessen den Checkout auf dem Host. Setze
`PAIBOT_DEPLOY_IMAGE=` (leer), um immer zu bauen. Die Images dieses Repositorys sind öffentlich, der Host braucht also
keine Anmeldung an der Registry. Für ein privates Fork-Paket führe als root `docker login ghcr.io` mit einem Token
aus, das nur Pakete lesen darf.

Der Deploy startet jeden neuen API-, Web- und Worker-Container neben den laufenden, einen nach dem anderen. Den alten,
den er ersetzt, stoppt er erst, wenn der neue gesund ist. So nimmt ein Deploy die Seite nicht vom Netz und hält keinen
Chat an. Dann wartet er auf `https://$PAIBOT_HOST/health` und rollt bei einem Fehler zurück, indem er das Image
wiederherstellt, mit dem die vorherigen Container liefen. Der alte Worker wird nicht gestoppt. Er beendet die Jobs,
die er gerade ausführt, bis zu 45 Minuten lang, während der neue neue Jobs übernimmt. Der Deploy wartet auf ihn, bevor
er sich beendet. Das vorherige Release läuft weiter, nachdem die Migrationen gelaufen sind. Eine Migration muss also
weiter mit ihm funktionieren: zuerst hinzufügen, löschen oder umbenennen erst in einem späteren Deploy.

Holen, Bauen und Starten haben Zeitlimits. Ein hängender Schritt lässt den Deploy also fehlschlagen, statt seine
Sperre zu halten. Ein Deploy, der die Sperre belegt vorfindet, endet mit einem Fehlercode. Ein Deploy startet nicht,
wenn weniger als `PAIBOT_DEPLOY_MIN_FREE_GB` (Standard `5`) frei sind. Nach einem gesunden Rollout behält er die
aktuellen und vorherigen App-Images (die vorherigen mit dem Tag `paibot-rollback`), entfernt Images ohne Tag und kürzt
den Build-Cache, den Ersatz-Builds hinterlassen, auf `PAIBOT_DEPLOY_BUILD_CACHE_GB` (standardmäßig 8 GB). Für einen
Checkout außerhalb von `/srv/paibot` schreibe `PAIBOT_DEPLOY_DIR=/absolute/path` (und alle diese Einstellungen) in eine
`/etc/paibot/deploy.env`, die root gehört und die der Deploy-Nutzer lesen kann. Der Launcher führt
`infra/compose/deploy-main.sh` aus `origin/main` aus. Änderungen am Deploy gelten also beim nächsten Deploy. Nur eine
Änderung am Launcher selbst braucht
`sudo install -m 0755 infra/compose/deploy-launcher.sh /usr/local/sbin/paibot-deploy-main`.

## Docker-Computer im Produktiv-Stack

Lege `infra/compose/docker-compose.prod.docker.yml` bei jedem Compose-Aufruf nach der Basisdatei darüber. Dann laufen
Bot-Computer als lokale Docker-Container statt bei einem entfernten Anbieter:

```bash
# Pull only the pull-only dependency images (postgres, caddy, busybox);
# --pull never fails when they are absent locally.
docker compose --env-file .env \
  -f infra/compose/docker-compose.prod.yml \
  -f infra/compose/docker-compose.prod.docker.yml \
  pull --ignore-buildable
GIT_SHA="$(git rev-parse HEAD)" docker compose --env-file .env \
  -f infra/compose/docker-compose.prod.yml \
  -f infra/compose/docker-compose.prod.docker.yml \
  up -d --build --wait --wait-timeout 300 --pull never
```

In diesem Aufbau werden `api`, `worker`, `web`, `supervisor` und `computer` immer aus dem Checkout gebaut.
`pull --ignore-buildable` deckt nur Abhängigkeiten ohne `build`-Abschnitt ab. Willst du veröffentlichte App-Images
deployen statt zu bauen, nutze die Basisdatei ohne das Overlay. Fehlt in `docker compose up --help` die Option
`--wait-timeout` (ältere Compose-Versionen), lass `--wait` weg und prüfe stattdessen mit `docker compose ... ps`.
`--wait` allein kann bei einmalig laufenden Diensten hängen bleiben.

Das Overlay fügt den Supervisor hinzu (App-Image, `user: root`, Docker-Socket), außerdem den einmaligen Build des
`computer`-Images und die Besitzrechte-Korrektur `data-init`. Es richtet API und Worker auf `http://supervisor:7091`
aus und macht `SANDBOX_PROVIDER=docker` zum Standard. Es braucht ein eigenes `SANDBOX_SUPERVISOR_TOKEN` in der `.env`.
`PAIBOT_COMPUTER_*` und die `SANDBOX_*`-Limits gelten wie in `.env.example` beschrieben. Wie der Updater hat der
Supervisor auf dem Host Root-gleiche Rechte. Er veröffentlicht keinen Port, ist nur im internen Netz `app` und Caddy
hat keine Route zu ihm. Bot-Computer sind Geschwister-Container in Netzen je Bot, denen nur der Supervisor und der
Bildschirm-Proxy von `web` beitreten.

Wenn das Profil `updater` ebenfalls eingeschaltet ist, gib dem Sidecar dieselbe Dateiliste und dieselbe Liste neu zu
erstellender Dienste. Sonst bleibt der Supervisor nach Updates auf dem vorherigen App-Image:

```env
PAIBOT_COMPOSE_FILE=infra/compose/docker-compose.prod.yml:infra/compose/docker-compose.prod.docker.yml
PAIBOT_UPDATE_SERVICES=supervisor
```

Der Updater holt Dienste und erstellt sie neu, kann aber das Stub-Image `computer` nicht neu bauen
(`pull_policy: build` lässt sich nicht holen). Baue es auf dem Host neu, wenn sich das Computer-Image ändern soll, zum
Beispiel nach einem Update des Checkouts:

```bash
docker compose --env-file .env \
  -f infra/compose/docker-compose.prod.yml \
  -f infra/compose/docker-compose.prod.docker.yml \
  build computer
```

## Andere Deployment-Aufbauten

API und Worker brauchen dauerhaft laufende Prozesse. Serverlose Request-Handler reichen nicht. Nutze eine
Node.js-Version, die das `package.json` im Wurzelverzeichnis unterstützt, Postgres 16 oder neuer und standardmäßig ein
dauerhaftes `DATA_DIR`-Volume, das API und Worker teilen, mit verschlüsselten Backups außerhalb des Hosts.
Home-Verzeichnisse bleiben auf diesem Volume, außer sie liegen im
[Objektspeicher](./self-host-storage.md#home-verzeichnisse-der-bots-im-objektspeicher). Ist der Objektspeicher ab dem ersten Start
gesetzt, ist `DATA_DIR` nur ein Arbeitsverzeichnis je Prozess. Replikate können dann jeweils ihr eigenes, nicht
dauerhaftes Verzeichnis nutzen. Das gilt nicht, wenn du Docker-Computer betreibst: Sie binden ihr zwischengespeichertes
Home aus `DATA_DIR/homes` ein. API und Worker, die sie starten, müssen dieses Verzeichnis also auf demselben Host
teilen. Das [Datenverzeichnis](./self-host-storage.md#datenverzeichnis) listet, was in jedem Pfad liegt.

Nutze denselben HTTPS-Origin für die Web-App, `/api` und `/rpc`. Erhalte die authentifizierten Routen des
Bildschirm-Proxys. Hinter einem Login-Gate mit Cookies nimm nur `/novnc/session/*` aus
([warum](./self-host-kubernetes.md#ein-login-gate-hinzufügen-ohne-den-computer-zu-stören)). Wähle einen
[Computer-Anbieter](./self-host-sandbox-providers.md#einen-anbieter-wählen), der zur Vertrauensgrenze des Dienstes passt.
`SIGNUPS_ENABLED` und `SIGNUP_ALLOWLIST` gelten bei jedem Start der API aus der Umgebung.
