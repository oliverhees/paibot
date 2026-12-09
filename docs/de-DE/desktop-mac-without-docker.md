<!-- Übersetzt aus docs/desktop-mac-without-docker.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Dieser Computer auf einem Mac ohne Docker

[English](../desktop-mac-without-docker.md)

Stand: gebaut in `apps/desktop` (`native-stack.ts`, `mac-runtime.ts`, `docker-move.ts`). Auf Macs mit Apple Silicon
und macOS 26 oder neuer führen Release-Builds, die ein Server-Paket nennen, **Dieser Computer** ohne Docker aus. Jede
andere Plattform und jeder Build ohne Server-Paket behält den Docker-Weg unverändert.

## Zusammenfassung

- Die Serverseite braucht kein Docker. API, Worker und Web laufen als normale Node-Prozesse, gebunden an
  `127.0.0.1`. Die Datenbank ist das offizielle Image `postgres:16` mit dem Digest, den Compose festlegt. Sie läuft
  als eigene VM über dieselbe Computer-Laufzeit und ist nur auf `127.0.0.1` veröffentlicht.
- Bot-Computer laufen als je eine leichte Linux-VM über Apples quelloffene Laufzeit `container` (Apache 2.0,
  Virtualization.framework), aus dem **unveränderten** veröffentlichten Computer-Image. Ein neuer Sandbox-Anbieter,
  `local-vm`, steckt in der bestehenden Schnittstelle `SandboxProvider`, so wie der Incus-Anbieter: kein Supervisor,
  kein Docker-Socket, der Bildschirm ist über die Adresse der VM erreichbar.
- Nichts ist mitgeliefert: Der Download der App wird nicht größer. Das Server-Paket und (außer die Person nutzt
  schon eine) die Computer-Laufzeit werden heruntergeladen, festgelegt über Größe und SHA-256. Das Datenbank-Image
  wird über seinen Digest geholt. All das passiert erst, wenn **Dieser Computer** gewählt wird. Der erste Start
  dauert etwa eine Minute plus den Download der Computer-Laufzeit. Spätere Starts dauern etwa 5 Sekunden.
- Die Trennung ist stärker als heute: Jeder Computer bekommt einen eigenen Kernel und eine eigene VM, statt sich die
  VM von Docker Desktop zu teilen. Er sitzt in einem eigenen Netz, und eine Firewall in der VM hält alles, was darin
  läuft, vom Mac, vom lokalen Netz und von anderen Computern fern. Das Internet erreicht er weiter.

## Server-Stack ohne Docker

| Heute (Docker Compose)                    | Mac ohne Docker                                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Container `postgres:16`, benanntes Volume | Dasselbe Image mit demselben Digest als VM über die Computer-Laufzeit: VM, Netz und Volume `paibot-postgres`, 1 GB, nur `127.0.0.1:<port>` |
| Container `migrate` (`pnpm db:deploy`)    | Derselbe Migrations-Code, ausgeführt von Electron als Node, bevor die API startet                                                          |
| Container `api`, `worker`                 | Jeweils `dist/index.js`, ausgeführt mit `ELECTRON_RUN_AS_NODE=1` aus dem App-Binary (kein eigenes Node)                                    |
| Container `web` (`vite preview`)          | Die gebauten Web-Dateien plus der bestehende Bildschirm- und API-Proxy, ausgeliefert von einem kleinen Node-Prozess auf Loopback           |
| `sandbox-supervisor` + Docker-Socket      | Entfällt. API und Worker rufen die CLI `container` (die der Person oder die heruntergeladene) über den Anbieter `local-vm` auf             |

### Wie die Desktop-App ihn ausführt

`main.ts` wählt den Controller einmal pro Start. `NativeStackController` hat dieselbe Oberfläche wie der
Docker-`LocalStackController` (`webUrl`, `state`, `start`, `stop`, `abort`, `matchesDesiredStack`) und sendet
dieselben Ereignisse. Der Einrichtungsbildschirm zeigt ihn also unverändert an: Downloads melden in der Phase
`pulling` Bytes pro Bestandteil, und Meilensteine und Ausgaben der Migration erscheinen als Ausgabezeilen.

Ein Start, der Reihe nach:

1. Teilt sich mit dem Docker-Weg die `.env` (erzeugte Geheimnisse, eigene Einstellungen der Person), das
   Stack-Token und die Datei mit der Web-URL in `<userData>/stack`. Stoppt Prozesse, die ein abgestürzter Start
   zurückgelassen hat (erfasst in `run/*.pid` und gegen ihre Befehlszeile geprüft; die Datenbank zuletzt).
