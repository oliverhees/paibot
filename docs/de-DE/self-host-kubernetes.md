<!-- Übersetzt aus docs/self-host-kubernetes.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# PaiBot und seine Computer auf k3s betreiben

[English](../self-host-kubernetes.md)

Du meldest dich an, öffnest einen Bot und klickst auf **Computer**. Die App lädt, aber der Computer bleibt dunkel.
Startet er noch? Oder ist die Login-Seite dem Bildschirm in die Quere gekommen? Das sind verschiedene Probleme. Diese
Anleitung baut die Installation Schritt für Schritt auf, damit du sie auseinanderhalten kannst. So korrigierst du die
Konfiguration, statt die App zu flicken.

## Zuerst der App einen Ort zum Laufen geben

Auf einer Maschine braucht PaiBot eine Datenbank, eine API, einen Worker und einen Webserver. Wenn diese Prozesse in
einen Cluster ziehen, ändern sich ihre Aufgaben nicht. Kubernetes betreibt jeden davon in einer verwalteten Einheit,
einem **Pod**, und ein **Service** gibt ihm eine feste interne Adresse.

Der Computer eines Bots ist ein weiterer Pod. API und Worker bitten Kubernetes, ihn zu erstellen, Befehle darin
auszuführen und ihn danach zu entfernen. Das ist der vorhandene
[Computer-Anbieter `kubernetes`](./self-host-sandbox-providers.md#kubernetes).
Dieses Rezept braucht keinen Docker-Socket und keinen neuen Anwendungscode.

```text
Browser → HTTPS edge / optional login gate → private ingress → web
                                                            ├─ API → PostgreSQL
                                                            └─ computer screen
                                                               ↑
                                          API + worker → Kubernetes API
                                                       → computer Pods
```

Das [Beispiel](../examples/kubernetes/) zielt auf eine **frische, eigene k3s-Installation mit einem Knoten**, mit
lokalem Speicher und einer Replik je App-Prozess. Es ist kein HA-Chart und kein Overlay für einen vorhandenen
PaiBot-Namespace. API und Worker teilen sich ein Daten-Volume auf demselben Knoten. Repliken über mehrere Knoten zu
verteilen, braucht einen neuen Speicherentwurf. Wende es nicht auf Namespaces mit vorhandenen Daten an.

Prüfe vor dem Start:

- Kubernetes **1.35+**, die stabile API `ValidatingAdmissionPolicy` und Cluster-Admin-Zugriff für die erste
  Einrichtung. Die Richtlinien legen die Pod-Security-Baseline auf v1.35 fest.
- Die Speicherklasse `local-path`, CoreDNS in `kube-system` mit `k8s-app=kube-dns` und Traefik dort mit
  `app.kubernetes.io/name=traefik`. Passe die Selektoren an deinen Cluster an.
- Ein Netzwerk-Plugin, das NetworkPolicy durchsetzt. Die Durchsetzung von Netzwerkrichtlinien muss in k3s
  eingeschaltet sein. Eine YAML-Richtlinie allein beweist nicht, dass Pakete blockiert werden.
- Genug freien Plattenplatz für Images, Datenbank, gespeicherte Home-Verzeichnisse und zwei laufende Computer. Jeder
  Computer ist auf 2 CPUs / 4 GiB begrenzt. Plane auch Platz für die App und den Knoten ein. PVC-Größen bei
  `local-path` sind Anforderungen, **keine Platten-Quoten**. Überwache den tatsächlich freien Platz im Dateisystem.

Die Digests von App und Computer im Beispiel sind ein passendes veröffentlichtes Paar aus Revision
`235018325032825a5e12f856c4ac0481c168aa5d`. Sie sind ein reproduzierbarer Ausgangspunkt, kein Versprechen auf die
neueste Version. Wähle beim Aktualisieren ein passendes Paar, aktualisiere jedes App-Image (auch in Jobs) und die
Einstellung für das Computer-Image und lies Versionshinweise und Migrationen. PostgreSQL ist getrennt davon auf
Version 18 festgelegt.

## Einstellungen vorbereiten, bevor etwas startet

Aus einem Checkout dieses Repositorys:

```sh
cd docs/examples/kubernetes
cp config.env.example config.env
cp installation.env.example installation.env
cp migration.env.example migration.env
```

Bearbeite `config.env`: Ersetze `app.example.com` in allen Einstellungen mit öffentlichen URLs und ersetze beide
E-Mail-Werte des Eigentümers. Halte API-, Web- und Bildschirmpfade auf demselben HTTPS-Origin.
`SIGNUPS_ENABLED=false` schließt die öffentliche Registrierung. Der Bootstrap-Job legt das erste Konto an, ohne sie
vorübergehend zu öffnen.

Konto-E-Mails sind standardmäßig aus (`EMAIL_PROVIDER=none`). Schaltest du SMTP wie unter
[Anmeldung und Konten](./self-host-accounts.md) beschrieben ein, reichen Zugangsdaten allein nicht: Die Regeln für
ausgehende Verbindungen von API und Worker erlauben kein SMTP. Hänge vor dem Einschalten in `network-policy.yaml` an
`paibot-api` und an `paibot-worker` je eine eigene Egress-Regel an, mit der Ziel-IP/CIDR deines Mailservers und dem
TCP-Port aus `SMTP_URL` (zum Beispiel 465). Hänge sie nach allen vorhandenen Regeln an, damit der Ersatz für die
Cluster-API an `spec.egress.5` seine Position behält. Halte Ziel und Port in derselben Regel. Entferne nicht die
vorhandenen Ausnahmen für private Netze und erlaube nicht jeden Port. Für einen Mailserver im Cluster nutze stattdessen
seine Namespace- und Pod-Selektoren. Eine normale NetworkPolicy kann keinen Hostnamen auswählen. Halte die Zielregel
also aktuell, wenn sich die Adressen des Mailservers ändern. Schreib `SMTP_URL` in `secrets.env`, setze die nicht
geheimen E-Mail-Einstellungen in `config.env`, wende die Grundlagen-Phase unten an und starte API und Worker nach
Konfigurationsänderungen neu. Fordere eine E-Mail zum Zurücksetzen des Passworts an und bestätige, dass sie wirklich
ankommt, bevor du dich auf die Wiederherstellung verlässt.

Der Controller muss außerdem die Cluster-API erreichen. Sieh dir ihren tatsächlichen Endpunkt an:

```sh
kubectl get endpoints kubernetes -n default -o wide
```

Setze `KUBERNETES_API_CIDR` in `installation.env` auf die IPv4-`/32` dieses Endpunkts. Das Beispiel erlaubt nur API
und Worker TCP 6443 dorthin. Ändere Port oder Regeln, wenn dein Endpunkt anders ist. Löse eine Zeitüberschreitung
nicht, indem du das ganze private Netz erlaubst. Die Service-Übersetzung deines CNI kann beeinflussen, welche Adresse
eine Richtlinie sieht. Teste das.

Setze außerdem `TRUSTED_PROXIES` für die tatsächliche Weiterleitungskette. Sonst kann die API mit containerd jede
Anfrage so behandeln, als käme sie vom Web-Pod: Fremde Nutzer teilen sich dann einen Topf für die Ratenbegrenzung der
Anmeldung, und Sicherheitslogs halten diesen Proxy fest. Das Beispiel fügt zwei **Headless Services** hinzu. Ihr DNS
löst die Pod-IPs von Web und Traefik auf statt einer virtuellen Service-IP. Halte ihre Selektoren passend zu deinem
Cluster und ersetze `192.0.2.20/32` durch die tatsächliche Adresse der Edge, wie sie in der weitergeleiteten Kette
erscheint. Füge weitere geprüfte Proxy-Stationen, etwa einen OAuth-Proxy oder einen SNAT-Knoten, einzeln hinzu. Vertraue
nicht allen privaten Bereichen und nicht dem ganzen gemeinsamen Pod-Netz. Die Edge zum Internet muss
Weiterleitungs-Header verwerfen, die der Client mitschickt. Richte innere Proxys so ein, dass sie
Weiterleitungsangaben nur von ihren vertrauenswürdigen Vorgängern annehmen. Prüfe eine echte Client-IP in Sitzungs-
oder Sicherheitseinträgen, bevor du den Dienst öffentlich machst.

Erzeuge als Nächstes unabhängige Geheimnisse, und zwar **einmal**. Das schreibt eine private Datei, ohne Passwörter
auszugeben oder in Shell-Argumente zu legen. Eine vorhandene Datei überschreibt es nicht. Sichere sie vor dem
Deployment an einem sicheren Ort. Geht `ENCRYPTION_KEY` verloren, können verschlüsselte Daten unlesbar werden.

```sh
python3 - <<'PYTHON'
import os, secrets
owner = secrets.token_hex(24)
runtime = secrets.token_hex(24)
values = {
    "POSTGRES_PASSWORD": owner,
    "DATABASE_MIGRATION_URL": f"postgres://paibot:{owner}@paibot-postgres:5432/paibot",
    "DATABASE_URL": f"postgres://paibot_app:{runtime}@paibot-postgres:5432/paibot",
    "ENCRYPTION_KEY": secrets.token_hex(32),
    "BETTER_AUTH_SECRET": secrets.token_hex(32),
    "SCREEN_PROXY_SECRET": secrets.token_hex(32),
    "OWNER_PASSWORD": secrets.token_hex(24),
}
fd = os.open("secrets.env", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, "w") as file:
    file.writelines(f"{key}={value}\n" for key, value in values.items())
PYTHON
```

Git ignoriert diese lokalen `.env`-Dateien. Gerenderte Manifeste enthalten eine Base64-Kopie der Geheimnisse. Das ist
eine Kodierung, keine Verschlüsselung. Füge sie nicht in Issues ein und committe sie nicht. Nutze die
Secret-Verschlüsselung des Clusters und beschränke den Zugriff auf Secrets. Den Datenbank-Login des Eigentümers
bekommen nur PostgreSQL und der Migrations-Job. Die App-Prozesse bekommen den getrennten Laufzeit-Login.

## In einer Reihenfolge starten, die du prüfen kannst

Wende eine Phase an und warte dann auf ihr Ergebnis. Wende das ganze Verzeichnis **nicht** ohne Label-Selektor an:
Migration, Kontoanlage und App-Start hängen voneinander ab.

```sh
# Namespaces, storage, credentials, policies, internal Services, and database.
kubectl apply -k . -l paibot.example/phase=foundation
kubectl -n paibot rollout status deployment/paibot-postgres --timeout=300s

# Create schema, queue tables, and the restricted runtime database role.
kubectl apply -k . -l paibot.example/phase=migrate
kubectl -n paibot wait --for=condition=complete job/paibot-migrate --timeout=300s

# Start the application against the prepared database.
kubectl apply -k . -l paibot.example/phase=app
kubectl -n paibot rollout status deployment/paibot-api --timeout=300s
kubectl -n paibot rollout status deployment/paibot-worker --timeout=300s
kubectl -n paibot rollout status deployment/paibot-web --timeout=300s

# Create the private owner account and leave public signup closed.
kubectl apply -k . -l paibot.example/phase=bootstrap
kubectl -n paibot wait --for=condition=complete job/paibot-bootstrap --timeout=300s
```

Ein abgeschlossener Migrations-Job heißt, dass die Datenbank vorbereitet ist. Er heißt nicht, dass der Bildschirm
bereit ist. Schlägt eine Phase fehl, sieh dir Ereignisse und Logs dieses Jobs oder Pods an, bevor du weitermachst. Das
erste Ziehen der Images kann Minuten dauern. Ein längeres Rollout-Timeout hilft bei einem langsamen Download. Es behebt
kein `ImagePullBackOff` und keinen abgelehnten Pod.

Ein öffentlicher Ingress ist absichtlich nicht dabei. Richte zuerst einen **privaten** Weg von deiner Edge über
Traefik zum Service `paibot-web` auf Port 5173 ein. Stelle sicher, dass nur die Edge diesen Ingress erreicht (privater
Tunnel oder Firewall oder ein angemeldetes Origin-Gateway). Eine Prüfung des Hostnamens allein ist keine
Zugriffskontrolle. Mach PostgreSQL, den API-Service, die Kubernetes-API und die Ports der Computer-Pods nie im
Internet erreichbar.

Die Namespace-Richtlinie erlaubt Traefik den Zugriff auf Web. Sie beschränkt nicht, wer Traefik selbst erreicht. Prüfe
die Beschränkung des Origins, bevor du DNS veröffentlichst. Die Edge muss den öffentlichen Host und das
weitergeleitete HTTPS-Schema erhalten und WebSocket-Upgrades unterstützen. Siehe
[Produktivbetrieb](./self-host-production.md).

## Ein Login-Gate hinzufügen, ohne den Computer zu stören

Stell dir jetzt vor, du setzt einen Google-Login vor die Domain. Eine normale Seite hat ein Login-Cookie und kommt
durch. Der Computer wird in einem isolierten Browser-Frame angezeigt. Seine Anfragen können **ohne dieses äußere
Cookie** ankommen. Gehen diese Anfragen an Google, entsteht eine Login-Weiterleitung, wo die App einen Bildschirm oder
einen WebSocket erwartet hat. Längeres Warten behebt diese Weiterleitung nicht.

Wie kann eine Bildschirm-Anfrage ohne dieses Cookie beweisen, dass sie darf? PaiBot gibt schon eine kurzlebige,
verschlüsselte URL aus, nachdem es die App-Sitzung geprüft hat. Die URL trägt die Erlaubnis für einen bestimmten
Bildschirm: eine **Bearer-Capability**. Wer sie hat, kann diese Erlaubnis nutzen, bis sie abläuft oder ungültig wird.
Web-Proxy und API prüfen sie, auch die aktuelle Generation von Computer und Sitzung, den Lebenszyklus und die Lease für
die Steuerung.

Lass den äußeren Login auf normalen Seiten und API-Anfragen. Leite **nur** `/novnc/session/*` direkt an den Web-Proxy
von PaiBot, damit PaiBot seine eigene Capability prüfen kann. Halte `SCREEN_PROXY_SECRET` in API und Web gleich und
getrennt vom Auth-Geheimnis der App. Lockere weder das Frame-Sandboxing noch `X-Frame-Options`.

Das [Caddy-Beispiel](../examples/kubernetes/Caddyfile.edge.example) nutzt drei sich ausschließende
[`handle`-Routen](https://caddyserver.com/docs/caddyfile/directives/handle): Bildschirm, optionaler nativer Schlüssel
(siehe den Abschnitt zu nativen Clients unten) und Standard-Login. Richte ein:

- `PAIBOT_PRIVATE_UPSTREAM`: deinen Ingress, den nur die Edge erreicht, mit Port.
- `PAIBOT_AUTH_UPSTREAM`: deinen lokalen oauth2-proxy, der an denselben Ingress weiterleitet.
- `PAIBOT_NATIVE_ACCESS_KEY`: optionaler eigener nativer Schlüssel, siehe unten.
- `PAIBOT_PUBLIC_HOST`: die öffentliche Domain, zum Beispiel `app.example.com`.

Setze diese Werte in der Prozessumgebung von Caddy. Der Matcher erhält den vollen Pfad. Caddys
[Reverse Proxy unterstützt WebSockets](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy). Erweitere die
Ausnahme nicht auf `/novnc/*`, `/api/*` oder einen ganzen Hostnamen. Sie umgeht nur die **Prüfung des äußeren
Cookies**, nicht die Bildschirm-Berechtigung von PaiBot. Halte alle Bildschirm-URLs aus Zugriffslogs, Analysen,
Fehlerberichten und geteilten Screenshots heraus, auf jeder Proxy-Ebene. Das Beispiel setzt `no-store` und
`no-referrer` und schaltet kein Zugriffslog ein. Passe auch vorhandene globale Log- oder CDN-Regeln an. Stoppe den
Computer, um eine durchgesickerte Capability ungültig zu machen. Abmelden bei Google allein widerruft keine schon
ausgegebene.

Für ein optionales Google-Gate folge der
[Einrichtung des Google-Anbieters in oauth2-proxy](https://oauth2-proxy.github.io/oauth2-proxy/configuration/providers/google/):

1. Lege einen Google-OAuth-Client vom Typ **Web application** an. Trage den genauen Callback
   `https://app.example.com/oauth2/callback` mit deiner Domain ein. Richte den Zustimmungsbildschirm ein und füge
   während des Testens dein eigenes Konto als Testnutzer hinzu.
2. Gib Client-ID und Geheimnis an **oauth2-proxy**, nicht an die OIDC-Einstellungen der PaiBot-App. Nutze dort den
   Google-Anbieter, eine HTTPS-Weiterleitungs-URL, sichere Cookies, den Reverse-Proxy-Modus und ein getrennt
   erzeugtes Cookie-Geheimnis. Binde ihn privat und setze seinen Upstream auf deinen Ingress, den nur die Edge
   erreicht.
3. Setze `authenticated_emails_file` auf eine private Datei, die nur deine vollständige E-Mail-Adresse enthält.
   Richte nicht zusätzlich Platzhalter oder Freigaben für ganze Domains ein: Sie können den Zugang erweitern. Eine
   Liste von Google-Testnutzern ersetzt die Erlaubnisliste des Proxys nicht.
4. Teste dein erlaubtes Konto, ein anderes Konto und einen abgemeldeten Browser. Das erlaubte Konto soll beim
   PaiBot-eigenen Login ankommen. Nutze dort `OWNER_EMAIL` und das gespeicherte `OWNER_PASSWORD`. Der äußere
   Google-Login erstellt keine PaiBot-Sitzung.

### Die Mobile-App über dasselbe Gate verbinden

Ein Browser kann die Login-Seite von Google durchlaufen. Die native App schickt stattdessen eine Server-Prüfung an
`/rpc/health` und erwartet JSON. Eine Weiterleitung zu Google ist nicht diese Antwort, auch wenn Safari auf demselben
Handy schon angemeldet ist.

Die App hat schon **Server → Header** für die Zugangsdaten eines Zugriffs-Proxys. Gib diesem Gerät einen eigenen
Zugangsschlüssel und lass die Konto-Anmeldung von PaiBot dahinter. Im Caddy-Beispiel verlangt die optionale Route
`@native` **beides**: einen passenden `X-Access-Key` und einen Pfad unter `/api/*` oder `/rpc/*`. Fehlende oder falsche
Schlüssel gehen weiter durch das Google-Gate. Ein nicht gesetzter oder fehlerhafter Schlüssel in der Konfiguration
lässt diese Route aus.

Lokale Computer werden hinter diesem optionalen Gate nicht unterstützt: Ihr Verbindungs-Client öffnet
`/api/devices/connect` nur mit einem Bearer-Token des Kontos, kann `X-Access-Key` nicht senden und lehnt die
Login-Weiterleitung des Gates ab. Nutze die Kubernetes-Computer, die diese Anleitung einrichtet.

In dieser Konfiguration unterstützt das Gate keine nativen Passkeys und keine App-Links: Die Prüfer der Plattformen
können sich nicht anmelden, um `/.well-known/apple-app-site-association` oder `/.well-known/assetlinks.json` zu laden.
Nutze die Anmeldung mit Kontopasswort. Für diese Funktionen brauchst du die Zuordnung auf dem Server und öffentlichen
Zugriff auf genau diese Dateien.

Erzeuge mit deinem Geheimnis-Manager 32 Zufallsbytes als 64 kleine Hex-Zeichen (oder mit
`python3 -c 'import secrets; print(secrets.token_hex(32))'` in einem privaten Terminal). Speichere den Wert sicher als
`PAIBOT_NATIVE_ACCESS_KEY` in der **Prozessumgebung von Caddy** und prüfe und lade Caddy dann neu. Bei Containern
musst du den Caddy-Container nach einer Änderung an einer env-Datei meist neu erstellen, damit seine Prozessumgebung
sich ändert. Ein Neuladen der Konfiguration im Prozess allein übernimmt keine geänderte externe env-Datei. Plane die
Unterbrechung der Verbindung ein. Verwende nie `SCREEN_PROXY_SECRET`, das Auth-Geheimnis der App oder Zugangsdaten
eines privaten Origins wieder.

Gib auf dem Handy den HTTPS-Origin des Servers ein, füge als **Header-Name** `X-Access-Key` hinzu, trag den erzeugten
Wert als **Header-Wert** ein und speichere. Melde dich mit dem vorhandenen PaiBot-Konto an. Die App speichert
eingerichtete Header sicher, beschränkt sie auf diesen Server und lehnt Weiterleitungen bei Anfragen ab, die sie
tragen. Die Edge entfernt diesen Schlüssel vor dem Weiterleiten. PaiBot prüft weiterhin die getrennte App-Sitzung und
die Berechtigungen. Nutze keinen Namen `X-PaiBot-*`: Der Client reserviert diese Header für die App.

Prüfe vier verschiedene Ergebnisse: kein Schlüssel → Google-Gate; falscher Schlüssel → Google-Gate; richtiger
Schlüssel → JSON-Antwort der Gesundheitsprüfung; richtiger Schlüssel ohne App-Sitzung → geschützte RPC abgelehnt.
Teste dann die native Anmeldung und den Desktop-Bildschirm auf dem echten Handy. Eine erfolgreiche Server-Prüfung
allein beweist nicht den ganzen mobilen Ablauf.

Behandle den Zugangsschlüssel wie ein Passwort. Halte ihn aus Logs und Screenshots heraus und gib ihn über einen
privaten Passwort-Manager weiter. Dieses Beispiel hat einen einzigen nativen Schlüssel. Für mehrere Geräte nutze in
deinem Zugriffs-Proxy getrennte Zugangsdaten, die sich einzeln widerrufen lassen. Zum Widerrufen entferne oder
tausche den Schlüssel in der tatsächlichen Prozessumgebung von Caddy und wende die Konfiguration an. Widerrufe dann
auch die PaiBot-Sitzung des Geräts. Ein Abmelden bei Google im Browser widerruft diese unabhängigen Zugangsdaten des
Geräts nicht.

Externe Webhooks und andere Integrationen brauchen ihren eigenen Anmeldeentwurf. Füge keine breiten
API-Ausnahmen ohne Anmeldung hinzu. Natives SSO der App ist eine eigene Option unter
[Anmeldung und Konten](./self-host-accounts.md).

## Die Grenze finden, an der es hakt, bevor du eine Einstellung änderst

| Was du siehst                                                  | Was du prüfst                                                                   | Was du als Nächstes tust                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Computer-Pod ist Pending                                       | `kubectl -n paibot-sandboxes get pods` und Pod-Ereignisse                       | Prüfe Image-Pulls, Quote, Scheduling und Platte. Warte, solange es vorangeht.                                                |
| Kein Computer-Pod erscheint                                    | Logs von API und Worker und Admission-Ereignisse                                | Prüfe das begrenzte RBAC, die Richtlinie für den API-Endpunkt und die Image-Admission-Regel. Gib der App kein Cluster-Admin. |
| Pod läuft, aber kein interner Bildschirm                       | Pod-Logs, Ports 6080 und 6100–6199, Egress-Richtlinie von Web                   | Prüfe den Start des Gateways und die Erreichbarkeit über Namespaces hinweg. Pod Running allein reicht nicht.                 |
| Interner Bildschirm geht, öffentlicher leitet zu Google weiter | Netzwerk-Tab des Browsers, ohne die Capability-URL zu teilen                    | Korrigiere nur die Edge-Route für `/novnc/session/*`.                                                                        |
| Öffentlicher Bildschirm bekommt 403                            | Gleiche Geheimnisse in API und Web, Ablauf des Tokens, Generation des Computers | Öffne Computer neu für eine frische URL. Lass die Berechtigungsprüfungen an.                                                 |
| Seite lädt, Bildschirm friert ein                              | WebSocket-Anfrage und Timeouts der Edge                                         | Bestätige, dass das Upgrade weitergeleitet wird und eine berechtigte Live-Sitzung eine Antwort 101 bekommt.                  |
| Dateien verschwinden nach plötzlichem Verlust des Pods         | Gespeicherter Arbeitsbereich oder Checkpoint und Backups                        | Stelle das zuletzt gespeicherte Home-Verzeichnis wieder her. Änderungen seitdem können verloren sein.                        |

Bevor du das Deployment für bereit erklärst, nutze einen echten Browser, der am öffentlichen Origin bei PaiBot
angemeldet ist: Öffne Computer, sieh dir den Desktop an, übernimm die Kontrolle, tippe und verbinde dich dann neu. Ein
künstlicher iframe auf einem fremden Origin ist kein gleichwertiger Test der Frame-Richtlinie. Abgemeldet sollten `/`,
`/api/...` und `/novnc/` weiterhin am äußeren Gate landen. Ein `/novnc/session/view/not-a-token/vnc.html` ohne Cookie
muss geschlossen fehlschlagen (403) und darf nie einen Bildschirm zeigen. Prüfe auch, dass sich eine gestoppte oder
abgelaufene Sitzung nicht wieder nutzen lässt. Zeichne keine echten Tokens auf.

## Den Computer des Bots in seiner Grenze halten

Das Beispiel erlaubt API und Worker, Pods nur in `paibot-sandboxes` zu erstellen, abzurufen und zu löschen und dort
Befehle auszuführen. Eine eigene Admission-Richtlinie begrenzt, was diese Zugangsdaten erstellen können: das
festgelegte Computer-Image, keine Host-Mounts, keine zusätzlichen Container, kein Service-Account-Token und keine
Umgebungsvariablen aus Secrets. Kustomize rendert das erlaubte Image aus derselben Einstellung `paibot-config`, die API
und Worker nutzen. Die Admission braucht keine Parameter-Abfrage aus einer ConfigMap zur Laufzeit und keine
zusätzlichen ConfigMap-Rechte für den Computer-Controller. Wende die gerenderte Installation an, nicht die
eigenständige Richtlinien-Vorlage. Die Quote für zwei Computer und die Grenzen deckeln die Kapazität. Eine Grenze pro
Nutzer allein würde nicht alle Nutzer zusammen deckeln.

Die NetworkPolicy erlaubt Computern DNS und öffentliches HTTP(S) und sperrt in dieser Erlaubnisregel private
IPv4-Bereiche. Sie erlaubt keine ausgehenden IPv6-Verbindungen. **Verkehr zum eigenen Knoten und Zugriff auf
Metadaten brauchen zusätzlich Kontrollen auf Host- oder CNI-Ebene**: Eine Kubernetes-Richtlinie allein ist keine
allgemeine Host-Firewall. Prüfe von einem echten Computer aus, dass gewünschte Websites funktionieren, während SSH des
Knotens, Cluster-API, Datenbanken, private Netze und Metadaten-Endpunkte nicht erreichbar sind. DNS-Anfragen und
öffentliche Ziele bleiben möglich. Das ist keine Richtlinie gegen Datenabfluss. Beschränke ausgehende Verbindungen
weiter, wie es dein Bedrohungsmodell verlangt.

Das sind gewöhnliche Container, die sich den Kernel des Hosts teilen. Für stärkere Trennung installiere und teste
zuerst eine Sandbox-Laufzeit und setze dann `KUBERNETES_SANDBOX_RUNTIME_CLASS_NAME`. Einen Namen zu setzen,
installiert keine Laufzeit.

Dieses Rezept nutzt **Checkpoints** der gespeicherten Home-Verzeichnisse: Dateien werden beim Start in den Computer
kopiert und beim geordneten Stoppen zurückgespeichert. Ein Pod ist wegwerfbar. Nicht gespeicherte Änderungen
überstehen einen Absturz vielleicht nicht. Die Admission-Regel ohne Volumes lehnt den optionalen Modus mit gemountetem
Home-Verzeichnis absichtlich ab. Setze `KUBERNETES_SANDBOX_HOME_CLAIM` nicht, ohne die Grenzen von Namespace, Volume
und Admission zusammen neu zu entwerfen.

## Konfiguration ändern und überlegt wiederherstellen

ConfigMaps und Secrets haben hier feste Namen. Sie zu aktualisieren, ändert nicht die Umgebung eines laufenden
Prozesses: Wende die Grundlagen-Phase an und starte dann die betroffenen Deployments neu. Stoppe Computer vorher
sauber, wenn du Computer-Einstellungen änderst. Ein vorhandener Pod behält das Image und die Grenzen aus der Zeit
seiner Erstellung.

Eine Migration kann fertig werden, während eine neue App-Version nicht startet. Die Datenbank hat die neue Migration
gesehen, aber die alte App braucht vielleicht noch die Spalte, die sie entfernen will. Der nächste Versuch muss also
die **zuletzt vollständig ausgerollte Version** kennen, nicht nur, welche Migrationen gelaufen sind.

Der Migrations-Job liest `PAIBOT_DEPLOYED_MIGRATIONS` immer aus der eigenen ConfigMap `paibot-migration-state`, die
aus `migration.env` erzeugt wird. Der anfangs leere Wert ist ausdrücklich so gewollt: Bei einer nicht leeren
Datenbank hält er verschobene Löschungen vorsichtshalber zurück. Fehlen ConfigMap oder Schlüssel, bricht der Job ab,
statt die Schutzmaßnahme wegzulassen. Ersetze diese Datei nicht bei jedem Update durch das leere Beispiel.

Halte nach der ersten Installation und nach jedem **vollständig geprüften** Update, bei dem alle alten API- und
Worker-Instanzen gestoppt sind, den Bestand der laufenden Version fest:

```sh
# Run in docs/examples/kubernetes. Keep the previous file with the release backup.
python3 - <<'PYTHON'
from pathlib import Path
import subprocess
script = ('const fs=require("node:fs");'
          'process.stdout.write(fs.readdirSync("/app/packages/db/prisma/migrations",'
          '{withFileTypes:true}).filter(e=>e.isDirectory())'
          '.map(e=>e.name).sort().join(","))')
inventory = subprocess.check_output([
    "kubectl", "-n", "paibot", "exec", "deployment/paibot-api", "--", "node", "-e", script
], text=True).strip()
if not inventory or "\n" in inventory:
    raise SystemExit("No valid deployed inventory; existing migration.env was preserved")
Path("migration.env.next").write_text("PAIBOT_DEPLOYED_MIGRATIONS=" + inventory + "\n")
Path("migration.env.next").replace("migration.env")
PYTHON
```

Schreib diesen Bestand nicht nach einer reinen Migration oder einem fehlgeschlagenen Rollout fort. Wende vor der
nächsten Migration die Grundlagen-Phase an, um den gespeicherten Bestand zu laden, und erstelle dann den
Migrations-Job neu. Rollst du App-Images zurück, stelle auch den Bestand wieder her, der zu dieser Version gehört. Ist
der Bestand verloren, nutze einen ausdrücklich leeren Wert, bis die aktive Version feststeht. Entferne die Variable nie
als Abkürzung.

Sichere vor einem Update zuerst PostgreSQL, das Daten-PVC und die Schlüssel für die Verschlüsselung und teste eine
Wiederherstellung. Lass laufende Worker-Jobs auslaufen, bevor du den Worker ersetzt, wie unter
[Aktualisieren](./self-host-upgrading.md) beschrieben. Kopiere vor dem Ändern der festgelegten Images das
`KUBERNETES_SANDBOX_COMPUTER_IMAGE` der laufenden Version nach `PREVIOUS_COMPUTER_IMAGE` in `installation.env`. Die
Admission erlaubt dann während Migration und Rollout beide Versionen, auch wenn eine davon fehlschlägt. Lass den Wert
bei der ersten Installation leer. Behalte den vorherigen Digest, bis alte API und alter Worker gestoppt sind und das
Zeitfenster für ein Zurückrollen vorbei ist. Leere ihn dann und wende die Grundlagen-Phase erneut an. Beim
Zurückrollen behalte beide Digests, während du die alte App-Konfiguration wiederherstellst, damit jede der laufenden
Versionen weiterhin Computer starten kann.

Aktualisiere die festgelegten Images. Sichere im Beispielverzeichnis nach dem Anwenden der Grundlagen-Phase die Logs
des beendeten Migrations-Jobs und entferne diesen Job, bevor du seinen Ersatz erstellst:

Bei einem fehlgeschlagenen Job sichere zuerst seine Logs und prüfe die Ursache und den Migrationsstand von Prisma.
Gibt es einen unfertigen Migrationseintrag, repariere die teilweisen Änderungen oder mach sie rückgängig und nutze dann
Prisma `migrate resolve --rolled-back <migration-name>`, bevor du es erneut versuchst. Hast du die Migration von Hand
abgeschlossen, prüfe sie und markiere sie stattdessen mit `--applied` als erledigt. Bei Fehlern, bevor eine Migration
eingetragen wurde, musst du nur die eigentliche Ursache beheben. Lösche nach der Wiederherstellung von Hand nur den
beendeten fehlgeschlagenen Job und wende die Migrations-Phase erneut an. Lösche nie einen laufenden Job. Einen Job zu
löschen, erledigt keine Migrationseinträge in der Datenbank.

```sh
(
  set -eu
  # Proceed only when the Job is terminal; never delete a running Job.
  complete=$(kubectl -n paibot get job paibot-migrate -o jsonpath='{.status.conditions[?(@.type=="Complete")].status}')
  case "$complete" in
    True) ;;
    *) echo "Stop: inspect and recover the migration before replacing this Job."; exit 1 ;;
  esac
  kubectl -n paibot logs job/paibot-migrate > migration-previous.log
  kubectl -n paibot delete job paibot-migrate
  kubectl apply -k . -l paibot.example/phase=migrate
  kubectl -n paibot wait --for=condition=complete job/paibot-migrate --timeout=300s
)
```

Rolle die App erst aus, wenn der Ersatz erfolgreich war. Jobs haben unveränderliche Pod-Vorlagen. Einen alten,
abgeschlossenen Job erneut anzuwenden, ist kein neuer Migrationslauf. Bootstrap ist für die erste Kontoanlage da,
nicht zum Wechseln von Passwörtern.

Bewahre das vorherige Image, die vorherige Konfiguration und das Backup zusammen auf. Ein Zurückrollen der App setzt
voraus, dass die Datenbank passt. Nur ein altes Image wiederherzustellen, macht keine Schemaänderung rückgängig. Lösche
nie Namespace oder PVC, um es erneut zu versuchen. Siehe [Backup und Wiederherstellung](./self-host-backups.md) für die
Grenze der Datenwiederherstellung.

Wenn die App öffnet, der Bildschirm aber nicht, hast du jetzt drei Dinge, die du der Reihe nach prüfst: ob der
Computer gestartet ist, ob Web ihn erreicht und ob die Edge seine Capability bis zu PaiBot durchgelassen hat. Jedes
davon hat seine eigene Konfiguration und seine eigenen Belege.
