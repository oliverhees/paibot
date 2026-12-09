<!-- Übersetzt aus docs/self-host-sandbox-providers.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Sandbox- und Computer-Anbieter beim Selbst-Hosten

[English](../self-host-sandbox-providers.md)

`SANDBOX_PROVIDER` legt fest, wo Bot-Computer laufen. Workspace-Bots teilen sich standardmäßig einen Team-Computer.
Private Computer sind optional. Wie Teilen und Speichern funktionieren, steht unter
[Computer-Laufzeit und Isolation](./computer-runtime.md).

Setze `COMPUTER_DEFAULT_MODE=dedicated` auf API und Worker, damit jeder neue Bot einen privaten Computer bekommt, wenn
seine Anfrage keinen wählt. Eine ausdrückliche Wahl gilt weiterhin, und bestehende Bots behalten ihren Computer.
Private Computer zählen gegen `SANDBOX_MAX_COMPUTERS_PER_USER`.

## Schnellauswahl

| Ziel                                                       | Setzen                                                                                    | Außerdem nötig                                                                                                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lokale Docker-Computer                                     | `SANDBOX_PROVIDER=docker`                                                                 | `SANDBOX_SUPERVISOR_TOKEN`, Computer-Image, Docker-Socket für den Supervisor                                                                          |
| Nur Oberfläche, keine Computer                             | `SANDBOX_PROVIDER=none`                                                                   | Keine Anbieter-Zugangsdaten; Compose mit veröffentlichten Images verlangt trotzdem `SANDBOX_SUPERVISOR_TOKEN`                                         |
| Verwalteter entfernter Desktop                             | `e2b` / `novita` / `daytona` / `createos` / `boat` / `boxd` / `instabox` / `digitalocean` | `SANDBOX_SUPERVISOR_TOKEN` (Compose mit veröffentlichten Images), passender API-Schlüssel (und optionale URL-Einstellungen für Daytona/CreateOS/Boat) |
| Ein Pod je Computer im eigenen Cluster                     | `SANDBOX_PROVIDER=kubernetes`                                                             | API und Worker laufen im Cluster, ein Namespace und eine Role, die Pods anlegen, lesen, löschen und per exec betreten darf                            |
| Ein App-Container je Computer auf dem eigenen Incus-Server | `SANDBOX_PROVIDER=incus`                                                                  | Adresse der Incus-API, ein Client-Zertifikat, das auf ein Projekt beschränkt ist, und eine Route von API, Worker und Web zum Netz der Computer        |
| Eine VM je Computer auf exe.dev                            | `SANDBOX_PROVIDER=exe`                                                                    | Ein auf einen Tag beschränktes API-Token von exe.dev oder ein privater SSH-Schlüssel                                                                  |
| Eine VM je Computer auf einem Mac mit Apple-Chip           | `SANDBOX_PROVIDER=local-vm`                                                               | macOS 26 oder neuer und Apples Laufzeit `container` mit gestartetem Systemdienst                                                                      |

[Compose](../../infra/compose/docker-compose.images.yml) mit veröffentlichten Images nutzt standardmäßig **`docker`**.
Es startet immer den Supervisor und verlangt `SANDBOX_SUPERVISOR_TOKEN`, auch bei `none` und bei entfernten
Anbietern. Diese Zugangsdaten des Stacks ersetzen nicht den API-Schlüssel eines entfernten Anbieters.

## Einrichtung in den Einstellungen

Setze `COMPUTER_SETTINGS_ENABLED=true` auf der API, um das einzuschalten. Admins können dann unter
**Einstellungen → Computer** bei **New computers run on** einen unterstützten Anbieter
wählen und seine Felder speichern. Die API liefert die Feldbeschreibungen des Anbieters und prüft die Werte auf dem
Server. Zugangsdaten werden verschlüsselt im Geheimnisspeicher abgelegt und nie zurückgegeben. Ein leeres
Geheimnisfeld behält seinen gespeicherten Wert für denselben Anbieter und dasselbe Ziel. Wer eine URL ändert, muss die
Zugangsdaten erneut eingeben. **Standard** nutzt `SANDBOX_PROVIDER`. Docker, Kubernetes, Incus, exe.dev, desktop,
fake und none lassen sich nur über Umgebungsvariablen einrichten. Für Desktop- und Fake-Installationen sind
Überschreibungen in den Einstellungen abgeschaltet.

Das Kontoformular bietet nur Anbieter an, die Computer im Besitz eines Kontos ausdrücklich unterstützen.
Team-Computer folgen der Wahl im Konto ihres Eigentümers. Private Computer nutzen die Wahl der Installation. Felder und
Voraussetzungen dieses Adapters stehen unter [Wuying einrichten](./wuying-computers.md).

Einen Computer auf der eigenen Anbieter-Verbindung eines Kontos rechnet dieser Anbieter mit dem Konto ab. Seine
Laufzeit wird trotzdem erfasst, verbraucht aber nichts vom Computer-Kontingent der Organisation.

### Anmelden statt Schlüssel einfügen

Ein Anbieter kann für Konten eine Anmeldung per OAuth anbieten. Sobald die Installation eine App bei diesem Anbieter
registriert hat, zeigt das Kontoformular statt der Schlüsselfelder **Bei <Anbieter> anmelden**. PaiBot speichert die
Tokens verschlüsselt, erneuert sie einmal für alle Prozesse und beendet die Anmeldung beim Anbieter, wenn das Konto
zu einem anderen wechselt.

Boat unterstützt das. Registriere eine App mit der Redirect-URI `<WEB_ORIGIN>/computers/sign-in/callback`
(`boat app create "<name>" --redirect-uri <that URI>`) und setze dann `BOAT_OAUTH_CLIENT_ID` und
`BOAT_OAUTH_CLIENT_SECRET` auf API und Worker. PaiBot fragt nur die Scopes an, die es nutzt, und darf nur Sandboxes
löschen, die es selbst angelegt hat.

## Einen Anbieter wählen

Die Electron-Desktop-App ist ein Client derselben API. Docker bleibt der Standard. Bei einer lokalen Instanz, die die
App verwaltet, kann die Person am Gerät **Use this Mac** (macOS) oder **Use this computer** (Windows/Linux)
wählen. Nach einer Bestätigung im System schickt eine angemeldete Brücke Befehle vom
Docker-Backend an Electron. Dort laufen sie unter deinem Benutzerkonto im Betriebssystem. **Computerzugriff …** im
App-Menü ändert die Wahl. **Zugriff auf lokalen Computer widerrufen** trennt laufende Vorgänge sofort und widerruft
die gespeicherte Erlaubnis. Für die lokale Ausführung muss die Desktop-App weiterlaufen. Wer sich mit einer
bestehenden entfernten Instanz verbindet, gibt ihr keinen Zugriff auf seinen Computer. Browser- und Handy-Clients
nutzen den Computer, den die Installation eingerichtet hat. Ihren eigenen Rechner stellen sie nicht bereit.
`SANDBOX_PROVIDER=desktop` ist eine eigene Einrichtung nur für die Entwicklung, für Backends, die direkt auf dem
gewünschten Rechner laufen.

Native Lesezugriffe auf Dateien und Workspace-Exporte sind auf 8 MiB je Datei begrenzt. Eine größere Datei im
Workspace lässt den Checkpoint fehlschlagen und behält den zuvor gespeicherten Workspace. Lokale Dateien bleiben auf
dem Computer. Schreibzugriffe sind durch die Grenze von 12 MiB je kodierter Anfrage beschränkt.

- **Veröffentlichte Images** (`docker-compose.images.yml`) nutzen standardmäßig `SANDBOX_PROVIDER=docker` mit einem
  lokalen Supervisor und dem veröffentlichten Image `ghcr.io/oliverhees/paibot/computer`. Ein E2B-Konto ist nicht
  nötig. Optional: Setze `e2b`, `novita`, `daytona`, `createos`, `boat` oder `digitalocean` und den passenden
  API-Schlüssel für entfernte Computer.
- **Docker** ist der Standard für den Schnellstart mit veröffentlichten Images und für einen Source-Checkout oder den
  vollständigen lokalen Compose-Stack. Workspace-Bots teilen sich standardmäßig einen dauerhaften Team-Computer.
  Private Computer sind optional. Halte den Supervisor privat, wie es die mitgelieferten Compose-Dateien tun.
- **E2B** lässt Bot-Computer getrennt vom PaiBot-Host laufen und eignet sich gut für öffentliche Installationen oder
  Produktion mit vielen Nutzern. PaiBot sichert den übertragbaren Workspace und das Verzeichnis des Browserprofils per
  Checkpoint in `DATA_DIR`. Die E2B-Festplatte ist ein Laufzeit-Cache, nicht die dauerhafte Quelle der Wahrheit.