2. Parallel: das Server-Paket (`server-bundle.json` in den Ressourcen der App; `PAIBOT_SERVER_BUNDLE=<local .tar.xz>`
   in ungepackten Builds) und die Computer-Laufzeit (unten), dann das Datenbank-Image über diese Laufzeit (über den
   Digest, `--platform linux/arm64`, nur wenn es fehlt). Jeder Download fließt in eine temporäre Datei, wird auf
   Größe und SHA-256 geprüft und erst dann in einen Arbeitsordner entpackt, der in `runtime/<name>-<version>`
   umbenannt wird.
3. Legt die Datenbank-VM einmal an: `paibot-postgres` in einem eigenen Netz, ein Volume mit demselben Namen und
   `PGDATA` in einem Unterordner (die Wurzel des Volumes enthält `lost+found`), Owner und Datenbank `paibot`, und
   `POSTGRES_PASSWORD` über die Umgebung der CLI statt über ihre Argumente. Der gespeicherte Port bleibt, solange
   er frei ist. Ist er belegt, wird die VM auf einem neuen Port neu angelegt, das Volume bleibt. Eine VM, die ein
   abgestürzter Start laufen ließ, wird zuerst gestoppt, weil die Laufzeit sich nur an VMs hängt, die sie selbst
   startet. Die VM läuft dann unter `container start --attach`, also geht ihre Ausgabe nach `logs/postgres.log`, und
   die App sieht, wenn sie stoppt. Der Start wartet auf den Server, der im Netz lauscht: Auf einem neuen Volume
   meldet auch der Einrichtungsserver des Images Bereitschaft.
4. Führt den Migrations-Einstieg des Pakets aus (Owner-Login `paibot` mit `POSTGRES_PASSWORD`, Laufzeit-Login
   `paibot_app` mit `POSTGRES_APP_PASSWORD`). Der Name des Owners ist fest, statt aus `POSTGRES_USER` gelesen zu
   werden. So kann er nie der Laufzeit-Login sein.
5. Startet API, Worker und Web mit `ELECTRON_RUN_AS_NODE=1` auf Loopback-Ports. API und Worker bekommen die `.env`
   ohne die Zeilen nur für Compose und für den Owner-Login (auch `DATABASE_MIGRATION_URL`), dazu
   `SANDBOX_PROVIDER=local-vm`, `LOCAL_VM_CLI`, `LOCAL_VM_COMPUTER_IMAGE` (das Image-Tag der App), das Stack-Token
   und die Computer-Brücke des Hosts auf `127.0.0.1`. Das Web bekommt nur, was Compose ihm gibt.
   `PAIBOT_ENV_FILE=none` verhindert, dass der Server eine `.env` aus einem übergeordneten Ordner liest, etwa aus
   dem Home-Verzeichnis.
6. Wartet auf `/health` der API und auf die angemeldete Stack-Prüfung des Webs. Entfernt dann ungenutzte
   Laufzeit-Versionen und holt das Computer-Image im Hintergrund.

Ist ein App-Update heruntergeladen und der Stack bereit, holt die App das Server-Paket des Updates im Hintergrund:
Sie liest `server-bundle.json` aus dem Release des Updates (neben dem Paket, das die laufende App nennt) und
installiert es auf dieselbe Weise in `runtime/server-<next version>`, das beim Aufräumen erhalten bleibt. Der erste
Start nach dem Update findet es dann schon entpackt. Die Marke `.complete` hält fest, aus welchem SHA-256 entpackt
wurde. Die aktualisierte App nutzt es also nur, wenn ihr eigener signierter Deskriptor denselben Hash festlegt.
Sonst, oder wenn das Vorab-Laden fehlschlug, lädt sie das Paket wie bisher herunter.

Die Ports stehen in `.native-ports` (Datenbank, API und welche Laufzeit die Datenbank hält) und `.desktop-web-url`
(Web) und werden genutzt, solange sie frei sind. So überstehen die Web-Adresse und ihre Anmeldung einen Neustart.
Ein belegter Port wird ersetzt und gespeichert. Ein Prozess, der abstürzt, nachdem der Stack bereit ist, auch die
Datenbank-VM, startet mit Wartezeit neu (1 s, verdoppelt bis 30 s, zurückgesetzt nach einer Minute Laufzeit). Ein
Absturz während des Starts lässt den Start mit den letzten Log-Zeilen dieses Prozesses scheitern. Die Ausgabe geht
nach `logs/<name>.log` (die des vorherigen Starts in `<name>.previous.log`). Beenden der App stoppt alles: SIGTERM,
dann die Datenbank-VM mit SIGINT, das die Laufzeit an Postgres weitergibt, für ein schnelles, sauberes Herunterfahren,
nach einer Schonfrist SIGKILL.

