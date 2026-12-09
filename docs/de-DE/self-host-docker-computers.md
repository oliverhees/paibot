<!-- Übersetzt aus docs/self-host-docker-computers.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Docker-Computer

[English](../self-host-docker-computers.md)

Begrenze, was jeder lokale Docker-Computer nutzen darf, halte ihn aus deinem Netzwerk heraus, teile Host-Ordner mit
ihm und gib seinen Programmen oder seinem Browser bei Bedarf eine GPU.

Der Docker-Supervisor wird nicht als eigenes Image veröffentlicht und ist auf dem Host nicht erreichbar. Er läuft aus
dem App-Image, bleibt im internen Compose-Netzwerk und hält den Docker-Socket, denn Zugriff darauf heißt Kontrolle
über den Docker-Host. Docker-Sandboxes brauchen `SANDBOX_SUPERVISOR_TOKEN` (API, Worker, Supervisor).
`SCREEN_PROXY_SECRET` signiert die Capabilities für den Browser-Bildschirm (API und Web-Proxy). Halte beide
verschieden von `BETTER_AUTH_SECRET`.

## Ressourcengrenzen

Jeder Docker-Computer betreibt Xvfb, einen Fenstermanager und ein vollständiges Chromium. Gesteuert wird es von einem
Agenten, der selbst entscheidet, was er öffnet. Deshalb ist er begrenzt. Diese Standardwerte sind ein Ausgangspunkt
für die Topologie mit Docker-Computern:

| Variable                     | Standard | Erlaubt                                                                                                       |
| ---------------------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| `PAIBOT_COMPUTER_MEMORY`     | `2g`     | `2g`, `1536m`, eine Byte-Zahl. Mindestens `6m`, die Untergrenze von Docker.                                   |
| `PAIBOT_COMPUTER_SWAP`       | `0`      | Swap zusätzlich zum Speicher: `0` oder `none` (kein Swap, harte Grenze), eine Größe wie `4g` oder `unlimited` |
| `PAIBOT_COMPUTER_CPUS`       | `2`      | Ganze oder anteilige Kerne, z. B. `1.5`                                                                       |
| `PAIBOT_COMPUTER_PIDS_LIMIT` | `2048`   | Eine positive ganze Zahl                                                                                      |

Setze Speicher, CPUs oder PIDs auf `0`, `none` oder `unlimited`, um die jeweilige Grenze aufzuheben. Ein fehlerhafter
Wert lässt den Supervisor beim Start mit dem Namen der Variable scheitern, statt später als fehlgeschlagener Bot
aufzutauchen.

Ist ein Computer nah an seiner PID- oder Speichergrenze und schlägt ein Befehl darin fehl, nennt das Log des
Supervisors die Grenze als wahrscheinliche Ursache: `computer.pids_near_limit` oder `computer.memory_near_limit`, mit
der Container-ID des Computers und dem aktuellen und dem höchsten Wert, höchstens einmal pro Minute und Computer.
Erscheint es immer wieder, erhöhe diese Grenze oder betreibe weniger Bots auf dem Host.

Zwei Grenzen bestimmen, wie viele Computer es gibt. `SANDBOX_MAX_COMPUTERS_PER_USER` begrenzt die Computer, die die
Bots einer Person haben dürfen, und `SANDBOX_MAX_COMPUTERS_PER_SPACE` begrenzt die gleichzeitigen Computer-Container
je Space. `SANDBOX_TEAM_SCREEN_LIMIT` begrenzt die aktiven Bot-Desktops auf einem Team-Computer. Desktops und Browser
starten sonst nur, wenn sie gebraucht werden. `0`, der Standard, überlässt jede Grenze der Maschine.

Der Supervisor erreicht Docker unter `/var/run/docker.sock` (oder `//./pipe/docker_engine` unter Windows). Setze
`DOCKER_SOCKET` für rootless Docker, Colima oder einen anderen Pfad. Sind beide gesetzt, gewinnt `DOCKER_HOST`.

## Eingeschränkte ausgehende Verbindungen der Computer