- **Daytona** bietet denselben Vertrag für entfernte Computer über Daytona-Sandboxes. Richte `DAYTONA_API_KEY` ein und
  optional `DAYTONA_API_URL` / `DAYTONA_TARGET` / `DAYTONA_SNAPSHOT`.
- **CreateOS** bietet denselben Vertrag für entfernte Computer über Desktop-Sandboxes von CreateOS. Richte
  `CREATEOS_SANDBOX_API_KEY` ein und optional `CREATEOS_SANDBOX_BASE_URL`, `CREATEOS_SANDBOX_SHAPE` oder
  `CREATEOS_SANDBOX_ROOTFS`. PaiBot nutzt standardmäßig `https://api.sb.createos.sh`, `s-2vcpu-2gb` und `desktop:1`.
- **Boat** bietet einen verwalteten Linux-Desktop über `BOAT_API_KEY` und optional `BOAT_API_URL`. PaiBot legt
  Sandboxes immer mit `noEnv: true` an oder setzt sie so fort, hält den übertragbaren Workspace unter
  `/home/user/paibot-home` und erneuert eine TTL von zwei Stunden. Boat nutzt die gemeinsame Linux-Desktop-Laufzeit
  und geschützte Port-Routen für gleichzeitige Bot-Desktops. Jeder Bot hat sein eigenes dauerhaftes Chrome-Profil.
  Anmeldungen werden nicht zwischen Bots geteilt.
- **Zugriff auf den lokalen Computer** in der Electron-Instanz, die die App verwaltet, führt Befehle unter Windows,
  macOS oder Linux über die native Brücke aus. Bots können lokale Dateien lesen und ändern und installierte Apps über
  Befehle des Betriebssystems starten, im Rahmen der Rechte deines Kontos und des Betriebssystems. Übertragbare
  Datei-Werkzeuge und Checkpoints bleiben auf die Workspaces der Bots beschränkt. Für andere lokale Ordner nutzt du
  Befehle. Unter macOS und Windows bekommen auch die eigenen Chats der Eigentümerin oder des Eigentümers die
  Bildschirm-Werkzeuge des gekoppelten Computers über dieselbe Brücke, mit derselben Freigabe je App. Routinen und
  Nachrichten anderer Personen bekommen sie nicht. Die Erlaubnis wird lokal gespeichert und lässt sich im App-Menü
  widerrufen. Schalte das nur für eine vertrauenswürdige persönliche Instanz ein: Jeder Bot auf dieser Instanz kann
  die Rechte deines Kontos nutzen.
- **Desktop-Anbieter** (`SANDBOX_PROVIDER=desktop`) führt Befehle direkt auf dem Host von API und Worker aus, mit nur
  einer minimalen Shell-Umgebung (keine Server-Geheimnisse). API und Worker lehnen ihn ab, außer `NODE_ENV` ist
  `development` oder `test`. So führt ein Produktionsserver nie Bot-Befehle auf sich selbst aus. In einem Container
  gesetzt, gibt er keinen Zugriff auf den physischen Computer. Docker-Installationen nutzen die angemeldete native
  Brücke, wenn der Zugriff auf den lokalen Computer gewählt ist. Sie weichen nie stillschweigend auf die Ausführung
  auf dem Backend-Host aus.
- **Fake** ist nur ein Emulator zum Prüfen.
- **None** startet das Produkt ohne Computer-Host (Rückfall, wenn Docker oder der Supervisor nicht eingerichtet ist
  oder wenn ein entfernter Anbieter ohne seinen API-Schlüssel gewählt ist).

## `docker` (Supervisor im Stack)

Compose startet einen **Sandbox-Supervisor** (aus dem App-Image) im internen Netz (Port `7091` bei veröffentlichten
Images). Er legt daneben **Computer**-Container aus `PAIBOT_COMPUTER_IMAGE` + `PAIBOT_COMPUTER_IMAGE_TAG` an.

Voraussetzungen:

- Ein nicht leeres `SANDBOX_SUPERVISOR_TOKEN` (getrennt von den Geheimnissen für Anmeldung, Bildschirm und
  Verschlüsselung)
- Ein erreichbares Computer-Image (standardmäßig GHCR oder dein Spiegel; auf arm64 Multi-Arch-Tags für App und
  Computer festlegen)
- Docker Engine für den Supervisor verfügbar (Socket-Mount auf dem Compose-Weg)

Prüfen:

```bash
curl -fsS http://127.0.0.1:3100/internal/health
# expect sandbox: docker
```

Ein fehlendes Supervisor-Token ist ein **Einrichtungsfehler**: Werte `sandbox: "none"` auf diesem Weg nicht als
Erfolg.

Registrierung und lokale Docker-Computer funktionieren **ohne** ein Konto bei E2B (oder einem anderen entfernten
Anbieter).

Ressourcengrenzen, Netzwerk-Isolation und geteilte Ordner für diese Computer stehen unter
[Docker-Computer](./self-host-docker-computers.md).

### Bot-Browser

Das veröffentlichte Computer-Image nutzt Chromium. Für Google Chrome oder Brave baust du das Image mit
`BROWSER=chrome` oder `BROWSER=brave` und lässt Compose darauf zeigen:

```bash
docker build --build-arg BROWSER=chrome -t paibot-computer-chrome infra/sandboxes/computer
```

```env
PAIBOT_COMPUTER_IMAGE=paibot-computer-chrome
PAIBOT_COMPUTER_IMAGE_TAG=latest
```

Das Image enthält einen Browser, und `paibot-browser` startet den, der installiert ist. Ein lokal gebautes Image
liegt in keiner Registry. Starte den Stack deshalb mit `bash install-images.sh --pull-never`, nachdem du die anderen
Images einmal geladen hast. Rewards, Wallet, Leo, VPN und News von Brave sind per verwalteter Richtlinie
abgeschaltet.

`BROWSER=chrome` installiert Google Chrome Stable aus Googles apt-Repository und prüft Googles Signaturschlüssel
anhand des Fingerabdrucks. Google veröffentlicht Chrome nur für amd64, auf anderen Plattformen schlägt der Build also
fehl. Baue sie mit dem Standard. Chrome gibt sich als Google Chrome aus und bringt das Widevine-Modul mit, das manche
Websites erwarten. Debians Chromium meldet dagegen eine einfache Chromium-Marke und hat kein Widevine. Manche
Risikoprüfungen bei Zahlung und Anmeldung können dieses Profil gegen das Gerät werten.

Die Identität des Browsers ist nur ein Faktor bei Bot-Prüfungen. Der Ruf der IP-Adresse des Hosts zählt meist mehr.

## `kubernetes`

Für eine gestufte Installation auf einem einzelnen Knoten mit Speicher, beschränkten Rechten und Netzwerkrichtlinien
siehe [Installation mit Kubernetes / k3s](./self-host-kubernetes.md). <!-- weggelassen: Verweis auf die koreanische Fassung, keine deutsche Entsprechung -->

Jeder Computer ist ein Pod in einem Namespace deiner Wahl, angelegt aus dem veröffentlichten Computer-Image. API und
Worker sprechen mit ihrem eigenen Service-Account (oder der kubeconfig in `KUBECONFIG`) mit der Kubernetes-API und
laufen deshalb normalerweise im selben Cluster. Ein Supervisor oder Docker-Socket ist nicht beteiligt.

| Variable                                             | Standard                                  | Hinweise                                                                       |
| ---------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| `KUBERNETES_SANDBOX_NAMESPACE`                       | `paibot-sandboxes`                        | Namespace für Computer-Pods; er muss existieren                                |
| `KUBERNETES_SANDBOX_COMPUTER_IMAGE`                  | `ghcr.io/oliverhees/paibot/computer:edge` | In Produktion einen Digest festlegen                                           |
| `KUBERNETES_SANDBOX_RUNTIME_CLASS_NAME`              | nicht gesetzt                             | Zum Beispiel `kata` oder `gvisor` für eine Grenze per VM oder Userspace-Kernel |
| `KUBERNETES_SANDBOX_CPU_LIMIT` / `_MEMORY_LIMIT`     | nicht gesetzt                             | Container-Grenzen, etwa `2` und `4Gi`                                          |
| `KUBERNETES_SANDBOX_POD_LABELS` / `_POD_ANNOTATIONS` | nicht gesetzt                             | JSON-Objekte aus Strings, in jeden Pod übernommen                              |
| `KUBERNETES_SANDBOX_READY_TIMEOUT_MS`                | `120000`                                  | Wie lange ein neuer Pod Zeit hat, bereit zu werden                             |