### Welche Computer-Laufzeit genutzt wird

Pro macOS-Sitzung kann nur ein `container`-System laufen (feste launchd-Labels `com.apple.container.*`). Die App
fragt den registrierten launchd-Dienst, `/usr/local/bin/container` und ihre eigene Kopie:

1. Ein System, das schon mit 1.7.0 oder neuer läuft, wird so genutzt, wie es ist, egal wer es gestartet hat. Es
   wird nichts heruntergeladen.
2. Sonst wird ein eigenes `/usr/local/bin/container` der Person mit 1.7.0 oder neuer mit dessen eigenen Vorgaben
   gestartet.
3. Sonst lädt die App Apples signierten Installer herunter (mit `pkgutil --check-signature` auf die Developer ID von
   Containerization und Notarisierung geprüft, dann entpackt, ohne zu installieren). Sie behält die CLI, den
   API-Server und die vier Plugins, die Computer brauchen, und startet sie mit eigenen Ordnern für Installation, App
   und Logs unter `<userData>/stack`.

Läuft unsere Kopie und die Person installiert später eine eigene, stoppt der nächste Start unsere und startet ihre,
außer unsere hält die Datenbank. Eine Kopie von uns, die älter als 1.7.0 ist, wird genauso gestoppt und ersetzt. Das
Datenbank-Volume liegt im App-Ordner der Laufzeit, die es angelegt hat. Sobald unsere Kopie es hält, wird unsere also
bevorzugt gestartet, vor der Installation der Person. Fehlt die Datenbank im laufenden System und sagt
`.native-ports`, dass sie im anderen liegt (festgehalten, bevor etwas angelegt wird, also zählt auch ein erster
Start, der mittendrin abbrach), scheitert der Start mit der Bitte, das laufende System zu beenden, statt eine leere
Datenbank anzulegen. Ein System, das die App nicht gestartet hat, wird nie gestoppt: Ist es älter als 1.7.0,
scheitert der Start mit der Bitte, es zu aktualisieren oder zu beenden.

## Bot-Computer

### Geprüfte Möglichkeiten

| Möglichkeit                                                      | Ergebnis                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Apples CLI `container` und ihre Dienste, mitgeliefert            | **Gewählt.** Unverändertes Image, Apache 2.0, von Apple gepflegt, monatliche Releases. Braucht nur das uneingeschränkte Entitlement `com.apple.security.virtualization`                                      |
| Eigener Swift-Helfer auf dem Containerization-Framework          | Langfristig sauberer: ein kleines Binary, ein eigenes launchd-Label, kein Plugin-Aufbau. Mehr eigener Code (Image holen, Netz, exec). Neu prüfen, wenn die Dienste der CLI stören                            |
| Eine gemeinsame Linux-VM mit dem bestehenden Supervisor + Docker | Behält den Docker-Aufbau, aber wir müssten ein ganzes VM-Image samt Docker-Engine ausliefern und aktualisieren und verlören die Trennung durch eine VM pro Computer                                          |
| Bot-Desktops auf dem Host ausführen                              | Nein. Der Computer ist die Sicherheitsgrenze                                                                                                                                                                 |
| Lima, colima, OrbStack, Podman machine                           | Jede ist eine weitere Laufzeit zum Installieren oder Mitliefern, bringt ein eigenes VM-Image mit, und die meisten stehen nicht unter einer freizügigen Lizenz mit einem vertrauenswürdigen Anbieter dahinter |

### Der Anbieter `local-vm`

`packages/adapters/src/providers/computer/local-vm/apple-container-sandbox.ts` (etwa 400 Zeilen, größtenteils
Weitergabe an die gemeinsamen `ExecComputer` und `LinuxDesktop`), gewählt mit `SANDBOX_PROVIDER=local-vm`:

- **Bereitstellen**: ein neuer Name pro Start, ein Netz mit demselben Namen, dann `container run --detach` (ohne
  `--rm`, damit eine beendete VM gelistet bleibt und das Aufräumen sie samt Netz entfernt) mit der Bot-ID als Label,
  standardmäßig 2 CPUs und 2 GB, `--uid 1000 --gid 1000 --cap-drop ALL --cap-add CAP_NET_ADMIN` und dem
  Image-Befehl unter `setpriv --no-new-privs`, wie beim Incus-Anbieter. Eine gespeicherte laufende VM desselben Bots
  wird weiter genutzt. Alles andere mit dem Label dieses Bots wird entfernt.