Wähle auf einer Cloud-VM ausdrücklich `SANDBOX_COMPUTER_EGRESS=restricted`, nachdem du die Host-Regeln installiert
hast. Dann starten keine Computer, wenn die Durchsetzung fehlt. Der Standard `auto` bleibt auf Hosts ohne diese Regeln
kompatibel und kann Zugriff auf Cloud-Metadaten und interne Netzwerke erlauben. Eingeschränkte ausgehende
Verbindungen sperren auch gewollten Zugriff auf lokale Modelle, private Repositories und andere Dienste im LAN.
Wähle `open` nur, wenn dieser Netzwerkzugriff gewollt ist und der Host passend isoliert ist.

Mit eingeschränkten ausgehenden Verbindungen erreichen Docker-Computer das öffentliche Internet (Browsen, DNS, apt,
git über SSH), aber nicht den Docker-Host, das LAN oder Link-Local-Cloud-Metadaten wie `169.254.169.254`. Auf einer
Cloud-VM würden die Zugangsdaten der Instanz sonst an alles gehen, was ein Bot ausführt.

Dazu gehören zwei Teile:

1. `SANDBOX_COMPUTER_EGRESS=restricted` gibt jedem Computer-Netzwerk einen festen Namen für die Host-Bridge
   (`paibot-c…`) statt eines allgemeinen `br-*`.
2. Das Regelwerk auf dem Host, einmal je Docker-Host angewendet:

   ```bash
   sudo bash infra/compose/restrict-computer-egress.sh
   ```

   `install-images.sh` lädt es herunter, führt es aus (und fragt dafür nach sudo) und hält das Ergebnis in `.env`
   fest. Wo sich die Regeln nicht installieren lassen (macOS, Windows, Docker Desktop, rootless Docker, kein iptables
   oder ein fehlgeschlagener Lauf), schreibt es `SANDBOX_COMPUTER_EGRESS=open` und nennt den Grund. Das Skript
   verwirft weitergeleiteten Verkehr von `paibot-c*`-Bridges zu allen nicht öffentlichen IPv4- und IPv6-Zielen über
   die Chain `DOCKER-USER`. Es fügt eine `INPUT`-Regel hinzu, damit Computer keine Verbindungen zum Host öffnen können
   (Antworten auf Steuer- und Bildschirmverbindungen, die der Host aufgebaut hat, fließen weiter). Außerdem
   installiert es einen systemd-Oneshot, damit die Regeln nach einem Neustart wiederkommen. `--print` zeigt die
   genauen Regeln, ohne etwas zu ändern. `--remove` deinstalliert sie.

Bevor der erste eingeschränkte Computer startet, prüft der Supervisor, dass der Host Verbindungen von einer
`paibot-c*`-Bridge verwirft. Ohne das Regelwerk starten Computer nicht, sondern scheitern mit einem Fehler, der das
Skript nennt, statt uneingeschränkt zu laufen. Führe das Skript aus (kein Neustart nötig) oder setze
`SANDBOX_COMPUTER_EGRESS=open` und erstelle den Supervisor neu.

Ist `SANDBOX_COMPUTER_EGRESS` nicht gesetzt, nutzen die Compose-Dateien `auto`: Der Supervisor macht dieselbe Prüfung
und nutzt eingeschränkte ausgehende Verbindungen, wenn das Regelwerk vorhanden ist, sonst offene mit einer Warnung im
Log. Er behält die erste abgeschlossene Antwort. Eine Prüfung, die nicht fertig wurde (ein Docker-Fehler oder eine
Zeitüberschreitung), lässt den Start dieses Computers scheitern und läuft beim nächsten Start erneut. Ist das
Regelwerk vorhanden, gilt das auch für ein eingerichtetes `SANDBOX_COMPUTER_DNS`, auf das kein Server antwortet
(siehe unten). Eine Installation aus der Zeit vor dem Regelwerk funktioniert deshalb nach einem Upgrade weiter.
Erstelle den Supervisor neu, nachdem du das Regelwerk installiert hast, oder setze `restricted`, damit Computer
abgelehnt werden, sobald die Regeln fehlen. Ein Supervisor, der auf dem Host läuft (`pnpm dev`), und der Stack
**Dieser Computer** der Desktop-App sind standardmäßig offen: Docker Desktop hält seine Bridges in einer VM, die die
Host-Regeln nicht erreichen.