Jeder Pod läuft mit dem eigenen Benutzer des Images (uid 1000), ohne Service-Account-Token und ohne Service-Links,
mit allen Linux-Capabilities entfernt, ohne Rechteausweitung und mit dem Standard-seccomp-Profil der Laufzeit, wie
ein Docker-Computer. Das gilt für neu angelegte Pods. Ein Pod, der schon lief, behält seine alte Spezifikation, bis er
gestoppt und neu angelegt wird. Er trägt die Labels `app.kubernetes.io/name=paibot-computer` und
`paibot-bot-id=<bot id>`. Befehle, Dateiübertragungen sowie Sichern und Wiederherstellen des Workspace laufen über
`pods/exec`. Sichern und Wiederherstellen streamen das Home-Verzeichnis als ein tar-Archiv. Bildschirme nutzen das
Desktop-Gateway des Images auf der Pod-IP. API, Worker und der Bildschirm-Proxy des Webs müssen Pods in diesem
Namespace deshalb auf Port `6080` und den Display-Ports ab `6100` erreichen. Pods sind kurzlebig: Wie bei den
entfernten Anbietern ist der gespeicherte Workspace die Grenze der Dauerhaftigkeit. Kubernetes-Computer werden
während der Laufzeit nicht abgerechnet, deshalb gilt `COMPUTER_MAX_ACTIVE_MS` für sie nicht.
`COMPUTER_MAX_ACTIVE_UNBILLED_MS` begrenzt sie, wenn es gesetzt ist.

### Eingehängtes Home-Verzeichnis (optional)

Ein Bot kann seine Antwort fertig haben, während sein Computer noch einen großen Workspace sichert. Ohne eingehängtes
Home-Verzeichnis kopiert das Sichern Dateien zurück auf den Server und kann Browser anhalten. Mehr CPU kann diese
Kopie beschleunigen, entfernt aber weder die Kopie noch die exklusive Zeit des Sicherns.

Schreibt der Computer direkt in das Workspace-Verzeichnis des Servers, sind diese Dateien schon gesichert. Das ist ein
**eingehängtes Home-Verzeichnis** (mounted home): Nur `DATA_DIR/homes/<home key>` wird unter `/home/paibot`
eingehängt. Checkpoints eines Laufs halten eine Revision fest, ohne Dateien zu exportieren oder den Computer auf
`suspending` zu setzen. Sie unterbrechen also seinen Bildschirm nicht. Ein absichtlicher Stopp oder das Abschalten
bei Leerlauf schließt den Bildschirm weiterhin.

Diese Option gilt für den lokalen Speicher der Home-Verzeichnisse. Ist `OBJECT_STORAGE_BUCKET` eingerichtet,
übergeht PaiBot den Claim für Home-Verzeichnisse und kopiert Workspaces weiter. Ein eingehängtes Home-Verzeichnis
behält die neuesten Dateien. Es ist weder ein unveränderlicher Snapshot noch ein Backup. Halte verschlüsselte Backups
des Daten-Volumes außerhalb des Hosts vor.

#### Mit einem gemeinsamen Claim beginnen

Am einfachsten liegen API, Worker und Computer-Pods im selben Namespace. API und Worker hängen den Daten-Claim unter
`DATA_DIR` ein. Computer hängen nur ihr eigenes Unterverzeichnis aus demselben Claim ein. Ein neuer, leerer Claim mit
demselben Namen ist **nicht** derselbe Speicher.

Wenn der Namespace der Anwendung zum Beispiel `paibot` heißt, ihr Daten-Claim `data` und die API-Pods das Label
`app=paibot-api` tragen, richte API und Worker so ein:

```env
SANDBOX_PROVIDER=kubernetes
KUBERNETES_SANDBOX_NAMESPACE=paibot
KUBERNETES_SANDBOX_HOME_CLAIM=data
KUBERNETES_SANDBOX_HOME_COLOCATE_NAMESPACE=paibot
KUBERNETES_SANDBOX_HOME_COLOCATE_LABELS={"app":"paibot-api"}
```

Nutze Namespace, Claim und API-Label deiner Installation. Verschiebe auch die Role und das RoleBinding für Computer
weiter unten in diesen Namespace. Beschränke die Rechte auf den Computer-Verwalter. Teilen sich Anwendungs- und
Computer-Pods einen Namespace, unterscheide sie in Netzwerk- und Admission-Richtlinien anhand der Pod-Labels. Die
Computer-Pods tragen `app.kubernetes.io/name=paibot-computer`.

Die beiden `HOME_COLOCATE`-Einstellungen sind Pflicht. Sie halten Computer auf einem Knoten mit den gewählten
Anwendungs-Pods. Ein ReadWriteOnce-Volume können mehrere Pods auf demselben Knoten nutzen. Es bedeutet nicht „nur ein
Pod“. Ein ReadWriteOncePod-Claim eignet sich für diese gemeinsame Anordnung nicht. Siehe
[Kubernetes volume access modes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes). Das
Verzeichnis muss für uid/gid 1000 des Computer-Images beschreibbar sein. PaiBot setzt `fsGroup: 1000` und hängt genau
den Unterpfad `homes/<home key>` ein, nicht das ganze Datenverzeichnis.

#### Einen getrennten Computer-Namespace auf k3s behalten

Ein Pod kann keinen Claim aus einem anderen Namespace einhängen. Sollen Computer in `paibot-sandboxes` bleiben,
braucht dieser Namespace einen Claim, der **dasselbe zugrunde liegende Verzeichnis** bereitstellt, keine getrennt
bereitgestellte Festplatte. Das erfordert Verwaltung, die vom Speicher abhängt.

Bei einer k3s-Installation auf einem einzelnen Knoten mit einem lokalen Verzeichnis kann eine Administratorin oder ein
Administrator ein statisches lokales PV anlegen und an einen Claim im Computer-Namespace binden. Sein `local.path`
muss das vorhandene Datenverzeichnis der Anwendung sein, und seine Node-Affinity muss den Knoten nennen, dem dieses
Verzeichnis gehört. Lass das vorhandene Volume und die Daten von API und Worker unverändert. Setze `Retain` auf beide
PV-Verweise, bevor du den zweiten anlegst. So kann das Entfernen eines Claims das gemeinsame Verzeichnis nicht
löschen. Richte `HOME_CLAIM` mit dem Claim im Computer-Namespace ein. `HOME_COLOCATE_NAMESPACE` und
`HOME_COLOCATE_LABELS` nennen weiterhin die Anwendungs-Pods.

