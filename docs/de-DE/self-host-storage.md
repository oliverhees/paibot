<!-- Übersetzt aus docs/self-host-storage.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Speicher und Verschlüsselung

[English](../self-host-storage.md)

Lege fest, wo Dateien und die Home-Verzeichnisse der Bots liegen, wie Inhalte im Ruhezustand verschlüsselt werden und
wie groß Uploads sein dürfen.

## Datenverzeichnis

`DATA_DIR` (`/data` in den Compose-Dateien, `./data` in einem Source-Checkout) enthält hochgeladene und erzeugte
Dateien, die Home-Verzeichnisse der Bots und Caches. Standardmäßig müssen API und Worker es teilen, und es muss
erhalten bleiben. Home-Verzeichnisse und neue Artefakte können stattdessen im
[Objektspeicher](#home-verzeichnisse-der-bots-im-objektspeicher) liegen.

**Mit Objektspeicher ab dem ersten Start** muss nichts unter `DATA_DIR` geteilt werden oder einen Neustart
überstehen. Jede Replik von API und Worker kann also ihr eigenes Arbeitsverzeichnis nutzen (zum Beispiel ein
`emptyDir` eines Pods). Ausnahme sind Docker-Computer, beschrieben unter der Tabelle:

| Pfad                                           | Was er mit Objektspeicher enthält                                                                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `homes/`, `home-revisions/`, `home-downloads/` | Einen Cache der Home-Verzeichnisse. Er wird neu heruntergeladen, wenn er fehlt oder älter als der Bucket ist.                                                                  |
| `staging/`                                     | Arbeitsplatz für Sicherungen, wird beim Start geleert. Er braucht freien Platz für das größte Home-Verzeichnis, das gesichert werden soll.                                     |
| `mcp-packages/`                                | Pakete, die jeder Prozess bei der ersten Nutzung installiert. Setze `MCP_PACKAGES_DIR`, um sie woanders abzulegen.                                                             |
| `artifacts/`, `push-tokens/`                   | Nichts Neues. Nur eine Installation, die ohne Objektspeicher gestartet ist, hat hier Dateien; siehe [Migration auf gemeinsamen Speicher](#migration-auf-gemeinsamen-speicher). |
| `pi-sessions/`                                 | Nur mit `PI_SESSION_RECORDING=true`. Jeder Prozess behält seine eigenen Dateien. Lass es also aus oder teile das Verzeichnis.                                                  |

Docker-Computer binden ihr zwischengespeichertes Home-Verzeichnis direkt aus `DATA_DIR/homes` des Docker-Hosts ein.
API und Worker, die sie starten, brauchen dieses Verzeichnis also auf demselben Host. Entfernte Computer-Anbieter,
auch Kubernetes mit gesetztem `OBJECT_STORAGE_BUCKET`, kopieren den Arbeitsbereich über den Server und brauchen kein
gemeinsames Verzeichnis.

## Inhaltsverschlüsselung

PaiBot verschlüsselt Chatnachrichten, Thread-Ereignisse, verdichtete Verlaufszusammenfassungen, Gedächtnisdokumente
und ihre Revisionen sowie hochgeladene oder erzeugte Dateien, bevor sie PostgreSQL oder `DATA_DIR` erreichen. Namen,
IDs, Zeitstempel und andere Metadaten bleiben lesbar. Zugangsdaten sind immer verschlüsselt, egal was diese
Einstellung sagt. Details und das Bedrohungsmodell stehen unter
[Verschlüsselung der Inhalte](./content-encryption.md).

**Der Schlüssel.** Inhalte werden mit Schlüsseln verschlüsselt, die aus `ENCRYPTION_KEY` (und
`ENCRYPTION_MASTER_KEYS`, falls gesetzt) abgeleitet sind. Ohne sie kann niemand ein Backup der Datenbank und von
`DATA_DIR` lesen, weder du noch jemand anderes. `install-images.sh` sagt das einmal, wenn es den Schlüssel erzeugt:

```text
Back up ENCRYPTION_KEY from /path/to/paibot/.env. Encrypted content cannot be recovered without it.
```

Den Schlüssel selbst gibt es nie aus. Bewahre eine Kopie an einem anderen Ort auf als auf dem Server und in seinen
Backups.

**Der Schalter.** `CONTENT_ENCRYPTION=on|off` in `.env`:

| Installation                                                                 | Nicht gesetzt bedeutet                                           |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Compose-Dateien, veröffentlichte Images                                      | `on`                                                             |
| Desktop-App, **Dieser Computer**                                             | `off` (die Festplattenverschlüsselung des Computers deckt es ab) |
| Source-Checkout mit `NODE_ENV=development` oder `PAIBOT_ALLOW_DEV_SECRETS=1` | `off`                                                            |

Mit `off` werden neue Inhalte und Dateien lesbar gespeichert. Du kannst deine eigene Datenbank dann direkt abfragen,
und ein verlorener Schlüssel kann sie nicht unlesbar machen. Früher verschlüsselte Inhalte lassen sich mit dem
Schlüssel weiter lesen. Ausschalten macht also nie Daten unlesbar. Um auch sie umzuwandeln, führe
`content-encryption decrypt` aus. Jeder andere Wert stoppt API und Worker beim Start.

Um später einzuschalten, setze `CONTENT_ENCRYPTION=on`, starte neu und verschlüssele dann, was gespeichert wurde,
während es aus war. Aus dem Ordner der veröffentlichten Images (andere Stacks nutzen ihre eigene Compose-Datei):

```bash
docker compose -f docker-compose.images.yml exec api pnpm --filter @paibot/api content-encryption migrate
docker compose -f docker-compose.images.yml exec api pnpm --filter @paibot/api content-encryption status
```

Die Suche funktioniert in beiden Modi und auch, solange Zeilen gemischt sind.

**Deine Daten lesen.** `content-encryption export` schreibt entschlüsselte Threads, Nachrichten, Gedächtnisdokumente
und Revisionen als JSON-Zeilen. Standardmäßig liest es die ganze Datenbank. Grenze es mit `--space <id>`,
`--thread <id>` oder `--bot <id>` ein. Es liest nur.

```bash
docker compose -f docker-compose.images.yml exec -T api \
  pnpm -s --filter @paibot/api content-encryption export --bot <bot id> > paibot-export.jsonl
```

Der Export ist Klartext: Bewahre ihn so auf wie die Datenbank selbst. Dateien sind nicht enthalten. Nutze
`content-encryption decrypt`, um sie auf der Platte lesbar zu machen.

Neue Zugangsdaten nutzen versioniertes AES-GCM mit einem Salt je Datensatz und an die Zeile gebundenen AAD. Älterer
Chiffretext bleibt lesbar.

## Home-Verzeichnisse der Bots im Objektspeicher

Jeder Bot-Computer hat ein Home-Verzeichnis: seine Dateien, angemeldeten Browserprofile und CLI-Tokens.
Standardmäßig liegen die Home-Verzeichnisse unter `DATA_DIR/homes` auf dem Server. Setze `OBJECT_STORAGE_BUCKET`, um
sie stattdessen in einem beliebigen S3-kompatiblen Bucket oder einem Container von Azure Blob Storage zu halten. Dann
ist `DATA_DIR` nur noch ein Cache, und die Hosts von API und Worker brauchen für die Home-Verzeichnisse keine
gemeinsame Platte mehr. Lass es leer, um die Home-Verzeichnisse wie bisher auf der lokalen Platte zu behalten.
Dieselbe Verbindung speichert auch neue Artefakte; wie du vorhandene Dateien und Push-Registrierungen migrierst,
steht unter [Migration auf gemeinsamen Speicher](#migration-auf-gemeinsamen-speicher).

```env
OBJECT_STORAGE_BUCKET=paibot-homes
OBJECT_STORAGE_ENDPOINT=https://storage.example.com
OBJECT_STORAGE_REGION=us-east-1
OBJECT_STORAGE_ACCESS_KEY_ID=replace-me
OBJECT_STORAGE_SECRET_ACCESS_KEY=replace-me
# Optional: s3 (Standard) oder azure-blob, siehe unten.
OBJECT_STORAGE_PROTOCOL=s3
# Optional: ein Schlüsselpräfix, wenn der Bucket noch anderes enthält.
OBJECT_STORAGE_PREFIX=
# Optional: true für Dienste, die Buckets im Pfad statt im Hostnamen ansprechen.
OBJECT_STORAGE_PATH_STYLE=false
```

**Azure Blob Storage.** Azure Blob ist nicht S3-kompatibel und hat deshalb ein eigenes Backend. Setze
`OBJECT_STORAGE_PROTOCOL=azure-blob` und nutze dieselben Einstellungen: Der Bucket ist der Name des Containers, die
Access Key ID ist der Name des Speicherkontos, und der Secret Access Key ist einer der Zugriffsschlüssel des Kontos.
`OBJECT_STORAGE_ENDPOINT` ist optional und ist die URL des Kontos, zum Beispiel
`http://127.0.0.1:10000/devstoreaccount1` für einen lokalen Emulator oder die URL des Kontos in einer souveränen
Cloud. Standard ist `https://<account>.blob.core.windows.net`. `OBJECT_STORAGE_REGION` und
`OBJECT_STORAGE_PATH_STYLE` gelten hier nicht. Der Container muss schon existieren. Für die Hinweise zu Versionierung
und Lebenszyklus weiter unten nutze die Blob-Versionierung und die Lebenszyklusverwaltung des Kontos.

```env
OBJECT_STORAGE_PROTOCOL=azure-blob
OBJECT_STORAGE_BUCKET=paibot-homes
OBJECT_STORAGE_ACCESS_KEY_ID=mystorageaccount
OBJECT_STORAGE_SECRET_ACCESS_KEY=replace-me
```

**Entra ID statt des Kontoschlüssels.** `OBJECT_STORAGE_AUTH` wählt, wie sich das Backend anmeldet. So muss kein
Kontoschlüssel in der Konfiguration stehen. Die Access Key ID behält bei jeder Art ihre Bedeutung: Sie ist der Name
des Speicherkontos. Jede Art bringt ihre eigenen Einstellungen mit:

| `OBJECT_STORAGE_AUTH`    | Einstellungen                                                                                                                    | Nutzung                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| nicht gesetzt (Standard) | `OBJECT_STORAGE_SECRET_ACCESS_KEY` (der Kontoschlüssel)                                                                          | der Kontoschlüssel, wie oben                                               |
| `client-secret`          | `OBJECT_STORAGE_TENANT`, `OBJECT_STORAGE_CLIENT_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY` (das Client-Secret)                      | ein Service Principal mit Secret                                           |
| `client-certificate`     | `OBJECT_STORAGE_TENANT`, `OBJECT_STORAGE_CLIENT_ID`, `OBJECT_STORAGE_CERTIFICATE` (Pfad zu einem PEM-Bundle oder das PEM selbst) | ein Service Principal mit Zertifikat                                       |
| `federated-identity`     | `OBJECT_STORAGE_TENANT`, `OBJECT_STORAGE_CLIENT_ID`, `OBJECT_STORAGE_FEDERATED_TOKEN_FILE`                                       | Workload Identity Federation, etwa ein Token eines Kubernetes-Dienstkontos |
| `managed-identity`       | `OBJECT_STORAGE_CLIENT_ID` optional (vom Nutzer zugewiesen)                                                                      | eine Managed Identity auf dem Host                                         |

```env
OBJECT_STORAGE_PROTOCOL=azure-blob
OBJECT_STORAGE_BUCKET=paibot-homes
OBJECT_STORAGE_ACCESS_KEY_ID=mystorageaccount
OBJECT_STORAGE_AUTH=client-secret
OBJECT_STORAGE_TENANT=00000000-0000-0000-0000-000000000000
OBJECT_STORAGE_CLIENT_ID=11111111-1111-1111-1111-111111111111
OBJECT_STORAGE_SECRET_ACCESS_KEY=replace-me
```

Egal welche Identität: Gib ihr die Rolle **Storage Blob Data Contributor** auf dem Speicherkonto (oder eine engere
eigene Rolle mit denselben Datenaktionen). Entra-ID-Tokens laufen nur über TLS. Diese Arten brauchen also einen
`https`-Endpunkt oder die Standard-URL des Kontos. Ein Emulator-Endpunkt mit reinem `http` funktioniert weiter mit
dem Kontoschlüssel. Eine Zertifikats- oder Token-Datei wird beim Start des Servers gelesen. Unter Compose muss sie
also in die Container eingebunden und mit ihrem Pfad im Container angegeben werden.

Nur API und Worker lesen diese Einstellungen. Bot-Computer bekommen nie die Zugangsdaten oder Links auf
gespeicherte Objekte. Dateien erreichen sie wie bisher über den Server. Die Einstellungen gelten für jeden Anbieter,
auch für Docker-Computer, die weiter ihr zwischengespeichertes Home-Verzeichnis einbinden.

**Verschlüsselung.** Home-Verzeichnisse werden vor dem Upload auf dem Server verschlüsselt, egal was
`CONTENT_ENCRYPTION` sagt. Der Bucket enthält immer nur Chiffretext. Jedes Home-Verzeichnis hat einen eigenen
zufälligen Datenschlüssel. Er liegt in der Datenbankzeile des Computers und ist mit dem Inhaltsschlüssel seines
Spaces umhüllt (siehe [Verschlüsselung der Inhalte](./content-encryption.md)). Jede gespeicherte Revision ist ein
Objekt, versiegelt in authentifizierten Segmenten, die an dieses Home-Verzeichnis und diese Revision gebunden sind.
Ein verändertes, gekürztes oder vertauschtes Objekt lässt sich also nicht wiederherstellen, statt die falschen
Dateien wiederherzustellen. Objektschlüssel sind zufällige IDs (`homes/<id>/<revision>`), die keinen Bot, keine
Person und keinen Space nennen. Sichere Datenbank und Verschlüsselungsschlüssel wie bisher: Ohne sie lässt sich der
Bucket nicht lesen.

**Der Bucket.** Nutze einen privaten Bucket, oder ein Präfix davon, nur für dieses Deployment: Der Worker löscht
Objekte unter `homes/`, die keinem Home-Verzeichnis in dieser Datenbank gehören. Sperre den öffentlichen Zugriff. Die
Zugangsdaten müssen darin Objekte lesen, schreiben, auflisten und löschen können, und nichts sonst. Schalte die
Versionierung des Buckets ein, mit einer Lebenszyklusregel, die ältere Versionen nach deinem Backup-Zeitraum
ablaufen lässt. So lässt sich ein versehentliches Löschen rückgängig machen. `scripts/backup.sh` kopiert den Bucket
nicht. Sein Backup ist die Versionierung oder die eigene Replikation des Dienstes.

**Was gespeichert wird.** Jede Sicherung lädt das ganze Home-Verzeichnis als ein Objekt hoch (bei großen
Home-Verzeichnissen in Teilen von bis zu 16 MiB) und löscht dann das vorherige. Ein Home-Verzeichnis kostet also
etwa ein Objekt, egal wie viele Dateien es hat. Home-Verzeichnisse werden wie bisher gesichert, wenn ein Lauf endet
oder fehlschlägt, bevor ein Computer stoppt und bevor er schläft.

**Löschen.** Wird ein Bot mit eigenem Computer oder ein Space gelöscht (auch die persönlichen Spaces, die mit einem
Konto entfernt werden), wird der Schlüssel jedes Home-Verzeichnisses mit der Zeile seines Computers gelöscht. Die
gespeicherten Objekte sind damit sofort unlesbar. Der Worker löscht diese Objekte innerhalb einer Stunde, zusammen
mit jeder Revision, die eine unterbrochene Sicherung zurückgelassen hat.

**Der Cache.** `DATA_DIR/homes` enthält eine Kopie der Home-Verzeichnisse, die gerade genutzt werden. Eine Kopie,
deren Revision zum Bucket passt, wird neu heruntergeladen, sobald sie fehlt. Du kannst sie also entfernen.
Docker-Computer arbeiten bis zu ihrer nächsten Sicherung direkt in ihrer Kopie. Entferne die Kopie eines
Docker-Computers deshalb nur, wenn er gestoppt ist. Entfernte Computer sichern direkt aus ihren Dateien in den
Bucket. Der Worker entfernt ihre Kopien, wenn sie eine Stunde lang nicht gelesen wurden. Home-Verzeichnisse, die nie
in den Bucket gesichert wurden, behalten ihre einzige Kopie.

**Große Home-Verzeichnisse sichern.** Eine Sicherung streamt Dateien durch `DATA_DIR/staging` auf dem Datenvolume.
Der Speicherbedarf wächst also nicht mit der Größe von Dateien oder Home-Verzeichnis. Ein Computer mit mehr als 5 GiB
(Standard, siehe unten) oder einer Million Dateien oder mit mehr, als auf dem Volume frei ist, wird nicht gesichert
und läuft ungesichert weiter. Eine Systemnotiz im Thread jedes Bots bittet dich, große oder unnötige Dateien zu
entfernen. Der Worker loggt außerdem `computer.sleep_deferred` mit dem Grund `too_large` oder `too_many_files`.
Sicherungen lassen wiederherstellbare Caches, Abhängigkeiten (`node_modules` und `.venv`), Build-Ausgaben (`.next`
und `.turbo`), Logs und Core-Dump-Dateien weg. Diese Dateien bleiben auf dem laufenden Computer, fehlen aber nach
einer frischen Wiederherstellung. Docker, Kubernetes und Railway legen Tool-Caches unter `/tmp/paibot-cache` ab,
außerhalb des gesicherten Home-Verzeichnisses. Was ein abgebrochener Prozess in `staging` zurücklässt, wird beim
Start und vom Worker innerhalb von Minuten entfernt.

`WORKSPACE_SAVE_MAX_GB` setzt die Größengrenze in GiB. Standard ist `5`. Erlaubt ist eine positive Zahl bis `100`,
etwa `20` oder `0.5`. `0`, negative, nicht numerische und größere Werte stoppen API und Worker beim Start. 100 GiB ist
das Größte, aus dem ein gesichertes Home-Verzeichnis wiederhergestellt werden kann. Die Grenze für Dateien bleibt
eine Million. Setze den Wert in `.env` für API und Worker und starte beide neu. Der freie Platz des Volumes gilt
weiterhin. Halte das Datenvolume also größer als die Grenze.

### Vorhandene Home-Verzeichnisse verschieben

Starte API und Worker neu, nachdem du den Bucket gesetzt hast. Jedes Home-Verzeichnis wird beim nächsten Sichern
hochgeladen. Bis dahin wird seine lokale Kopie genutzt. Um den Rest auf einmal hochzuladen, führe das hier dort aus,
wo `DATA_DIR` eingebunden ist. Es überspringt Home-Verzeichnisse, die schon gespeichert sind. Du kannst es also
anhalten und erneut ausführen. Jeder Upload wird heruntergeladen und geprüft, bevor das Home-Verzeichnis als
verschoben gilt. Lokale Dateien löscht es nie.

```bash
docker compose -f docker-compose.images.yml exec api pnpm --filter @paibot/api home-storage migrate --dry-run
docker compose -f docker-compose.images.yml exec api pnpm --filter @paibot/api home-storage migrate
```

Home-Verzeichnisse, die als ohne Computer gelistet sind, gehören zu Bots, die es nicht mehr gibt. Sie bleiben
unberührt. Sobald ein Lauf keine Fehler und nichts mehr zum Hochladen meldet, entferne die lokalen Kopien: Stoppe
die Docker-Computer, stoppe API und Worker, verschiebe `DATA_DIR/homes` und `DATA_DIR/home-revisions` zur Seite,
starte sie wieder, prüfe die Dateien einiger Bots und lösche dann die verschobenen Verzeichnisse.

### Home-Verzeichnisse auf der lokalen Platte behalten

`HOME_STORAGE=local` behält die Home-Verzeichnisse unter `DATA_DIR/homes`, auch wenn Objektspeicher eingerichtet
ist. Der Bucket enthält dann nur Dateien und andere Uploads. Das Sichern eines Home-Verzeichnisses ist dann ein
lokaler Schreibvorgang. Das zählt auf einem kleinen Server, auf dem sich viele Bots ein großes Home-Verzeichnis
teilen. Der Standard `object` speichert Home-Verzeichnisse im Bucket, sobald einer gesetzt ist. Lokale
Home-Verzeichnisse haben keine Kopie außerhalb des Servers. Sichere `DATA_DIR` also selbst.

Im lokalen Modus müssen API und Worker dasselbe dauerhafte Datenvolume teilen. Um ein bestehendes Deployment
umzustellen, stoppe die Computer und warte, bis ihre letzten Sicherungen fertig sind. Stoppe dann alle Repliken von
API und Worker und lass Datenbank und Speicher laufen. Führe die Umwandlung auf dem gemeinsamen Datenvolume aus,
während die Prozesse, die Home-Verzeichnisse schreiben, gestoppt sind:

```sh
docker compose -f docker-compose.images.yml stop api worker
docker compose -f docker-compose.images.yml run --rm --no-deps api pnpm --filter @paibot/api home-storage localize --dry-run
docker compose -f docker-compose.images.yml run --rm --no-deps api pnpm --filter @paibot/api home-storage localize
```

Der Probelauf listet die Kandidaten. Nach einer erfolgreichen Umwandlung setze `HOME_STORAGE=local` in `.env` und
erstelle API und Worker mit `docker compose up -d api worker` und derselben Compose-Datei neu. Behalte die
gespeicherten Revisionen im Bucket für Wiederherstellung und Versionsverlauf.

Um zum Objektspeicher zurückzukehren, stoppe Computer und schreibende Prozesse auf dieselbe Weise. Führe
`home-storage migrate` im einmaligen API-Container aus, solange `HOME_STORAGE=local` noch gesetzt ist. Das lädt alle
lokalen Home-Verzeichnisse hoch und prüft sie, auch Änderungen an Home-Verzeichnissen, die früher im Bucket lagen.
Wird es unterbrochen, führe es erneut aus, bevor du den Modus wechselst. Wenn es erfolgreich war, setze
`HOME_STORAGE=object` und erstelle API und Worker neu. Umzüge von Spaces brauchen den Objektmodus, damit der Umzug
die aktuellen Home-Verzeichnisse enthält.

## Migration auf gemeinsamen Speicher

Registrierungen für Push-Benachrichtigungen liegen jetzt in Postgres, verschlüsselt mit `ENCRYPTION_KEY`. Auf jeder
Replik von API und Worker muss derselbe Schlüssel eingerichtet sein. Registrierungen bleiben an ihre angemeldete
Sitzung gebunden. Wird ein Konto gelöscht, wird auch seine Registrierung gelöscht.

Ist `OBJECT_STORAGE_BUCKET` gesetzt, nutzen neue Artefaktinhalte die vorhandene Verbindung zum Objektspeicher neben
den Home-Verzeichnissen der Computer. Artefaktinhalte werden vor dem Upload immer verschlüsselt, mit dem
Inhaltsschlüssel des Spaces und mit authentifizierten Segmenten, die an die Identität des Artefakts gebunden sind.
Das gilt auch mit `CONTENT_ENCRYPTION=off`. Metadaten und Zugriffsprüfungen bleiben in Postgres. Clients und
Sandboxes bekommen weder Zugangsdaten für den Bucket noch öffentliche Objekt-URLs. Ohne Objektspeicher nutzen
Artefakte weiter das lokale Volume. Bilder auf Seiten werden genauso gespeichert, verschlüsselt und migriert wie
andere Artefakte.

Bestehende Artefaktzeilen lesen ihre lokalen Dateien weiter, bis sie migriert sind. Bevor du Repliken von API oder
Worker auf mehrere Maschinen verteilst, migriere die Dateien von jedem ursprünglichen Volume der Anwendung. Sichere
vorher Datenbank und Volume. Spiele die Schema-Migration und die neue Version der Anwendung ein. Stoppe dann **alle
Prozesse von API und Worker**, auch alte Releases, während du die folgenden Befehle aus einem Wartungscontainer
ausführst. Dieser Container braucht das ursprüngliche Volume, `DATABASE_URL`, `ENCRYPTION_KEY`, die
Master-Schlüssel für Inhalte und die Einstellungen für den Objektspeicher:

```sh
# Veröffentlichtes Image (aus /app/apps/api ausführen):
node dist/cli/shared-storage.js artifacts --dry-run
node dist/cli/shared-storage.js artifacts
node dist/cli/shared-storage.js push-tokens --dry-run
node dist/cli/shared-storage.js push-tokens

# Entsprechungen im Source-Checkout:
pnpm --filter @paibot/api shared-storage artifacts
pnpm --filter @paibot/api shared-storage push-tokens
```

Die Migration der Artefakte lädt jede Datei hoch und entschlüsselt sie zur Prüfung, bevor sie den Speicherschlüssel
in der Datenbank bedingt ändert. Sie behält die lokalen Originaldateien und überspringt Zeilen, die schon migriert
sind. Unterbrochene Läufe können also weitermachen. Ein Datenbankfehler nach dem Upload kann ein Objekt ohne
Verweis zurücklassen. Lösche nach einer fehlgeschlagenen Migration also nicht blind Objekte. Behalte die lokalen
Originale, bis die Migration fertig und geprüft ist. Dateien, die auf dem eingebundenen Volume fehlen, zählen als
ausstehend, während die Migration für die Dateien auf diesem Volume weiterläuft. Führe den Befehl auf jedem
ursprünglichen Volume aus. Führe dann erneut `artifacts --dry-run` aus und verlange `pending: 0`, bevor du
unabhängige Repliken startest. Artefakte im Objektspeicher brauchen einen weiterhin eingerichteten Objektspeicher.
Alte Versionen der Anwendung können ihre neuen Schlüssel nicht lesen. Die lokale CLI `content-encryption` arbeitet
nur mit lokalen Artefakten. Artefakte im Objektspeicher bleiben verschlüsselt und behalten den Zugriff über die
Schlüsselversionen, auf die ihre Header verweisen.

Der Push-Import übernimmt Registrierungen mit einer aktiven Sitzung. Er überspringt fehlende oder abgelaufene
Registrierungen und solche ohne Sitzung, Konten, die schon in Postgres registriert sind, und Geräte, die einer
bestehenden Registrierung in der Datenbank gehören. Der Import gibt ein Gerät nie an ein älteres Konto zurück.
Verarbeitete Dateien archiviert er mit der Endung `.migrated`. Diese Archive werden zur Laufzeit nie als Ersatz
genutzt. Sie können also nach einer Abmeldung keine Registrierung wiederherstellen. Clients, die bei der Migration
übersprungen wurden, registrieren sich neu, wenn sie die App das nächste Mal öffnen. Entferne die archivierten
Token-Dateien, nachdem du den Import geprüft hast. Starte die Prozesse von API und Worker neu, wenn beide Befehle
fertig sind. Ein Rollback nur des Schemas bleibt mit dem vorherigen Release kompatibel. Der alte Code liest aber
keine Registrierungen aus der Datenbank und keine Artefakte im Objektspeicher.

## Upload-Größe

`MAX_UPLOAD_SIZE_MB` setzt die Grenze je Datei für Chat-Anhänge und für Dateiübertragungen zum Computer in MiB
(1 MiB = 1.048.576 Byte). Standard ist `10`. Der Wert muss eine positive ganze Zahl sein. Setze ihn in `.env` und
starte API, Worker und den Docker-Supervisor (falls genutzt) neu. Web, Desktop und Handy nutzen die Grenze, die der
Server angibt. Wenn ein Reverse Proxy die Größe von Anfragen begrenzt, lass Platz für die Base64-Kodierung (etwa 4/3
der Dateigröße) und die JSON-Hülle.

Dateien, die in Direktnachrichten aus Chat-Apps gesendet werden, werden im Hintergrund heruntergeladen, bis
`MAX_UPLOAD_SIZE_MB` und mit Wiederholungen. Der Absender erfährt, wenn eine Datei nicht empfangen werden kann.

`MAX_ATTACHMENTS_PER_MESSAGE` setzt die Zahl der Chat-Anhänge je Nachricht. Standard ist `10`. Erlaubt sind ganze
Zahlen von `1` bis `100`. Setze denselben Wert für API und Worker und starte beide neu. Web, Desktop und Handy nutzen
die Zahl, die der Server angibt, wenn beide Seiten das unterstützen, sonst vier. Chat-Brücken behalten die Grenzen
ihrer Plattform, und die Bildbudgets der Modelle gelten weiterhin.