Um die aktuelle Entscheidung des Supervisors zu den ausgehenden Verbindungen zu sehen, führe das im
Installationsverzeichnis von Compose aus:

```bash
docker compose -f docker-compose.images.yml exec supervisor pnpm --filter @paibot/sandbox-supervisor egress
```

Nutze dieselben Compose-Dateien und Projektoptionen, mit denen du den Stack gestartet hast. Der Bericht zeigt, ob die
Prüfung der Firewall aussteht, bestätigt oder fehlgeschlagen ist, und erklärt, wann `auto` auf offene ausgehende
Verbindungen zurückgefallen ist. Er zeigt die letzte Prüfung des Supervisors für neue Computerstarts. Erstelle den
Supervisor neu, nachdem du die Host-Regeln geändert hast, damit diese Prüfung erneut läuft.

Das Streamen des Bildschirms ist nicht betroffen: Supervisor und Web-Proxy treten der Bridge jedes Computers bei,
und das Regelwerk nimmt Verkehr, dessen Ein- und Ausgangsschnittstelle beide `paibot-c*` sind, vor jeder
Verwerfen-Regel aus. Diese Ausnahme ist tragend auf Hosts, auf denen `br_netfilter` gebridgte Frames durch `FORWARD`
schickt. Die Regeln vergleichen Schnittstellennamen statt Subnetze. Das Anlegen und Löschen von Computern braucht
also keine Pflege der Firewall. Das Löschen eines Computers nimmt nur seinen Verkehr aus dem Vergleich. Ein Computer,
der bereitgestellt wurde, während ausgehende Verbindungen offen waren, wird bei seiner nächsten Bereitstellung
ersetzt. Würde er auf einer Bridge ohne Namen fortgesetzt, ginge das an der Einschränkung vorbei.

Computer lösen Namen über das eingebaute DNS von Docker auf. Docker 28 und neuer leiten Anfragen aus dem Netzwerk des
Hosts an die eigenen Resolver des Hosts weiter. Ein privater Resolver des Hosts (ein VPC-Resolver der Cloud, ein
LAN-Router) funktioniert also weiter. Ältere Docker-Versionen leiten aus dem Netzwerk des Computers weiter, ebenso
jeder Server aus `SANDBOX_COMPUTER_DNS` oder der Option `dns` des Daemons. Das Regelwerk verwirft diese Anfragen, wenn
der Resolver eine private Adresse hat, und jede Namensauflösung läuft in eine Zeitüberschreitung, während
Verbindungen über IP weiter funktionieren. Setze in diesen Fällen `SANDBOX_COMPUTER_DNS` auf öffentliche Resolver
(IP-Adressen durch Kommas getrennt, etwa `1.1.1.1,1.0.0.1`) und erstelle den Supervisor neu. Jeder Computer übernimmt
die Server bei seiner nächsten Bereitstellung. Ist `SANDBOX_COMPUTER_DNS` gesetzt, starten Computer mit
eingeschränkten oder `auto`-Verbindungen erst, wenn einer der ersten drei Server (mehr nutzt Docker nicht) aus einem
Computer-Netzwerk antwortet. Ein Start, der diese Prüfung nicht besteht, wiederholt sie beim nächsten Start. Die
Prüfung läuft aus einem Netzwerk nur mit IPv4 und überspringt IPv6-Server. Sind alle drei IPv6, wird also nichts
geprüft.

### Ausgehende Verbindungen öffnen

Müssen Computer Dienste im LAN, einen internen Proxy oder an den Host gebundene Endpunkte erreichen, setze
`SANDBOX_COMPUTER_EGRESS=open`, erstelle den Supervisor neu und führe
`sudo bash infra/compose/restrict-computer-egress.sh --remove` aus. Die Einstellung allein deinstalliert die
Host-Regeln nicht. Sie treffen weiter auf die noch benannten `paibot-c*`-Bridges zu, bis sie entfernt sind.