- **Ausgehenden Verkehr sperren**: Bevor eine VM genutzt wird (neu oder weiter genutzt), lädt der Anbieter als root
  darin eine nftables-Tabelle und prüft, dass sie da ist. Ausgehend darf die VM DNS auf ihrem Gateway und das
  öffentliche Internet erreichen, sonst nichts: nicht den Mac (das Gateway), keine privaten, link-lokalen, CGNAT-
  oder Multicast-Bereiche und keine anderen Computer. Eingehend darf nur das Gateway (der Mac, also der Web-Proxy)
  die Bildschirm-Ports erreichen. `CAP_NET_ADMIN` bleibt nur, damit root die Regeln laden kann. Die uid 1000 des Bots
  hat keine wirksamen oder erlaubten Capabilities, und no-new-privs verhindert, dass sie welche bekommt. Sie kann
  die Regeln also nicht ändern. Lassen sich die Regeln nicht laden (ein Image ohne `nft`), wird die VM entfernt und
  der Start scheitert.
- **Exec, Dateien, Arbeitsbereich**: `container exec --interactive --uid 1000` liefert die Streams für den
  gemeinsamen `ExecComputer`. Befehle, Datei-Werkzeuge und Import und Export per tar verhalten sich also genau wie
  bei Incus.
- **Bildschirme und Terminal**: die gemeinsame Linux-Desktop-Laufzeit. Bildschirm-URLs zeigen auf die Adresse der
  VM, die der Host (und damit der Web-Proxy) direkt erreicht.
- **Dauerhaftigkeit**: Wie bei Incus und Kubernetes sind VMs Wegwerf-Maschinen. Der Arbeitsbereich wird beim Booten
  hineinkopiert und an den bestehenden Checkpoints in `DATA_DIR` gesichert. Die Art steht bei den anderen Arten mit
  Home auf dem Server und bei den Terminal-Arten.
- Das Paket wird nur mit dynamischem `import()` geladen, wenn es gewählt ist. Keine neue npm-Abhängigkeit.

Der Name der Art und ihre Einstellungen (`LOCAL_VM_CLI`, `LOCAL_VM_COMPUTER_IMAGE`, `LOCAL_VM_CPUS`,
`LOCAL_VM_MEMORY`) bleiben anbieterneutral. Nur die Adapter-Datei nennt Apple.

## Was heruntergeladen wird, und wann

Nichts davon steckt im Download der App. Alles wird geholt, wenn **Dieser Computer** zum ersten Mal startet.

| Bestandteil                                           | Download | Auf der Platte | Quelle                                                              |
| ----------------------------------------------------- | -------- | -------------- | ------------------------------------------------------------------- |
| Server-Paket (API, Worker, Web, Migrationen)          | 117 MB   | ~900 MB        | GitHub-Anhang dieses Releases, festgelegt über `server-bundle.json` |
| Postgres-16-Image (linux/arm64)                       | 152 MB   | 452 MB         | Docker Hub über die Laufzeit, Digest aus Compose im Code festgelegt |
| Computer-Laufzeit 1.7.1 (nur wenn keine genutzt wird) | 170 MB   | 182 MB         | Apples signiertes Release-Paket, im Code festgelegt                 |
| Linux-Kernel für die VMs                              | ~30 MB   | ~30 MB         | Von der Laufzeit selbst beim ersten Start geholt                    |
| Computer-Image                                        | —        | 1.58 GB        | Im Hintergrund geholt, sobald der Stack bereit ist                  |

## Upgrade und Datenordner

- Aufbau unter `<userData>/stack`: `data/` (`DATA_DIR`: Homes, Revisionen), `vm/` (App-Ordner unserer Laufzeit:
  Images, Kernel, Netze und das Datenbank-Volume, wenn unsere es hält), dazu die bestehenden Geheimnis- und
  Token-Dateien. Mit der eigenen Laufzeit der Person liegt das Volume in deren App-Ordner.
- App-Updates führen Migrationen nach denselben Regeln wie auf Servern aus (das vorherige Release muss weiter
  funktionieren) und starten dann die Prozesse neu. Auf einem Rechner braucht es kein schrittweises Deployment.