Das sind zwei Verweise auf ein Verzeichnis, keine zwei Kopien, keine zusätzliche Kapazität und keine Ausfallsicherung.
Kubernetes stimmt ihr Löschen nicht als Paar ab. Halte diese Beziehung in deinen Betriebsnotizen fest und räume das
Verzeichnis nie über einen Verweis auf, solange der andere es noch nutzt. Wende diese Technik nicht auf ein CSI-Volume
an, indem du sein Volume-Handle doppelst. Nutze stattdessen die unterstützte Art des Teilens deines Speicheranbieters.
Siehe [local volume requirements](https://kubernetes.io/docs/concepts/storage/volumes/#local).

Wahre die Grenze der Sandbox, wenn du das neue Volume zulässt. Admission soll nur den genannten Home-PVC zulassen,
eingehängt unter `/home/paibot`, mit einem `subPath`, der genau `homes/` plus dem geprüften Label `paibot-bot-id` des
Pods entspricht. Lehne übergeordnete Pfade ab, ebenso ein Einhängen des ganzen Claims, andere Home-Schlüssel,
Host-Pfade, eingeschleuste Zugangsdaten und privilegierte Container. Lass das Service-Account-Token abgeschaltet.
Diese Einschränkungen begrenzen die Pods, die der vertrauenswürdige Computer-Verwalter anlegt. Sie machen den
Verwalter nicht zu einem nicht vertrauenswürdigen Mandanten. Prüfe Admission mit Dry-Runs auf dem Server, bevor du
laufende Pods ersetzt.

#### Vorhandene Computer verschieben, ohne ihre Dateien zu verlieren

1. Warte, bis Bot-Jobs und manuelle Computer-Sitzungen fertig sind. Stoppe jeden Computer über PaiBot und prüfe, dass
   sein Sichern gelingt. Lösche nicht zuerst einen Pod ohne eingehängtes Home-Verzeichnis: Seine neuesten Dateien
   gibt es vielleicht nur in diesem Pod.
2. Sichere das Daten-Volume einschließlich `homes` und `home-revisions` und notiere Prüfsummen typischer großer
   Dateien. Stelle sicher, dass der vorgesehene Claim dieses gesicherte Verzeichnis bereitstellt.
3. Übernimm die Einstellungen für das eingehängte Home-Verzeichnis auf API und Worker, zusammen mit den Richtlinien
   für Speicher, Platzierung, Zugriff und Admission für deine Anordnung der Namespaces. Vorhandene Pods ohne
   eingehängtes Home-Verzeichnis behalten das alte Kopierverhalten, bis sie gestoppt und neu angelegt werden.
4. Starte einen Computer. Prüfe Volumes und Mounts seines Pods: Der richtige Claim muss unter `/home/paibot` mit dem
   Unterpfad `homes/<home key>` dieses Computers erscheinen. Ein erfolgreicher Start allein beweist nicht, dass das
   Home-Verzeichnis eingehängt ist.
5. Vergleiche die Prüfsummen der gesicherten Dateien. Schreibe eine kleine Testdatei im Computer, stoppe und starte ihn
   über PaiBot und prüfe die Datei erneut. Bestätige, dass das Ende einer Bot-Aufgabe den Bildschirm während des
   Workspace-Checkpoints nicht mehr trennt, bevor du die übrigen Computer verschiebst.

Für ein Zurückrollen stoppst du die Computer sauber, bevor du Mounts entfernst oder die Zuordnung des Speichers
änderst. Behalte das gemeinsame Verzeichnis und das Backup. Die Umgebungsvariable allein zu entfernen, hängt einen
vorhandenen Pod nicht aus. PaiBot erkennt sein eingehängtes Home-Verzeichnis weiterhin, damit es keine laufenden
Dateien überschreibt. Ein neuer Pod ohne eingehängtes Home-Verzeichnis stellt aus dem gesicherten Server-Verzeichnis
wieder her.

#### Wenn sich ein Computer weiter langsam anfühlt

Beginne mit dem Vorgang, der wartet, statt jede Grenze zu erhöhen. Ein vernünftiger Startpunkt für einen
Browser-Computer sind 2 CPU und 4Gi Speicher, angepasst an seine Last. Plane für alle gleichzeitigen Computer
**plus** API, Worker, Datenbank und die übrigen Lasten des Knotens. Halte freien Festplattenplatz für Browserprofile,
Uploads und Backups vor.

| Was du siehst                                            | Was du als Nächstes prüfst                                                                                                                                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Computer is busy`, wenn eine Aufgabe endet              | Prüfe den echten Mount des Pods; ein alter Pod ohne eingehängtes Home-Verzeichnis exportiert sein Home weiterhin. Prüfe auch auf einen laufenden Start, eine Wiederherstellung oder einen anderen Computer-Vorgang. |
| Container-Neustarts oder `OOMKilled`                     | Prüfe Pod-Ereignisse und Speicherverbrauch. Erhöhe den Speicher des betroffenen Containers erst, wenn Speicherdruck bestätigt ist.                                                                                  |
| CPU bleibt an ihrer Grenze                               | Vergleiche Verbrauch und CPU-Drosselung mit der eingestellten Grenze; eine höhere Grenze kann helfen.                                                                                                               |
| Ein neuer Pod bleibt `Pending`                           | Beschreibe den Pod: Prüfe Quota, verfügbare Ressourcen, Bindung des Claims und Affinity. Eine lokale Festplatte kann dem Pod nicht auf einen anderen Knoten folgen.                                                 |
| Bildschirm verbindet neu, aber der Computer läuft weiter | Prüfe den Weg über Bildschirm-Proxy und WebSocket sowie die Berechtigung getrennt von der Dauerhaftigkeit der Festplatte.                                                                                           |

Nutze `kubectl top pods -n <namespace>` für aktuelle CPU- und Speicherwerte und
`kubectl describe pod -n <namespace> <computer-pod>` für Hinweise zu Planung und Neustarts. Wiederhole eine kleine
Aufgabe und eine Aufgabe mit großen Dateien getrennt und miss Start, Dateivorgänge und Checkpoint-Zeit. Eine schnelle
erste Antwort heißt nicht, dass der Dateivorgang oder das Sichern fertig ist.

Der Service-Account von API und Worker braucht im Computer-Namespace Folgendes:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: paibot-computers
  namespace: paibot-sandboxes
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["create", "get", "delete"]
  - apiGroups: [""]
    resources: ["pods/exec"]
    verbs: ["create", "get"]
```

Binde sie mit einem `RoleBinding` an den Service-Account, unter dem API und Worker laufen. Empfohlen ist eine
NetworkPolicy, die nur API-, Worker- und Web-Pods zu den Computer-Pods durchlässt und deren ausgehenden Verkehr zu
privaten Bereichen sperrt.

## `incus`

Jeder Computer ist ein [Incus](https://linuxcontainers.org/incus/)-Anwendungscontainer, gestartet aus dem
veröffentlichten Computer-Image über die OCI-Unterstützung von Incus (Incus 6.11 oder neuer; die uid des
Startbefehls braucht die Schlüssel `oci.uid` und `oci.gid`). API und Worker rufen die REST-API von Incus mit einem
Client-Zertifikat auf. Ein Supervisor oder Docker-Socket ist nicht beteiligt.

| Variable                                                       | Standard                                  | Hinweise                                                                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `INCUS_SANDBOX_URL`                                            | keiner                                    | Die Incus-API, etwa `https://incus.example.test:8443`                                                                                      |
| `INCUS_SANDBOX_CLIENT_CERT` / `_CLIENT_KEY`                    | keiner                                    | PEM-Client-Zertifikat und -Schlüssel; `\n`-Escapes sind erlaubt. Nur API und Worker                                                        |
| `INCUS_SANDBOX_SERVER_CERT`                                    | nicht gesetzt                             | Das eigene Zertifikat des Servers (`incus info` zeigt es), genau so vertraut. Nicht gesetzt nutzt die System-CAs und den Hostnamen der URL |
| `INCUS_SANDBOX_PROJECT`                                        | `default`                                 | Nutze ein eigenes Projekt, siehe unten                                                                                                     |
| `INCUS_SANDBOX_COMPUTER_IMAGE`                                 | `ghcr.io/oliverhees/paibot/computer:edge` | In Produktion einen Release-Tag oder Digest festlegen                                                                                      |
| `INCUS_SANDBOX_CPU_LIMIT` / `_MEMORY_LIMIT` / `_PROCESS_LIMIT` | `2` / `2GiB` / `2048`                     | `limits.cpu`, `limits.memory` und `limits.processes` von Incus für jeden Computer                                                          |

Computer ohne URL, Zertifikat oder Schlüssel fallen auf `none` zurück.

Jede Instanz ist unprivilegiert, ohne Verschachtelung, mit einer isolierten ID-Zuordnung (einem eigenen Bereich von
Host-uids) und den Grenzen oben. Alles ist auf der Instanz gesetzt, damit ein Profil es nicht lockern kann. Der
eigene Startbefehl des Images und jeder Befehl laufen als uid 1000, gesetzt auf der Instanz und bei jedem exec statt
vom Benutzer des Images übernommen, ohne Rechteausweitung. Das ist dieselbe Grenze wie bei einem Docker-Computer.
Ein eigenes Image muss diesen Befehl also behalten.

Jeder Start legt eine neue Instanz namens `paibot-<uuid>` mit dem Label `user.paibot-bot-id=<bot id>` an. Eine
Instanz mit der ID eines anderen Bots wird nie wiederverwendet oder gelöscht. Instanzen sind kurzlebig: Incus löscht
eine, wenn sie stoppt. Der gespeicherte Workspace ist die Grenze der Dauerhaftigkeit. Er wird beim Start eines
Computers hineinkopiert und beim Stopp zurückgesichert, wie bei Kubernetes. In der Umgebung der Instanz sind nur
Cache-Pfade und die Bildschirmgröße gesetzt. Incus-Computer werden während der Laufzeit nicht abgerechnet, deshalb
begrenzt sie `COMPUTER_MAX_ACTIVE_UNBILLED_MS`, wenn es gesetzt ist. Der erste Computer lädt das Image in das
Projekt, was einige Minuten dauern kann.

Root-Festplatte und Netz der Instanz kommen aus dem Standardprofil des Projekts. Bildschirme nutzen das
Desktop-Gateway des Images auf der Adresse der Instanz. API, Worker und der Bildschirm-Proxy des Webs müssen dieses
Netz deshalb auf Port `6100` erreichen, zum Beispiel indem sie auf dem Incus-Host laufen oder in einer Instanz in
einem Netz, das der Host zu den Computern routet.

### Beschränktes Projekt und Zertifikat

Gib PaiBot ein Projekt und ein Client-Zertifikat, die nichts anderes erreichen. Ein beschränktes Zertifikat kann die
Beschränkungen oder Grenzen seines Projekts nicht ändern. Auf dem Incus-Host:

```bash
incus network create paibot0
incus network acl create paibot-computers
# Nur öffentliches Internet: keine Host-, LAN-, Link-Local-, Multicast- oder Cloud-Metadaten-Adressen.
incus network acl rule add paibot-computers egress action=reject \
  destination=0.0.0.0/8,10.0.0.0/8,100.64.0.0/10,127.0.0.0/8,169.254.0.0/16,172.16.0.0/12,192.0.0.0/24,192.168.0.0/16,198.18.0.0/15,224.0.0.0/3
incus network acl rule add paibot-computers egress action=reject protocol=tcp \
  destination=::1/128,fc00::/7,fe80::/10,ff00::/8
incus network acl rule add paibot-computers egress action=reject protocol=udp \
  destination=::1/128,fc00::/7,fe80::/10,ff00::/8
incus network acl rule add paibot-computers egress action=reject protocol=icmp6 icmp_type=128 \
  destination=::1/128,fc00::/7,fe80::/10
# Bildschirme, von der Adresse, von der API, Worker und Web sich verbinden.
incus network acl rule add paibot-computers ingress action=allow protocol=tcp \
  source=<paibot-server-address> destination_port=6100

incus project create paibot -c features.images=true -c features.profiles=true \
  -c restricted=true -c restricted.networks.access=paibot0 \
  -c restricted.images.servers=ghcr.io
incus profile device add default root disk path=/ pool=default --project paibot
incus profile device add default eth0 nic network=paibot0 --project paibot \
  security.acls=paibot-computers security.acls.default.egress.action=allow \
  security.ipv4_filtering=true security.ipv6_filtering=true

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:secp384r1 -nodes -days 3650 \
  -subj /CN=paibot -keyout paibot.key -out paibot.crt
incus config trust add-certificate paibot.crt --restricted --projects paibot
```

Die ACL sitzt am Netzwerkgerät jedes Computers. Sie hält Computer deshalb auch davon ab, einander und andere Instanzen
an der Bridge zu erreichen. Sie braucht den Firewall-Treiber `nftables`. Verbindungen zu einem Computer werden
abgelehnt, außer zum Bildschirm-Port. IPv6-Nachbarerkennung funktioniert weiter, weil unter den ICMPv6-Nachrichten an
private Adressen nur Echo-Anfragen abgelehnt werden. DHCP und DNS von der Bridge lässt Incus vor jeder ACL-Regel zu.
Die Optionen zur IP-Filterung verhindern, dass ein Computer Adressen fälscht oder Router-Advertisements an den Host
schickt. Setze `INCUS_SANDBOX_PROJECT=paibot` sowie Zertifikat und Schlüssel aus `paibot.crt` und `paibot.key`.

## `exe`

Jeder Computer ist eine [exe.dev](https://exe.dev)-VM, gestartet aus dem veröffentlichten Computer-Image. API und
Worker nutzen die [HTTPS-API](https://exe.dev/docs/https-api) von exe.dev über deren SDK, um VMs anzulegen und zu
löschen und Befehle darin auszuführen. Bildschirme laufen über den HTTPS-Proxy von exe.dev, der nur Anfragen mit
einem Token für diese VM durchlässt. Ein Supervisor, Docker-Socket oder offener Port auf dem PaiBot-Host ist nicht
beteiligt. PaiBot selbst kann deshalb überall laufen, wo es `exe.dev` und `*.exe.xyz` über HTTPS erreicht.

| Variable                     | Standard                                  | Hinweise                                                                                                                                          |
| ---------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXE_SANDBOX_KEY`            | keiner                                    | Ein API-Token von exe.dev oder ein unverschlüsselter privater SSH-Schlüssel des Kontos; siehe [den Schlüssel](#der-schlüssel). Nur API und Worker |
| `EXE_SANDBOX_TAG`            | keiner                                    | Optional: ein Tag für jede Computer-VM                                                                                                            |
| `EXE_SANDBOX_COMPUTER_IMAGE` | `ghcr.io/oliverhees/paibot/computer:edge` | Einen Release-Tag oder Digest festlegen, der den Desktop als uid 1000 startet                                                                     |
| `EXE_SANDBOX_CPUS`           | Standard von exe.dev                      | CPUs jeder VM                                                                                                                                     |
| `EXE_SANDBOX_MEMORY`         | Standard von exe.dev                      | Speicher jeder VM, etwa `8GB`                                                                                                                     |

Computer ohne den Schlüssel fallen auf `none` zurück.

Jeder Start legt eine eigenständige VM (`new --sandbox`) namens `paibot-<16 hex digits>` mit dem Kommentar
`paibot computer for bot <bot id>` an. PaiBot verwendet oder löscht nie eine VM mit einem anderen Namen, dem Kommentar
eines anderen Bots oder, wenn `EXE_SANDBOX_TAG` gesetzt ist, ohne diesen Tag. Das Computer-Image muss seinen Desktop
als uid 1000 starten, auch wenn die VM ihren Entrypoint als root startet. PaiBot führt Bot-Befehle als uid 1000 ohne
Rechteausweitung aus. VMs werden gelöscht, wenn ihr Computer stoppt: Der gespeicherte Workspace ist die Grenze der
Dauerhaftigkeit. Er wird beim Start eines Computers hineinkopiert und beim Stopp zurückgesichert, wie bei Incus.
Eigenständige VMs kosten, solange sie laufen, deshalb gilt `COMPUTER_MAX_ACTIVE_MS` für sie wie für die anderen
gehosteten Anbieter. Der erste Start lädt das Image, was ein bis zwei Minuten dauert.

Jede VM ist von den anderen VMs des Kontos getrennt und erreicht das Internet. Integrationen, die am Tag der Computer
oder an allen VMs hängen, erreichen sie ebenfalls. Neue exe.dev-Konten hängen die Integration `llm` an alle VMs. Ein
Bot könnte so das Modell-Kontingent des Kontos von seinem Computer aus verbrauchen. Hänge Integrationen an andere
Tags, um sie fernzuhalten.

### Der Schlüssel

Gib PaiBot einen Schlüssel, der auf die Befehle beschränkt ist, die es ausführt, und auf VMs mit einem Tag. exe.dev
setzt den Tag eines tag-beschränkten Schlüssels auf jede VM, die er anlegt. So erreicht ein solcher Schlüssel nur die
Computer von PaiBot und keine anderen VMs oder Einstellungen des Kontos, und `EXE_SANDBOX_TAG` kann leer bleiben.
Eigenständige VMs brauchen einen Tarif bei exe.dev, der sie enthält.

Ein API-Token ist eine Zeile und passt deshalb gut in eine `.env`-Datei. Auf einem Computer, der bei exe.dev
angemeldet ist:

```bash
ssh exe.dev 'ssh-key generate-api-key --label=paibot --tag=paibot --exp=1y --cmds="new,ls,ssh,rm,ssh-key generate-api-key"'
```

Setze `EXE_SANDBOX_KEY` auf das `exe1.`-Token, das ausgegeben wird. Mit einem Token fragt PaiBot exe.dev nach dem
Bildschirm-Token jeder VM (`ssh-key generate-api-key --vm`), das einen Tag gilt.

Ein SSH-Schlüssel braucht keinen zusätzlichen Befehl: PaiBot signiert damit kurzlebige API-Tokens und die
Bildschirm-Tokens der VMs.

```bash
ssh-keygen -t ed25519 -N "" -C paibot -f paibot-exe
ssh exe.dev ssh-key add --tag=paibot --cmds=new,ls,ssh,rm < paibot-exe.pub
```

Setze `EXE_SANDBOX_KEY` auf den Inhalt von `paibot-exe`, unverändert, mit `\n`-Escapes oder in einer Zeile
(`tr -d '\n' < paibot-exe`).

## `local-vm`

Jeder Computer ist eine leichte Linux-VM auf dem Mac, auf dem PaiBot läuft, gestartet aus dem veröffentlichten
Computer-Image mit Apples Laufzeit [`container`](https://github.com/apple/container) (Virtualization.framework). Sie
braucht einen Apple-Chip und macOS 26 oder neuer mit gestartetem Systemdienst `container`. Docker, Supervisor oder
Socket sind nicht beteiligt.

| Variable                  | Standard                                  | Hinweise                                             |
| ------------------------- | ----------------------------------------- | ---------------------------------------------------- |
| `LOCAL_VM_CLI`            | `container`                               | Pfad zur CLI `container`                             |
| `LOCAL_VM_COMPUTER_IMAGE` | `ghcr.io/oliverhees/paibot/computer:edge` | Muss `nft` enthalten; ältere Images werden abgelehnt |
| `LOCAL_VM_CPUS`           | `2`                                       | CPUs jeder VM                                        |
| `LOCAL_VM_MEMORY`         | `2g`                                      | Speicher jeder VM                                    |

Jeder Start legt eine VM und ein eigenes Netz an, beide namens `paibot-<uuid>` und mit dem Label
`paibot.bot-id=<bot id>`. Eines mit der ID eines anderen Bots wird nie wiederverwendet oder entfernt. Der Startbefehl
des Images und jeder Befehl laufen als uid 1000 ohne Capabilities und ohne Rechteausweitung. Wie bei Incus werden VMs
entfernt, wenn sie stoppen: Der gespeicherte Workspace wird beim Start eines Computers hineinkopiert und beim Stopp
zurückgesichert. API, Worker und Web erreichen den Bildschirm über die Adresse der VM.

Bevor ein Computer genutzt wird, lädt PaiBot als root eine nftables-Firewall in die VM und prüft, dass sie aktiv ist.
Schlägt das fehl, wird die VM entfernt und der Start schlägt fehl. Die Firewall erlaubt das öffentliche Internet und
DNS zum Gateway der VM. Alles andere wird abgelehnt: der Mac, das LAN, Link-Local und Cloud-Metadaten, CGNAT,
Multicast und andere private Adressen (dieselbe Liste wie in der Incus-ACL oben). Eingehende Verbindungen werden
verworfen, außer vom Mac zu den Bildschirm-Ports. Die uid 1000 des Bots kann sie nicht ändern.

## `wuying`

Bot-Computer laufen auf einem vorhandenen Wuying-Cloud-Computer (无影). Ein Admin kann das statt mit diesen Variablen
auch unter **Einstellungen → Computer** einrichten. Die vollständige Einrichtung steht unter
[Wuying-Cloud-Computer](./wuying-computers.md). Das Home-Verzeichnis jedes Computers ist ein Ordner im Profil des
Desktop-Benutzers (`%USERPROFILE%\paibot\<home>`). Die eigene Festplatte des Desktops behält es zwischen Stopps, es
wird also nichts hinein- oder herauskopiert. Befehle laufen in PowerShell. Dateien, Screenshots und Eingaben laufen
über das MCP-Gateway des Desktops. Stoppt der letzte Computer darauf, schaltet sich der Desktop aus. Das Löschen eines
Computers entfernt nur seinen Home-Ordner, nie den Desktop.

| Variable                                            | Hinweise                                                                                                                                |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `WUYING_ACCESS_KEY_ID` / `WUYING_ACCESS_KEY_SECRET` | RAM-Benutzer mit `ecd:DescribeDesktops`, `ecd:StartDesktops`, `ecd:StopDesktops` und `appstream-center:GetAuthCode`. Nur API und Worker |
| `WUYING_REGION_ID`                                  | Standard ist `cn-hangzhou`                                                                                                              |
| `WUYING_DESKTOP_ID`                                 | Der Cloud-Computer, zugewiesen an den Endbenutzer unten                                                                                 |
| `WUYING_END_USER_ID`                                | Bildschirm-Anmeldungen werden für diesen Benutzer ausgestellt                                                                           |
| `WUYING_MCP_URL` / `WUYING_MCP_TOKEN`               | Das MCP-Gateway des Desktops und sein Bearer-Token                                                                                      |

Den Bildschirm in Web und Electron zeichnet das Wuying Web SDK in `/computer-screen/screen.html`, das die Web-App
ausliefert. Die Handy-App lehnt die eigene Bildschirm-URL ab und bettet dieses SDK nicht ein. Das SDK ist nicht
eingecheckt. Lade das festgelegte Release, bevor du die Web-App baust:

```bash
node scripts/wuying-web-sdk.mjs
```

Das SDK läuft in einem Sandbox-Frame mit opaquem Origin, mit einem Speicher-Shim im Arbeitsspeicher und einem
wirkungslosen Cookie-Zugriff, sowohl im Launcher als auch in der verschachtelten Laufzeit. Eine CSP für
`/computer-screen/` erlaubt die Hosts des Anbieters, Blob-Worker und das Kompilieren von WebAssembly. Der einmalige
Anmeldecode steht nur im Fragment der URL, außerhalb von HTTP-Anfragen und Referer.

Alle Bots, Nutzer und Spaces, die mit diesem Anbieter eingerichtet sind, auch private Computer, teilen sich denselben
Windows-Desktop und dieselben Kontorechte, auch für Dateien außerhalb ihrer Workspace-Ordner. Nutze ihn nur in einer
vertrauenswürdigen Installation. Das Gateway begrenzt jeden Aufruf auf eine Minute, 16 KiB Befehlsausgabe und 1.000
Ordnereinträge. Ein Befehl, der länger als eine Minute laufen darf, läuft abgekoppelt. Seine Ausgabe steht in Dateien
unter `%USERPROFILE%\paibot\.runs`, wird jede Sekunde gelesen und entfernt, wenn er endet oder abgebrochen wird.

## `none`

Führt API und Web aus, ohne Bot-Computer bereitzustellen.

## Entfernte Anbieter

Setze `SANDBOX_PROVIDER` auf genau einen dieser Werte:

| Wert           | Zugangsdaten                                     | Hinweise                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2b`          | `E2B_API_KEY`                                    | Gehostete Sandboxes                                                                                                                                                                                              |
| `novita`       | `NOVITA_API_KEY`                                 | Zuerst das Desktop-Template bauen; optional `SANDBOX_TEMPLATE`                                                                                                                                                   |
| `daytona`      | `DAYTONA_API_KEY`                                | Optional `DAYTONA_API_URL`, `DAYTONA_TARGET`, `DAYTONA_SNAPSHOT`                                                                                                                                                 |
| `boat`         | `BOAT_API_KEY`                                   | Optional `BOAT_API_URL` (siehe `.env.example`)                                                                                                                                                                   |
| `boxd`         | `BOXD_API_KEY`                                   | Optional `BOXD_ORG`, um Computer in einer boxd-Organisation anzulegen                                                                                                                                            |
| `instabox`     | `INSTABOX_API_KEY`                               | Computer starten in der Organisation des Schlüssels; siehe [instabox-Computer](#instabox-computer)                                                                                                               |
| `createos`     | `CREATEOS_SANDBOX_API_KEY`                       | Optional `CREATEOS_SANDBOX_BASE_URL`, `CREATEOS_SANDBOX_SHAPE`, `CREATEOS_SANDBOX_ROOTFS`                                                                                                                        |
| `digitalocean` | `DIGITALOCEAN_TOKEN`                             | Sandboxes der DigitalOcean Harness Runtime; siehe [DigitalOcean-Computer](#digitalocean-computer)                                                                                                                |
| `railway`      | `RAILWAY_API_TOKEN` und `RAILWAY_ENVIRONMENT_ID` | Optional `RAILWAY_SANDBOX_REGION`; `RAILWAY_MAX_WORKSPACE_FILE_BYTES` (Standard 64 MiB) begrenzt jede Workspace-Datei, die PaiBot liest oder sichert. Railway liefert die Environment-ID, wenn PaiBot dort läuft |
| `wuying`       | `WUYING_*` (oben)                                | Ein vorhandener Wuying-Cloud-Computer (Windows)                                                                                                                                                                  |

Entfernte Wege brauchen weiterhin eine funktionierende API und einen Worker. Sie ersetzen weder Postgres noch die
Web-Oberfläche. Sie brauchen ausgehende Verbindungen zum Anbieter. Für Hosts ohne Netzverbindung nimm lieber `docker`
mit vorab geladenen Images oder `none`.

Ein Lauf startet seinen Computer erst, wenn er zum ersten Mal ein Computer-Werkzeug nutzt. Mit eingeschaltetem
Leerlauf-Schlaf geht ein Computer nach `SANDBOX_IDLE_MS` Leerlauf in den Ruhezustand. Bei Anbietern, die während der
Laufzeit abrechnen (E2B, Daytona, Boat, boxd, instabox, DigitalOcean, CreateOS, Railway, exe.dev), geht er außerdem
nach `COMPUTER_MAX_ACTIVE_MS` (Standard 2 Stunden) am Stück in den Ruhezustand, auch mit Hintergrundarbeit oder
offenem Bildschirm. Ausnahmen: Ein Lauf arbeitet auf ihm, eine Person steuert seinen Bildschirm, oder eine
Coding-Agent-CLI (Codex, Claude Code, OpenCode) hat ihre Sitzung innerhalb der letzten `SANDBOX_IDLE_MS` geschrieben.
Ein Agent, der an seinem Prompt wartet, schreibt nichts und hält den Computer deshalb nicht. `0` schaltet die Grenze
ab. Diese Ausnahme hebt nur die Grenze der Laufzeit auf. Der Ruhezustand nach `SANDBOX_IDLE_MS` Leerlauf gilt
weiterhin, sobald nichts den Computer hält. Docker-, Kubernetes- und Incus-Computer werden nur begrenzt, wenn
`COMPUTER_MAX_ACTIVE_UNBILLED_MS` gesetzt ist (standardmäßig aus; mindestens 60000), mit denselben Ausnahmen. So kann
ein vergessener Hintergrundbefehl einen Computer nicht tagelang laufen lassen. Wie jede Grenze braucht sie
eingeschalteten Leerlauf-Schlaf: `SANDBOX_IDLE_MS=0` schaltet auch sie ab. Computer auf diesem Mac werden nie
begrenzt. Die nächste Nutzung setzt den Computer fort. Eine Bitte um Übernahme startet den Leerlauf-Timer neu. Bei
Anbietern, die während der Laufzeit nicht abrechnen, hält der Lauf den Computer nach der Bitte außerdem 30 Minuten,
damit die Person auf der offenen Seite auf die Push-Nachricht antworten kann.

### Laufzeit der Computer

Jeder Abschnitt, in dem ein Computer bei seinem Anbieter läuft, ist eine Zeile in `computer_runs`, zugeordnet zu
Eigentümer und Space des Computers. Ein Abschnitt beginnt, wenn der Computer bereit ist (die Startzeit zählt nicht),
und endet, wenn er stoppt. `endReason` sagt, wie: `stopped`, `idle`, `active_limit`, `replaced` (Update,
Wiederherstellung oder Zurücksetzen), `gone` (der Anbieter hatte die Sandbox schon gestoppt oder verloren), `deleted`
oder `reconciled` (das Ende wurde nie gesehen; der Worker fand den Computer nicht mehr laufend). Bei `gone` und
`reconciled` ist `endedAt` der Zeitpunkt, zu dem PaiBot es bemerkt hat. Das tatsächliche Ende kann also früher
liegen. Der Worker öffnet auch den Abschnitt eines laufenden Computers, dessen Start nicht erfasst wurde. Ein offener
Abschnitt, dessen Computer noch als laufend gilt, ist ein Computer, der vielleicht eingeschaltet geblieben ist. Wird ein Nutzer
oder Space gelöscht, bleiben seine Abschnitte mit geleertem `userId` und `spaceId` erhalten. Computer auf diesem Mac
werden nicht erfasst.

Die Tabelle hat Row-Level-Security, frage sie also als Eigentümer der Datenbank ab. Zeitstempel sind in UTC.
Laufstunden je Nutzer in den letzten 7 Tagen, noch offene Abschnitte bis jetzt mitgezählt:

```sql
WITH now_utc AS (SELECT now() AT TIME ZONE 'UTC' AS at)
SELECT r."userId", u.email,
       round(sum(extract(epoch FROM
         coalesce(r."endedAt", n.at) - greatest(r."startedAt", n.at - interval '7 days')
       )) / 3600, 1) AS hours
FROM computer_runs r
CROSS JOIN now_utc n
LEFT JOIN "user" u ON u.id = r."userId"
WHERE coalesce(r."endedAt", n.at) > n.at - interval '7 days'
GROUP BY r."userId", u.email
ORDER BY hours DESC;
```

Abschnitte, die länger als 6 Stunden offen sind:

```sql
SELECT r."computerId", r."userId", r."spaceId", r.kind, r."startedAt",
       round(extract(epoch FROM (now() AT TIME ZONE 'UTC') - r."startedAt") / 3600, 1) AS hours_open
FROM computer_runs r
WHERE r."endedAt" IS NULL
  AND r."startedAt" < (now() AT TIME ZONE 'UTC') - interval '6 hours'
ORDER BY r."startedAt";
```

### Hintergrundarbeit unter Linux prüfen

Die Rückfall-Prüfung auf Hintergrundarbeit und die Befehle zum Abbrechen brauchen Bash, Python 3.7 oder neuer und ein
lesbares und durchsuchbares `/proc`. Beide mitgelieferten Images installieren `python3` ausdrücklich in
`infra/sandboxes/computer/Dockerfile` und `infra/sandboxes/desktop/Dockerfile`. Eigene und entfernte Images müssen
das ebenfalls bereitstellen. Der Scanner selbst installiert nie Python.

Der Scanner liest Marker-Dateideskriptoren unabhängig von der UID des Inhabers, auch duplizierte, geerbte und
gelöschte, aber noch offene Marker. Einzelne Einträge, die verschwinden oder den Zugriff verweigern, werden
übersprungen, weil ihre Links sich nicht beobachten lassen. Schlägt das Durchlaufen der Wurzel fehl, tritt ein
unerwarteter Dateisystemfehler auf oder fehlt Python, ist das Ergebnis der Prüfung unbekannt. Solche Fehler erlauben
weder das Aufräumen von Markern noch Abbruchsignale auf Grundlage einer unvollständigen Scanner-Ausgabe. Das Abbrechen
prüft die Marker-Deskriptoren jeder gewählten PID erneut, bevor es ihr ein Signal schickt.

### E2B-Computer-Template

E2B-Computer starten aus dem Template `paibot-computer`: dem Standard-Desktop von E2B mit 2 vCPU und 4 GB statt
8 vCPU und 8 GB. Baue es einmal im E2B-Team, dem `E2B_API_KEY` gehört, und erneut, sobald sich seine Definition in
`packages/adapters/src/providers/computer/e2b/e2b-template.ts` ändert:

```bash
E2B_API_KEY=<deployment key> pnpm sandbox:e2b-template
```

Bis es existiert, nutzen neue Computer das Standard-Desktop-Template. Vorhandene Computer behalten die Größe, mit der
sie angelegt wurden, bis sie ersetzt werden.

### Novita-Computer-Template

Setze `SANDBOX_PROVIDER=novita` und `NOVITA_API_KEY` auf API und Worker. Baue das Desktop-Template einmal im Konto,
dem dieser Schlüssel gehört:

```bash
NOVITA_API_KEY=<deployment-key> pnpm sandbox:novita-template
```

Das Template `paibot-computer` nutzt das Desktop-Image von Novita mit 2 vCPU und 4 GB. Der Anbieter verlangt dieses
Template und weicht nicht auf den größeren Standard-Desktop aus. Für ein anderes Desktop-Template setzt du
`SANDBOX_TEMPLATE` beim Bauen und auf beiden Diensten auf denselben Namen. Baue neu, wenn sich die Definition des
Templates ändert. Vorhandene Computer behalten ihr ursprüngliches Template und ihre Ressourcen.

Computer pausieren bei Leerlauf-Timeout und beim Stopp. Dateien, Browserprofile und der Speicher laufender Prozesse
bleiben erhalten. Neu verbinden setzt denselben Computer fort. Zerstören löscht ihn, ohne ihn fortzusetzen. Der Stopp
wiederholt Pause-Anfragen und prüft den entfernten Zustand. Abbruch und Fristen von Befehlen wiederholen das Beenden.
Lässt sich das Beenden nicht bestätigen, versucht der Adapter, den Computer zu pausieren, und meldet, dass der Befehl
vielleicht angehalten bleibt. Ein unbestätigter Befehlsstopp stellt den Computer außerdem in der gemeinsamen
Datenbank unter Quarantäne. So können API-Heartbeats, Worker-Jobs und Neustarts ihn nicht stillschweigend fortsetzen.
Nutze die vorhandene Aktion **Computer wiederherstellen** oder **Zurücksetzen**, um ihn aus der gesicherten Arbeit zu
ersetzen. Der pausierte Gast bleibt bis zu dieser ausdrücklichen Aktion erhalten. Normales Lesen und Heartbeats setzen
einen pausierten Novita-Computer nicht fort. Ein Ausfall kann beide Vorgänge verhindern. Das eingestellte
Leerlauf-Timeout bleibt dann die letzte Grenze für das automatische Pausieren. Diese Wiederherstellung löscht den
gesicherten Computer nicht. Pausierter Speicher unterliegt weiterhin den Bedingungen von Novita für Abrechnung und
Aufbewahrung von Speicher. Dieser Anbieter nutzt die gemeinsame Linux-Desktop-Laufzeit für Bildschirme, Übernahme,
Terminal und die Übertragung des übertragbaren Workspace.

Ein fehlender Schlüssel schaltet Computer ab, ohne den Start zu verhindern. Ein vorhandener, aber ungültiger
Schlüssel, ein fehlendes Template oder ein Kontingentfehler zeigt sich beim Start eines Computers. Ein Anmelde- oder
Netzwerkfehler erlaubt nicht, einen vorhandenen Computer zu ersetzen.

### Boat-Computer-Snapshot

Boat-Computer starten aus einem benannten Snapshot, `paibot-computer-<hash>`, in dem die Desktop-Werkzeuge schon
installiert sind. Der Hash folgt der Einrichtung in `packages/adapters/src/providers/computer/boat/boat-sandbox.ts`.
Eine Änderung daran ergibt also einen neuen Namen, und vorhandene Computer behalten den, mit dem sie gestartet sind.

Es ist keine Einrichtung nötig: Fehlt der Snapshot für die aktuelle Einrichtung, protokollieren API oder Worker
`sandbox.base_image` mit `outcome: "missing"`, bauen ihn einmal im Hintergrund aus einer frischen Sandbox ohne
Kontoumgebung und ohne Bot-Daten und löschen die Build-Sandbox. Bis er fertig ist, installieren neue Computer die
Werkzeuge selbst. Um ihn vor dem ersten Computer zu bauen, im Boat-Konto, dem `BOAT_API_KEY` gehört:

```bash
BOAT_API_KEY=<deployment key> pnpm sandbox:boat-snapshot
```

### boxd-Computer

boxd-Computer sind isolierte MicroVMs: keine boxd-Zugangsdaten darin und keine Route zu den anderen Maschinen des
Kontos. Sie starten aus einem Snapshot, `paibot-computer-<hash>`, mit installierten Desktop-Werkzeugen und Chrome,
gebaut wie bei Boat: einmal im Hintergrund, wenn er fehlt, aus einer frischen Maschine, die danach gelöscht wird. Um
ihn vor dem ersten Computer zu bauen:

```bash
BOXD_API_KEY=<deployment key> pnpm sandbox:boxd-snapshot
```

Der Desktop wird über die eigene öffentliche HTTPS-Adresse der Maschine ausgeliefert. Jeder Bildschirm und jedes
Terminal braucht trotzdem ein eigenes Token, das das Desktop-Gateway prüft. Das Stoppen eines Computers versetzt ihn
mitsamt Speicher in den Ruhezustand. Programme, die er ausgeführt hat, laufen beim Fortsetzen weiter.

### instabox-Computer

instabox-Computer starten aus dem eigenen Desktop-Image von instabox, das Chromium schon enthält. Der erste Start
installiert die übrigen Desktop-Werkzeuge in wenigen Sekunden. Sie werden ohne den Tresor des instabox-Kontos
angelegt. Geheimnisse, die in diesem Konto gespeichert sind, erreichen also nie den Computer eines Bots.

Der Desktop wird über die öffentliche HTTPS-Adresse des Computers ausgeliefert. Jeder Bildschirm und jedes Terminal
braucht trotzdem ein eigenes Token, das das Desktop-Gateway prüft. Das Stoppen eines Computers versetzt ihn mitsamt
Speicher in den Ruhezustand. instabox pausiert einen Computer außerdem nach 30 Minuten Leerlauf, später als der
Standard von `SANDBOX_IDLE_MS`. Normalerweise stoppt PaiBot ihn also zuerst. Die Computer eines Schlüssels teilen sich
die Grenzen seines Kontos für gleichzeitige Anfragen (API-Aufrufe und Verbindungen zu Bildschirmen und Terminals).
Eine Installation mit vielen gleichzeitig aktiven Computern kann deshalb eine Verlangsamung sehen.

Neue Computer starten mit der Computergröße aus dem Tarif des Spaces. Standard ist der Standard von instabox. Large
und xlarge brauchen einen instabox-Tarif, der diese Größe anbietet. Sonst startet der Computer mit der Größe, die er
haben kann. Ein gestoppter Computer wechselt beim nächsten Start auf die Größe seines Tarifs. Das startet ihn neu,
seine laufenden Programme enden also. Ein laufender Computer behält seine Größe.

### DigitalOcean-Computer

DigitalOcean-Computer sind Sandboxes der Harness Runtime ohne Agent-Harness, auf dem Standard-Ubuntu-Image von
DigitalOcean. Der erste Start installiert die Desktop-Werkzeuge und Chrome. Jeder Computer einer Größe startet aus
einer Umgebungskonfiguration namens `paibot-computer-…`, die PaiBot bei der ersten Nutzung im Team anlegt und für
spätere Computer behält.

DigitalOcean veröffentlicht keine Adresse für die Ports einer Sandbox. Der Webserver erreicht deshalb jeden Bildschirm
und jedes Terminal über den Port-Tunnel von DigitalOcean, mit dem Token in `DIGITALOCEAN_TOKEN`. Jeder Seitenaufruf
und jeder Socket eines Bildschirms öffnet einen Tunnel. Alle zusammen, mit jedem Befehl und jeder Dateiübertragung,
zählen gegen das API-Ratenlimit des Tokens. Eine Installation mit vielen aktiven Computern kann deshalb eine
Verlangsamung sehen.

Das Stoppen eines Computers pausiert ihn mitsamt Speicher. Wann, entscheidet PaiBots eigener Leerlauf-Schlaf. Die
Sandboxes werden mit abgeschalteter Leerlauf-Pause von DigitalOcean angelegt. Neue Computer starten mit 4 vCPUs und
8 GB, bei einem xlarge-Tarif mit 16 vCPUs und 32 GB. DigitalOcean hat keine Größe large, solche Computer starten also
mit standard. Ein Befehl läuft höchstens 15 Minuten.

## Einen Anbieterwechsel prüfen

Nach dem Wechsel von Anbieter oder Schlüsseln (aus dem Ablageverzeichnis der veröffentlichten Images, das
`docker-compose.images.yml` und `.env` enthält):

```bash
docker compose --env-file .env -f docker-compose.images.yml up -d
curl -fsS http://127.0.0.1:3100/internal/health
```

Bestätige, dass `sandbox` dem gewünschten Anbieter entspricht (`e2b`, `novita`, `daytona`, `boat`, `boxd`, `instabox`
oder `digitalocean`). HTTP 200 allein bestätigt keinen entfernten Anbieter: Ein fehlender API-Schlüssel fällt auf
`sandbox: "none"` zurück. Ein vorhandener, aber ungültiger Schlüssel meldet trotzdem den gewählten Anbieter. Öffne den
Computer eines Bots, um Bereitstellung und Desktop-Zugriff zu prüfen.

## Browser-Proxy auf Railway-Computern

Setze `PAIBOT_COMPUTER_PROXY` auf API und Worker, um den Browser auf jedem Railway-Computer über einen vorgelagerten
Proxy zu schicken, zum Beispiel `http://user:pass@proxy.example.com:8080` oder
`socks5://user:pass@proxy.example.com:1080`. Chrome kann Proxy-Zugangsdaten nicht aus einer Richtlinie senden. Wenn
ein Computer vorbereitet wird, installiert PaiBot deshalb `tinyproxy`, schreibt dessen Konfiguration (mit
Zugangsdaten) in eine Datei, die nur root lesen kann, startet ihn auf `127.0.0.1:18080` und fügt eine verwaltete
Chrome-Richtlinie hinzu, die den Browser dorthin schickt. Loopback bleibt direkt, damit die Seiten-Werkzeuge des Bots
den Browser weiter erreichen.

Die Zugangsdaten sind vor den Personen, die deine Bots nutzen, nicht geheim. Bot-Befehle laufen auf dem Computer als
root. Eine Person kann einen Bot also bitten, die Konfiguration zu lesen, und jedes Programm auf dem Computer kann
Verkehr über den Loopback-Proxy schicken. Setze ihn nur, wenn du allen vertraust, die auf dieser Installation einen Bot
nutzen können. Gib PaiBot einen eigenen Proxy-Login mit Nutzungsgrenze, damit ein Leck begrenzt ist und sich leicht
widerrufen lässt.

Die Einstellung gilt für jeden Bot. Sie betrifft nur den Browser: Terminal-Befehle gehen direkt. Der Benutzername darf
keine Leerzeichen, Steuerzeichen, `:`, `@`, `"` oder `#` enthalten, das Passwort keine Leerzeichen, Steuerzeichen,
`@`, `"` oder `#`. Eine Änderung oder das Leeren der Variable wirkt beim nächsten Start jedes Computers.