Das Regelwerk braucht Docker Engine unter Linux mit dem Backend iptables. Docker Desktop, rootless Docker und
`firewall-backend: nftables` werden nicht unterstützt. Die Topologie `SANDBOX_SCREEN_NETWORK=internal` teilt ein
Netzwerk statt Bridges je Bot. Dort gilt der Modus also nicht.

### Docker in einer Linux-VM

Läuft Docker Engine in einer Linux-VM, wie bei OrbStack unter macOS, gehören die Regeln in die VM. `sudo` auf dem Host
erreicht sie nicht. Wende sie stattdessen aus einem Container im Host-Netzwerk der VM an und lass ihn laufen: Die VM
behält die Regeln nicht, also setzt eine Schleife sie nach einem Neustart wieder. Unter macOS lädt der Installer das
Skript nicht herunter. Aus dem Verzeichnis mit der `.env` des Stacks:

```bash
curl -fsSLO https://raw.githubusercontent.com/oliverhees/paibot/main/infra/compose/restrict-computer-egress.sh
```

Speichere das Folgende als `egress.yml` neben dem Skript und starte es mit `docker compose -f egress.yml up -d`. Der
Name hält es in einem eigenen Compose-Projekt:

```yaml
name: paibot-computer-egress
services:
  computer-egress:
    image: alpine:3
    network_mode: host
    cap_add: [NET_ADMIN, NET_RAW]
    restart: unless-stopped
    volumes:
      - ./restrict-computer-egress.sh:/restrict-computer-egress.sh:ro
    command: >-
      sh -c "apk add --no-cache bash iptables ip6tables &&
      while true; do bash /restrict-computer-egress.sh --apply; sleep 60; done"
```

Ändere dann `SANDBOX_COMPUTER_EGRESS` in `.env` von `open` auf `restricted` und erstelle den Supervisor neu. Mit
Docker Desktop wurde das so nicht getestet.

## Adressraum des Netzwerks

Jeder Computer bekommt sein eigenes Docker-Netzwerk, damit Computer einander nicht erreichen. Die Standard-Adresspools
von Docker reichen für etwa 31 Netzwerke auf dem ganzen Host, geteilt mit jedem anderen Projekt darauf. Sind sie
aufgebraucht, gibt der Supervisor jedem neuen Computer-Netzwerk ein /26 aus `SANDBOX_COMPUTER_SUBNETS` (Standard
`10.213.0.0/16`, Platz für 1.024 Computer). Docker prüft diese Subnetze nicht gegen die Routen deines LANs oder VPNs.
Ist `10.213.0.0/16` dort belegt, setze einen freien Bereich und erstelle den Supervisor neu.

## IPv6 für Computer

Computer-Netzwerke werden bei offenen ausgehenden Verbindungen mit IPv6 angelegt (Docker Engine 27+): Docker vergibt
je Netzwerk ein privates ULA-/64 und maskiert ausgehenden Verkehr über die IPv6-Adresse des Hosts. Computer erreichen
so Websites, die nur IPv6 haben, während Namen mit beiden Adressfamilien bei IPv4 bleiben (Adressauswahl nach
RFC 6724 mit einer ULA-Quelle). Eingeschränkte ausgehende Verbindungen bleiben bei IPv4: Das Regelwerk auf dem Host
und die Prüfung beim Start setzen nur IPv4 durch und prüfen nur IPv4. Ein vorhandener Computer bekommt IPv6, wenn
sein Netzwerk neu angelegt wird: Ein Stopp gibt das Netzwerk frei, und der nächste Start legt ein neues an. Docker 26,
Docker-in-Docker ohne `ip6_tables` und Hosts mit abgeschaltetem IPv6 fallen auf Netzwerke nur mit IPv4 zurück. Der
Supervisor loggt eine Warnung, und Computer starten unverändert. Ein Computer kann auch länger bei IPv4 bleiben, wenn
sein Netzwerk nur mit IPv4 nicht entfernt werden konnte (ein anderer Nutzer hält es). IPv4 funktioniert weiter, und
IPv6 kommt zurück, sobald dieses Netzwerk weg ist, zum Beispiel nach `docker network rm` des Netzwerks
`paibot-computer-*` des Computers, während er gestoppt ist.