- Große Postgres-Upgrades: derselbe Ablauf wie `infra/compose/upgrade-postgres.sh`, über die Laufzeit ausgeführt:
  jede Rolle und Datenbank aus der 16er-VM sichern, in die neue Hauptversion auf ein neues Volume einspielen,
  prüfen, dann umschalten. Noch nicht gebaut. Bis dahin bleibt das Image über den Digest auf 16 festgelegt, wie in
  Compose.
- Updates des Computer-Images: Der bestehende Ablauf **Update computer** baut aus dem
  eingestellten Image neu. Die App legt das Image-Tag ihrer eigenen Version fest.
- Docker-Nutzer: Gibt es einen Docker-Stack (seine Compose-Datei liegt im Stack-Ordner), noch keinen nativen Stack
  (`.native-ports`), ist die gespeicherte Einrichtung **Dieser Computer** und antwortet Docker, fragt die App einmal
  („PaiBot ohne Docker ausführen?“ mit **Übertragen** (englisch: Move) und **Docker behalten**) und merkt sich die Antwort in
  `.desktop-stack-choice`. **Docker behalten** behält den heutigen Weg. **Übertragen** behält dieselbe `.env` (also gehen
  `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY` und die anderen Geheimnisse mit) und macht beim nächsten Start, nachdem die
  Datenbank-VM läuft und vor den Migrationen, Folgendes: Es leert die Datenbank `paibot`, stoppt API, Worker, Web
  und Supervisor in Docker, legt die Rolle `paibot_app` an, wenn sie fehlt, und leitet dann
  `pg_dump --format=custom` aus dem Docker-Datenbank-Container über die App in
  `pg_restore --no-owner --exit-on-error` in der Datenbank-VM. Beide nutzen die eigenen Werkzeuge der jeweiligen
  Datenbank über deren lokalen Socket. So wird kein Passwort genutzt und keine Shell läuft auf dem Mac. Danach
  kopiert es `/data` mit `docker cp` aus dem gestoppten API-Container und stoppt den ganzen Docker-Stack, ohne ihn
  oder seine Volumes zu entfernen (nach bestem Bemühen: Ein Stack, der nicht sauber stoppt, wird in der Ausgabe
  vermerkt und macht den Umzug nicht rückgängig). Erst dann ist der Umzug als erledigt markiert
  (`.docker-imported`). Scheitert ein Schritt, werden die gestoppten Docker-Dienste wieder gestartet, die
  Docker-Daten bleiben unberührt, und **Erneut versuchen** startet den Umzug neu. Ohne die Marke wird ein Umzug, den
  Beenden oder ein Absturz unterbrochen hat, beim nächsten Start aus einer geleerten Datenbank und kopierten
  Dateien wiederholt. Scheitert eine Seite des Dump-Streams, wird die andere sofort gestoppt.
- Eine Compose-Datei, die ein nicht mehr installiertes Docker zurückgelassen hat, hält nicht am Docker-Weg fest:
  Der native Stack startet, es wird nichts gefragt und nichts eingespielt. Nur ein Umzug, dem die Person zugestimmt
  hat, spielt Daten ein. Eine spätere Neuinstallation von Docker ersetzt also nie die native Datenbank. Ein
  installiertes, aber nicht laufendes Docker behält den Docker-Weg wie bisher.
- Computer werden aus gespeicherten Homes neu bereitgestellt, weil sich die Art des Anbieters ändert. Das deckt der
  Lebenszyklus schon ab.
- Zurück zu Docker: Der Docker-Stack und seine Volumes bleiben, wo sie sind. Nichts zieht automatisch zurück.

## Sicherheit und Trennung im Vergleich zu heute