## Gemeinsame Host-Ordner

`SANDBOX_COMPUTER_MOUNTS` bindet Host-Verzeichnisse in jeden Bot-Computer ein (nur Docker-Sandboxes): durch Kommas
getrennte Einträge `source:target[:option...]`, zum Beispiel `/srv/team-docs:/mnt/team-docs`. Einbindungen sind nur
lesbar, außer der Eintrag ergänzt `rw`. `rslave` ist die andere Option und braucht `rw`, denn Einbindungen, die den
Computer später erreichen, behalten ihren eigenen Schreibzugriff. Beide Pfade müssen absolut und ohne `..` sein, und
Ziele müssen unter `/mnt`, `/media` oder `/srv` liegen. Schreibe unter Docker Desktop für Windows eine Quelle in ihrer
WSL-Form (`/mnt/c/Users/me/Docs` für `C:\Users\me\Docs`). Docker lehnt die Windows-Form ab, und `rslave` funktioniert
in diesen Ordnern nicht.

Die Einstellung gilt für das ganze Deployment: Jeder Bot in jedem Space sieht jede Einbindung, und mit `rw` kann jeder
von ihnen ändern oder löschen, was die Bots eines anderen Spaces lesen. Binde nur ein, was alle sehen dürfen. Der
Supervisor lehnt eine Quelle ab, die der Docker-Socket ist, ihn enthält oder darin liegt, ebenso `/run`, `/var/run`,
`/proc`, `/sys`, `/dev`, `/etc`, `/boot`, `/root`, `/var/lib/docker` oder das Datenverzeichnis mit den
Home-Verzeichnissen der Bots. Er vergleicht den eingerichteten Pfad, und Docker folgt symbolischen Links des Hosts.
Lass eine Quelle also nie über einen symbolischen Link auf einen dieser Orte zeigen.

Enthält die Quelle eine Einbindung, die ersetzt werden kann, während Computer laufen, etwa eine SSHFS- oder
NFS-Freigabe, die sich neu verbindet, binde die Freigabe eine Ebene unter der Quelle ein (`/srv/shares/docs`, mit der
Quelle `/srv/shares`) und ergänze `rw:rslave`. Dann erreicht die neue Einbindung laufende Computer, statt sie auf der
toten zu lassen. Die Freigabe direkt an der Quelle einzubinden funktioniert nicht: Wird sie ersetzt, bleiben laufende
Computer auf der alten.

`rslave` braucht außerdem eine Quelle auf einer Host-Einbindung vom Typ shared oder slave. Prüfe das mit
`findmnt -no PROPAGATION -T <source>`. Hosts mit systemd melden für die meisten Pfade `shared`. Meldet es `private`,
weigert sich Docker, den Computer anzulegen. Mach die Quelle dann zuerst zu einer eigenen geteilten Einbindung
(`sudo mount --rbind <source> <source>`, dann `sudo mount --make-rshared <source>`; `--rbind` hält eine Freigabe
sichtbar, die schon unter der Quelle eingebunden ist. Wiederhole das beim Booten, bevor die Freigabe eingebunden
wird, zum Beispiel aus einer systemd-Mount-Unit, von der die Unit der Freigabe abhängt). Die Quelle muss auf dem
Docker-Host existieren. Erstelle den Supervisor nach einer Änderung neu. Jeder Computer übernimmt die neuen
Einbindungen bei seiner nächsten Bereitstellung, die ihn ersetzt.

## GPUs für Programme

`SANDBOX_COMPUTER_COMPUTE_GPUS` lässt Programme in jedem Bot-Computer auf den GPUs des Hosts rechnen (nur
Docker-Sandboxes): `all` oder eine Anzahl wie `1`, mit derselben Bedeutung wie `docker run --gpus`. Ein Bot kann dann
GPU-Software in seinem eigenen Computer ausführen, etwa Spracherkennung, Bilderzeugung oder Modelltraining. Lass es
leer, und Docker gibt Computern keine GPUs zum Rechnen. Ein Render-Node, der für den Browser durchgereicht wird
(siehe [GPU für den Browser](#gpu-für-den-browser)), ist für Programme im Computer trotzdem offen.

Der Docker-Host braucht einen GPU-Treiber, den Docker an Container weitergeben kann. Für die meisten GPUs heißt das:
das Container-Toolkit des Herstellers installieren und prüfen, dass
`docker run --rm --gpus all <image> <the vendor's status tool>` funktioniert. Der Supervisor fragt Docker nach GPUs,
ohne einen Treiber zu nennen. Jeder Treiber, den Docker für `--gpus` anbietet, wird also genutzt. Das Image des
Computers bringt keine Rechenbibliotheken mit, nur die Grafiktreiber von Mesa für den Browser: Der Treiber bringt
beim Start seine eigenen mit, und ein Bot installiert die Frameworks, die er braucht, in seinem Home-Verzeichnis. Kann
der Host die GPUs nicht bereitstellen, weigert sich Docker, den Computer anzulegen, und der Computer des Bots startet
nicht, bis die Einstellung oder der Host korrigiert ist.

Eine Änderung der Einstellung ersetzt jeden Computer bei seinem nächsten Start. Das Home-Verzeichnis bleibt. Den
Browser ändert sie nicht. Er rendert Seiten weiter in Software, außer er bekommt einen Render-Node (siehe
[GPU für den Browser](#gpu-für-den-browser)).

WARNUNG: Die Einstellung gilt für das ganze Deployment, und eine GPU ist geteilte Hardware. Jeder Bot in jedem Space
erreicht den GPU-Treiber des Hosts direkt. Das ist eine größere Angriffsfläche als der Rest der Sandbox, und nichts
begrenzt, wie viel GPU-Speicher oder -Zeit ein Computer den anderen oder anderer GPU-Software auf dem Host nimmt.
Schalte es nur ein, wenn du jedem Bot im Deployment das zutraust.

## Browser-Proxy

Manche öffentlichen Websites lehnen Verbindungen von Rechenzentrumsadressen ab. Mit
`SANDBOX_COMPUTER_BROWSER_PROXY_PAC_URL` schickt der Browser des Bots ausgewählte Websites über einen HTTP-Proxy, den
du betreibst, und jede andere Website verbindet sich wie bisher direkt (nur Docker-Sandboxes). Der Wert ist ein
[Proxy-Auto-Config-Skript](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Proxy_servers_and_tunneling/Proxy_Auto-Configuration_PAC_file)
(PAC): eine absolute `http://`- oder `https://`-URL, von der der Browser es lädt, oder das ganze Skript als
Base64-`data:`-URL mit höchstens 64 KiB, zum Beispiel:

```sh
pac='function FindProxyForURL(url, host) {
  if (dnsDomainIs(host, ".example.com")) return "PROXY proxy.example.net:3128";
  return "DIRECT";
}'
echo "SANDBOX_COMPUTER_BROWSER_PROXY_PAC_URL=data:application/x-ns-proxy-autoconfig;base64,$(printf '%s' "$pac" | base64 | tr -d '\n')"
```

Mit jeder anderen Art von Wert oder einem Wert mit Leerzeichen startet der Supervisor nicht. Er gibt den Wert an
jeden Computer weiter, dessen Browser mit `--proxy-pac-url` startet. Das Lesen von Seiten und die Browseraktionen des
Bots nutzen denselben Browser und folgen also auch dem Skript. Programme, die der Bot in seinem Terminal ausführt,
tun das nicht. Ohne Wert ändert sich nichts.

Mit eingeschränkten ausgehenden Verbindungen erreicht der Computer nur öffentliche Adressen. PAC-URL und Proxy müssen
also auch auf öffentlichen Adressen liegen. Ein Proxy auf dem Docker-Host oder im LAN wird gesperrt. Erstelle den
Supervisor nach einer Änderung neu. Jeder Computer übernimmt sie bei seinem nächsten Start, der ihn ersetzt.
Home-Verzeichnis und gespeicherte Browserprofile bleiben erhalten.

## Zeitzone und Sprache

Jeder Computer läuft in der Zeitzone und App-Sprache seines Eigentümers, wenn das Konto sie hat: Der Supervisor setzt
`TZ` und `LANGUAGE` am Container, und der Browser bietet Seiten in dieser Sprache an (`Accept-Language` und
`navigator.languages`), auch für ein früher gespeichertes Browserprofil. Ohne sie bleibt der Computer bei UTC und der
Standardsprache des Browsers. Eine geänderte Zeitzone oder Sprache ersetzt den Computer bei seinem nächsten Start.
Nach einem Upgrade wird also jeder Computer einmal ersetzt, dessen Eigentümer eins davon gesetzt hat.
Home-Verzeichnis und gespeicherte Browserprofile bleiben erhalten. Ein eigenes Computer-Image sollte `TZ` und
`LANGUAGE` nicht setzen: Der Computer bekommt sie vom Konto.

## GPU für den Browser

Computer rendern Seiten standardmäßig in Software. Damit der Browser des Bots eine GPU des Hosts nutzt, gib mit
`SANDBOX_COMPUTER_GPU` einen Render-Node an (nur Docker-Sandboxes):

```env
SANDBOX_COMPUTER_GPU=/dev/dri/renderD128
```

Der Supervisor muss das `/dev/dri` des Hosts sehen. Läuft er in Compose, gib dem Dienst des Supervisors in einer
Override-Datei für Compose eine Einbindung nur zum Lesen:

```yaml
services:
  supervisor:
    volumes:
      - /dev/dri:/dev/dri:ro
```

Die Einbindung lässt den Supervisor nur Typ, Nummer und Gruppe der Nodes lesen. Öffnen kann er sie nicht, weil er
kein `--device` bekommt: Die Geräterichtlinie von Docker verweigert das Öffnen (`Operation not permitted`), nicht die
Einbindung nur zum Lesen. Akzeptiert werden nur DRM-Render-Nodes, nie `card*`: Der Node muss ein zeichenorientiertes
Gerät 226 mit einer Minor-Nummer ab 128 sein und darf kein symbolischer Link sein (Docker folgt einem symbolischen
Link zu dem Gerät, das er nennt). Jeder Computer tritt der eigenen Gruppe des Nodes bei. Der Node darf also nicht der
Gruppe root gehören (gib ihm eine Gruppe wie `render`). Der Supervisor startet nicht, wenn der Node fehlt, nicht
sichtbar ist, ein anderes Gerät ist oder der Gruppe 0 gehört. Vor dem Anlegen oder Starten jedes Computers prüft er
ihn erneut.

WARNUNG: Der Render-Node vergrößert die Kernel-Angriffsfläche der Sandbox. Code auf Seiten (WebGL, WebGPU, Shader)
erreicht dann über den Node den GPU-Treiber und Mesa des Hosts, und der Browser läuft ohne seine eigene Sandbox. Ein
Fehler im Treiber kann einer Seite erlauben, aus dem Computer auszubrechen oder die GPU des Hosts für alle anderen
Nutzer anzuhalten. Schalte es nur mit einer GPU ein, die du ganz den Bot-Computern geben kannst, und mit einem
aktuellen Kernel.

Jeder Computer bekommt den Node unter demselben Pfad. Sonst wird nichts aus `/dev` durchgereicht, und die übrige
Abschottung bleibt unverändert. Der Browser rendert über ANGLE auf Vulkan, wenn er den Node öffnen kann und die
Mesa-Vulkan-Treiber des Images die GPU auflisten (`vulkaninfo --summary` im Computer). Sonst bleibt er beim Rendern
in Software. Die Treiber stammen aus dem Debian-Release des Images. GPUs von Intel und AMD, die dieses Mesa
unterstützt, funktionieren also. Neuere GPUs und GPUs von NVIDIA, die den eigenen Treiber und das Container-Toolkit
von NVIDIA brauchen, bleiben in Software. Erstelle den Supervisor nach einer Änderung neu. Jeder Computer übernimmt
die neue Einstellung bei seiner nächsten Bereitstellung, die ihn ersetzt.