| Thema                    | Docker Desktop heute                                                       | Nativer Stack + `local-vm`                                                                                                                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Computer gegen Computer  | Container teilen sich eine Linux-VM und einen Kernel. Docker-Netze pro Bot | Eine VM und ein Kernel pro Computer. Ein Netz pro Computer, gegenseitig nicht erreichbar                                                                                                                                       |
| Computer gegen Host      | VM von Docker Desktop. Host-Dienste über `host.docker.internal` erreichbar | Von der Firewall in der VM abgelehnt, außer DNS auf dem Gateway                                                                                                                                                                |
| Ausgehende Einschränkung | Auf Docker Desktop nicht unterstützt (`open`)                              | Immer an: nur öffentliches Internet, in jeder VM durchgesetzt. Ein Bot, der in seiner VM root wird, könnte sie aufheben                                                                                                        |
| Privilegierter Teil      | Der Supervisor hält den Docker-Socket, root-gleich auf der Docker-VM       | Kein Socket. API und Worker können als angemeldeter Nutzer VMs anlegen, mehr nicht                                                                                                                                             |
| Server-Prozesse          | In der Docker-VM                                                           | Laufen als Nutzer auf dem Host, an Loopback gebunden. Sie sind unser Code. Bot-Befehle laufen weiter nur in VMs                                                                                                                |
| Datenbank                | Container in einem Compose-Netz, dem nur die Server-Container beitreten    | Eine VM in einem eigenen Netz, nur auf `127.0.0.1` des Macs veröffentlicht. Computer erreichen sie nicht. Ihr eigener ausgehender Verkehr hat keine Firewall (das offizielle Image hat kein `nft`). Sie führt nur Postgres aus |
| Code von Dritten         | Docker Desktop (von der Person installiert)                                | Apples signiertes `container`, über SHA-256 festgelegt, und das offizielle Image `postgres:16` mit dem Digest aus Compose                                                                                                      |

Die nativen Server-Prozesse bekommen den Dateizugriff des Nutzers. Bot-Befehle laufen nie auf dem Host, außer der
Nutzer schaltet den bestehenden Zugriff auf den lokalen Computer ein. Der bleibt unverändert.

## Was nicht geht oder nicht unterstützt wird

- Intel-Macs und macOS 15 oder älter: Dort bleibt Docker der Weg.
- Einstellungen nur für Docker: `SANDBOX_COMPUTER_EGRESS=restricted`, die IPv6-Einstellungen, geteilte
  Host-Ordner und `SANDBOX_SCREEN_NETWORK`. Geteilte Host-Ordner ließen sich später auf
  `container run --volume` abbilden.
- Computer behalten zwischen Stopps keine Änderungen am Betriebssystem (nur den Arbeitsbereich), wie bei Incus und
  Kubernetes.
- Angeforderte CPUs sind nur ein Hinweis: Eine VM meldete 3 CPUs, als 2 angefordert waren.
- Die Dienste von `container` nutzen feste launchd-Labels `com.apple.container.*`. Die App teilt sich also ein
  laufendes System, statt ein zweites zu starten (siehe Auswahl der Laufzeit). Unsere Ressourcen haben eigene Namen
  (`paibot-`-Namen, das Label `paibot.bot-id`), also fassen wir die der Person nie an. VM, Netz und Volume der
  Datenbank heißen `paibot-postgres` und haben kein Bot-Label. Der Anbieter `local-vm` entfernt nur VMs mit dem Label
  eines Bots, also fasst sein Aufräumen sie nie an. Eine Laufzeit hält die Datenbank eines nativen Stacks.
- Worker-Jobs, die beim Beenden laufen, bekommen eine kurze Schonfrist (nicht die 50 Minuten von Compose), bevor
  der Prozess beendet wird. Ihre Sperren laufen ab wie nach jedem Absturz.
- `SANDBOX_PROVIDER` ist auf diesem Weg immer `local-vm`, egal was in der gemeinsamen `.env` steht.
- Keine API ist außerhalb von Loopback erreichbar. Handys im LAN erreichen einen nativen Stack also nicht ohne die
  bestehenden Wege für den Fernzugriff.

## Entschieden

- Computer dürfen den Mac und das lokale Netz nicht erreichen. Der Agent nutzt den Mac nur über den bestehenden,
  freigegebenen Zugriff auf den lokalen Computer.
- Alles wird erst bei Bedarf heruntergeladen, nur wenn **Dieser Computer** gewählt ist.
- Ein `container`-System, das die Person schon nutzt oder installiert hat, wird weiter genutzt. Unseres wird nur
  heruntergeladen, wenn es keins gibt.
- Bestehenden Docker-Nutzern wird der Umzug einmal angeboten.
- Die Datenbank ist das offizielle Image `postgres:16` mit demselben Digest wie in Compose, ausgeführt über die
  Computer-Laufzeit. Es ersetzt die Postgres-Binaries aus Test-Fixtures, die die erste Version heruntergeladen hat.

## Später

- Ein kleiner Swift-Helfer auf dem Containerization-Framework mit eigenem launchd-Label würde die Einschränkung
  durch das gemeinsame System ganz aufheben. Lohnt sich nur, wenn das Teilen echte Probleme macht.
- Kernel: den nutzen, den `container` herunterlädt, oder einen eigenen, minimalen bauen.
