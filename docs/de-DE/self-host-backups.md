<!-- Übersetzt aus docs/self-host-backups.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Backup und Wiederherstellung

[English](../self-host-backups.md)

Sichere die Datenbank und die Anwendungsdaten, bewahre verschlüsselte Kopien außerhalb des Servers auf und stelle einen Snapshot oder einen bestimmten Zeitpunkt wieder her.

## Backups aus dem Quellcode-Checkout

```bash
./scripts/backup.sh
```

Das Skript sichert Postgres mit `pg_dump` und archiviert `data/` in `backups/<stamp>/`. Die Backup-Verzeichnisse haben den Modus `0700`, beide Artefakte den Modus `0600`, auch auf wiederverwendeten Pfaden. Fehlt `data/`, schlägt das Backup fehl. Mit `PAIBOT_BACKUP_SKIP_HOMES=1` sicherst du nur die Datenbank und schreibst ein leeres Archiv, das die Wiederherstellung als ausgelassene Home-Verzeichnisse behandelt. Schlägt der Dump oder das Archivieren fehl, bleibt ein früheres Backup unter demselben Stempel unversehrt. Nimm einen neuen Stempel, wenn das Ziel andere Dateien enthält. Das Skript reserviert `backups/.pending/` für laufende Arbeit. Wurde ein Lauf während der Veröffentlichung abgebrochen, prüfe, dass kein Backup läuft. Fehlt der ursprüngliche Stempel, stelle `.pending/<stamp>/previous` wieder her, bevor du das Staging-Verzeichnis dieses Stempels löschst.

## Wiederherstellen

Für Backups, die `scripts/backup.sh` erstellt hat, nimmst du eine leere Datenbank im Entwicklungs-Compose-Stack. Beide Skripte nutzen die Einstellungen `POSTGRES_USER` und `POSTGRES_DB` des Postgres-Containers (in Compose standardmäßig `paibot`). Das Skript prüft das Home-Archiv und entpackt es in ein sauberes Nachbarverzeichnis, bevor es die Datenbank anfasst. Danach stoppt es API, Worker und Supervisor. Es lehnt einen `data/`-Pfad ab, der ein Symlink oder kein Verzeichnis ist. Stoppe Bot-Computer und alle anderen Prozesse, die in diese Datenbank oder diesen Verzeichnisbaum schreiben, bevor du das Skript startest. Das Skript wartet bis zu 60 Sekunden, bis Postgres Verbindungen annimmt. Schlägt das fehl, gibt es den Befehl aus, mit dem du die Postgres-Logs liest, und lässt die schreibenden Dienste gestoppt.

Der SQL-Import läuft in einer einzigen Transaktion und stoppt beim ersten Fehler, auch bei Konflikten mit vorhandenen Tabellen. Ein ungültiges Archiv oder ein fehlgeschlagener Import lässt den aktuellen Datenbaum unverändert. Nach erfolgreichem SQL verschiebt das Skript den aktuellen Baum nach `data.rollback.<random>/data`, gibt diesen Pfad aus und ersetzt `data/` durch den gesicherten Baum. Dateien, die im Snapshot fehlen, bleiben nicht im aktiven Baum. Fehlt das Home-Archiv oder ist es wegen ausgelassener Homes leer, bleibt `data/` unverändert. Enthält ein Archiv ein leeres Verzeichnis `data/`, ersetzt es `data/` durch einen leeren Baum.

Die Anwendungsdienste starten erst, wenn Import und Ersetzen des Baums erfolgreich waren. Sobald das Stoppen der schreibenden Dienste begonnen hat, versucht das Skript bei einem späteren Fehler oder Abbruch, API, Worker und Supervisor erneut zu stoppen. Das gilt auch für Dienste, die gestartet sind, bevor der endgültige Start fehlschlug. Das Skript behält den ursprünglichen Fehlerstatus, selbst wenn das Aufräumen fehlschlägt. Kann Docker die Dienste nicht stoppen, stoppe sie selbst, bevor du weitermachst.

Ein Fehler nach dem SQL-Commit lässt sich nicht automatisch zurückrollen. Lass die Anwendung gestoppt, bewahre beide Bäume auf und stelle eine passende Datenbank wieder her, bevor du den Rollback-Baum nach `data/` zurückverschiebst. Lege ein separates Datenbank-Backup von vor der Wiederherstellung an, wenn du diesen Rollback brauchst. Dieses Skript verarbeitet weder `paibot.dump` im Custom-Format noch `appdata.tgz` aus dem Produktiv-Snapshot.

```bash
./scripts/restore.sh backups/<stamp>
```

## Produktiv-Backups

Für das Produktiv-Layout mit einer einzelnen VM installierst du `infra/compose/backup-prod.sh` als `/usr/local/sbin/paibot-backup` und aktivierst den mitgelieferten `paibot-backup.timer`. Er erstellt unter `/var/backups/paibot` einen geprüften Postgres-Dump im Custom-Format und ein Archiv der Anwendungsdaten, jeweils mit Modus `0600`. Er behält bis zu `PAIBOT_BACKUP_KEEP` geprüfte Snapshots (Standard `3`), begrenzt durch `PAIBOT_BACKUP_MAX_GB` (Standard `50` GiB), und hält `PAIBOT_BACKUP_MIN_FREE_GB` (Standard `5` GiB) freien Speicherplatz zurück. Vor dem Start entfernt er abgebrochene Teil-Snapshots und überzählige ältere Snapshots. Dann prüft er die Kapazität: Er skaliert nur das vorherige Appdata-Archiv mit dem Wachstum der Appdata-Quelle und addiert die Größe des vorherigen Datenbank-Dumps. Snapshots ohne Metadaten zur Quellgröße nutzen für die erste Schätzung die rohe Quellgröße. Reicht die Kapazität nicht, behält er den neuesten geprüften Snapshot, begrenzt die Größe der Ausgabedateien und entfernt den Teil-Snapshot eines fehlgeschlagenen Laufs. Lokale Snapshots allein überstehen den Verlust des Hosts nicht; verschlüssele sie und kopiere sie wie unten beschrieben an einen anderen Ort.

Das geplante Backup nutzt standardmäßig `/srv/paibot`. Für ein anderes Deployment-Verzeichnis setzt du `PAIBOT_DEPLOY_DIR=/absolute/path/to/checkout` in einer Datei `/etc/paibot/backup.env`, die root gehört (Modus `0600`). Der Dienst liest diese optionale Datei bei jedem Lauf. Das Skript nutzt die `.env` und die Produktiv-Compose-Datei des gewählten Checkouts. Wurde der Stack mit einem eigenen `-p` gestartet, setze in dieser Datei dasselbe `COMPOSE_PROJECT_NAME`. Auch die Einstellungen zu Aufbewahrung und Speicherplatz gehören dorthin. Wenn du eine bestehende Installation aktualisierst, installiere Skript und Units neu und führe `systemctl daemon-reload` aus. Ein Pull des Repositorys aktualisiert die Kopien in `/usr/local/sbin` nicht.

### Installationen mit veröffentlichten Images

Dasselbe Skript sichert eine Installation, die mit `install-images.sh` angelegt wurde und keinen Checkout hat. Setze `PAIBOT_DEPLOY_DIR` auf das Verzeichnis mit `docker-compose.images.yml` und `.env`. Gibt es dort keine Produktiv-Compose-Datei, nutzt das Skript `docker-compose.images.yml` und, falls vorhanden, `docker-compose.override.yml`. Für jede andere Zusammenstellung von Dateien führst du sie der Reihe nach in `PAIBOT_COMPOSE_FILE` auf, als Pfade innerhalb des Deployment-Verzeichnisses, getrennt so, wie der [Updater](./self-host-upgrading.md#deployments-mit-compose-overlay) sie annimmt. Eine Liste, die in der `.env` des Deployments schon für den Updater gesetzt ist, wird unverändert genutzt. Ein Wert in `/etc/paibot/backup.env` ersetzt sie.

Lade das Skript und die Units für das Release, das du betreibst, und aktiviere dann den Timer:

```bash
base=https://raw.githubusercontent.com/oliverhees/paibot/vX.Y.Z/infra
sudo curl -fsSL "$base/compose/backup-prod.sh" -o /usr/local/sbin/paibot-backup
sudo chmod 755 /usr/local/sbin/paibot-backup
for unit in paibot-backup.service paibot-backup.timer; do
  sudo curl -fsSL "$base/systemd/$unit" -o "/etc/systemd/system/$unit"
done
sudo install -d -m 700 /etc/paibot
printf '\nPAIBOT_DEPLOY_DIR=%s\n' "$PWD" | sudo tee -a /etc/paibot/backup.env >/dev/null
sudo chmod 600 /etc/paibot/backup.env
sudo systemctl daemon-reload
sudo systemctl enable --now paibot-backup.timer
sudo systemctl start paibot-backup.service
```

Führe das im Deployment-Verzeichnis aus. Das Deployment-Verzeichnis wird in einer eigenen Zeile an `/etc/paibot/backup.env` angehängt, ohne vorhandene Einstellungen zu ersetzen. Der letzte Befehl erstellt sofort das erste Backup, damit eine Fehlkonfiguration gleich in `journalctl -u paibot-backup.service` auffällt. Was du für diese Installation bei der [Wiederherstellung](#ein-verschlüsseltes-backup-wiederherstellen) ändern musst, steht dort. Das erste Backup ist unverschlüsselt, bis du Empfänger setzt, wie unter [verschlüsselte Backups und Kopien außerhalb des Servers](#verschlüsselte-backups-und-kopien-außerhalb-des-servers) beschrieben. Der Drill liest nur verschlüsselte Snapshots. Sein Skript gehört nicht zu dieser Installation. Lade es dort, wo du die Identitätsdatei aufbewahrst, und führe es auf einem verschlüsselten Snapshot aus, den du dorthin kopiert hast:

```bash
curl -fsSLO https://raw.githubusercontent.com/oliverhees/paibot/vX.Y.Z/infra/compose/backup-drill.sh
bash backup-drill.sh ./<stamp> paibot-backup.key
```

Dieser Stack nutzt Postgres 16, der Drill braucht also `pg_restore` 16 oder neuer. Eine Dateiliste in der `.env`, die eine `$`-Referenz enthält, wird abgelehnt, weil das Skript sie nicht auflöst. Setze die einfache Liste in `/etc/paibot/backup.env`.

Für eine eigene Backup-Platte bindest du sie dauerhaft ein und hängst ihr Verzeichnis `backups` in `/etc/fstab` per Bind-Mount auf `/var/backups`. Füge `x-systemd.requires-mounts-for=/mnt/your-backup-volume` zu den Optionen des Bind-Mounts hinzu. Setze `PAIBOT_BACKUP_REQUIRE_VOLUME=1` und füge ein Service-Drop-in hinzu, das unter `[Unit]` die Zeilen `RequiresMountsFor=/var/backups` und `AssertPathIsMountPoint=/var/backups` enthält. Dann weigert sich das Skript, auf den Root-Speicher auszuweichen, wenn der Mount fehlt oder auf das Root-Dateisystem zeigt.

## Verschlüsselte Backups und Kopien außerhalb des Servers

Backups werden mit [age](https://age-encryption.org) ausschließlich für öffentliche Empfänger verschlüsselt. So kann der Host Backups schreiben, die er nicht lesen kann. Erzeuge das Schlüsselpaar auf einem Computer, den du kontrollierst, nicht auf dem Server. Bewahre die Identitätsdatei (den privaten Schlüssel) offline auf, am besten mit einem zweiten Empfänger bei einer anderen Person, die den Betrieb übernimmt:

```bash
age-keygen -pq -o paibot-backup.key   # prints "Public key: age1pq1..."
```

`-pq` erzeugt einen hybriden Post-Quanten-Schlüssel. So bleiben Backups, die du heute kopierst, privat, falls Quantencomputer später X25519 brechen. age verweigert das Mischen von Post-Quanten- und klassischen Empfängern, gib also jeder Person, die den Betrieb übernimmt, einen `-pq`-Schlüssel. Dafür brauchst du überall, wo du Schlüssel erzeugst, sicherst oder wiederherstellst, age 1.3 oder neuer. Viele Distributionspakete sind älter, deshalb installiert `harden-host.sh` auf dem Server ein aktuelles Release. Wenn du einen klassischen Schlüssel ersetzt, behalte seine Identität, bis jeder damit verschlüsselte Snapshot abgelaufen ist. Setze dann die öffentlichen Schlüssel in `/etc/paibot/backup.env`, durch Leerzeichen getrennt, oder verweise auf eine Empfängerdatei mit einem Schlüssel pro Zeile:

```env
PAIBOT_BACKUP_AGE_RECIPIENTS=age1pq1exampleprimaryrecipient age1pq1examplerecoveryrecipient
# or: PAIBOT_BACKUP_AGE_RECIPIENTS_FILE=/etc/paibot/backup-recipients.txt
```

Sind Empfänger gesetzt, enthält jeder Snapshot `paibot.dump.age`, `appdata.tgz.age`, `SOURCE_SIZE_KB` und `SHA256SUMS`. `pg_dump` und `tar` laufen direkt in age, sodass nie Klartext auf die Platte kommt. Für die Prüfung brauchst du keinen privaten Schlüssel: `pg_restore --list` und `tar -t` lesen denselben Klartext-Strom, während er verschlüsselt wird. Jede Datei muss einen age-Header tragen, und die Prüfsummen decken die verschlüsselten Dateien ab.

Ohne Empfänger bleibt das Backup wie bisher unverschlüsselt, schreibt eine Warnung ins Log, und die Host-Prüfung meldet, dass das letzte Backup nicht verschlüsselt ist. Nach dem ersten verschlüsselten Backup schlägt ein Lauf ohne Empfänger fehl, statt stillschweigend Klartext zu schreiben. Setze `PAIBOT_BACKUP_ALLOW_PLAINTEXT=1` nur, wenn du Klartext bewusst akzeptierst. Das schaltet auch die Meldung der Host-Prüfung ab.

Für eine Kopie außerhalb des Servers installierst du `rclone` und setzt `PAIBOT_BACKUP_OFFSITE_REMOTE` auf ein beliebiges [rclone-Remote](https://rclone.org/overview/) samt Pfad, etwa einen S3-kompatiblen Bucket oder einen SFTP-Server. Richte das Remote mit den eigenen Einstellungen von rclone in derselben Datei ein, zum Beispiel:

```env
PAIBOT_BACKUP_OFFSITE_REMOTE=offsite:paibot-backups
PAIBOT_BACKUP_OFFSITE_KEEP=14
RCLONE_CONFIG_OFFSITE_TYPE=s3
RCLONE_CONFIG_OFFSITE_PROVIDER=Other
RCLONE_CONFIG_OFFSITE_ENDPOINT=https://s3.example.com
RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=replace-me
RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=replace-me
```

Nach jedem geprüften lokalen Snapshot werden die verschlüsselten Dateien nach `<remote>/<stamp>/` hochgeladen, mit `rclone check` geprüft und erst dann mit `SHA256SUMS` versehen. Das markiert die Kopie als vollständig. Kopien außerhalb des Servers setzen Verschlüsselung voraus. Das Remote behält die neuesten `PAIBOT_BACKUP_OFFSITE_KEEP` vollständigen Snapshots (Standard `14`), unabhängig von `PAIBOT_BACKUP_KEEP`. Entfernt werden nur Verzeichnisse, die wie ein Stempel benannt sind. Mit `0` überlässt du das Löschen den Lifecycle-Regeln des Buckets, die Zugangsdaten brauchen dann Rechte zum Auflisten, Lesen und Schreiben, aber nicht zum Löschen. Ein fehlgeschlagener Upload behält den lokalen Snapshot, lässt aber den Dienst fehlschlagen, sodass der Backup-Alarm auslöst.

## Ein verschlüsseltes Backup wiederherstellen

Führe das dort aus, wo die Identitätsdatei liegt, und lass sie nie auf dem Server. Hole einen Snapshot mit `rclone copy offsite:paibot-backups/<stamp> ./<stamp>` oder per `scp` und starte dann den Drill. Er prüft die Prüfsummen und entschlüsselt jede Datei in `pg_restore --list` und `tar -t`, ohne Klartext zu schreiben (er braucht `age`, `pg_restore` in der Hauptversion des Servers oder neuer, bei der Produktiv-Compose-Datei also 18, und `tar`):

```bash
bash infra/compose/backup-drill.sh ./<stamp> paibot-backup.key
```

**Entpacke Appdata nie über das aktive Volume.** Dateien, die nach dem Snapshot entstanden sind, blieben erhalten und vermischten sich mit der wiederhergestellten Datenbank. Entpacke in ein sauberes Nachbarverzeichnis und sichere den alten Baum, bevor du ihn ersetzt. Pausiere während der Wiederherstellung automatische Deployments und den Updater. Stoppe alle anderen Prozesse, die in diese Datenbank oder dieses Volume schreiben. Lass die Anwendung gestoppt, wenn ein Schritt fehlschlägt.

Führe diese Befehle in einer einzigen Bash-Sitzung auf dem Computer mit der Identitätsdatei aus. Ersetze zuerst die Namen von Snapshot und Volume. `VOLUME` muss das Volume benennen, das die API aktuell unter `/data` einbindet. Es kann abweichen, wenn der Stack einen anderen Projektnamen nutzt.

Für eine [Installation mit veröffentlichten Images](#installationen-mit-veröffentlichten-images) führst du dieselben Schritte in deren Deployment-Verzeichnis statt in `/srv/paibot` aus, mit `COMPOSE="sudo docker compose --env-file .env -f docker-compose.images.yml"` (füge für jedes Overlay, das du dazulegst, ein `-f` hinzu) und `VOLUME=paibot_appdata`. Der `supervisor` dieses Stacks schreibt ebenfalls in das Volume. Stoppe und starte also überall dort `api worker web supervisor`, wo die Schritte `api worker web` nennen.

```bash
set -euo pipefail
umask 077
COMPOSE="sudo docker compose --env-file .env -f infra/compose/docker-compose.prod.yml"
VOLUME=paibot-prod_appdata

ssh deploy@app.example.com "cd /srv/paibot && $COMPOSE stop api worker web"
ROLLBACK_DUMP="$(mktemp "$PWD/before-restore.dump.XXXXXX")"
if ! ssh deploy@app.example.com \
  "cd /srv/paibot && $COMPOSE exec -T postgres sh -c 'pg_dump -Fc -U \"\$POSTGRES_USER\" \"\$POSTGRES_DB\"'" \
  > "$ROLLBACK_DUMP"; then
  printf 'Pre-restore dump failed. Do not use the partial file at %s. Keep the application stopped.\n' "$ROLLBACK_DUMP" >&2
  exit 1
fi

APPDATA="$(ssh deploy@app.example.com "sudo docker volume inspect -f '{{.Mountpoint}}' '$VOLUME'")"
RESTORE="$(ssh deploy@app.example.com "sudo mktemp -d '${APPDATA%/*}/paibot-restore.XXXXXX'")"
ssh deploy@app.example.com "sudo mkdir '$RESTORE/staged'"
printf 'Record this rollback pair:\nDatabase dump: %s\nData tree on deploy@app.example.com: %s/previous\n' \
  "$ROLLBACK_DUMP" "$RESTORE"
age -d -i paibot-backup.key <stamp>/appdata.tgz.age | ssh deploy@app.example.com \
  "sudo tar -xzf - --numeric-owner -C '$RESTORE/staged'"

age -d -i paibot-backup.key <stamp>/paibot.dump.age | ssh deploy@app.example.com \
  "cd /srv/paibot && $COMPOSE exec -T postgres sh -c 'pg_restore --clean --if-exists --no-owner --exit-on-error --single-transaction -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\"'"

ssh deploy@app.example.com \
  "sudo mv -- '$APPDATA' '$RESTORE/previous' && sudo mv -- '$RESTORE/staged' '$APPDATA'"
ssh deploy@app.example.com \
  "cd /srv/paibot && $COMPOSE up -d --force-recreate --wait --pull never api worker web"
```

Das Archiv muss erfolgreich entpackt werden, bevor der SQL-Import startet. Das saubere Staging-Verzeichnis und der Rollback-Baum liegen neben dem aktiven Datenverzeichnis des Volumes, auf demselben Dateisystem. Das Neuerstellen der Anwendungscontainer sorgt dafür, dass sie das Ersatzverzeichnis einbinden. `--single-transaction` rollt SQL-Fehler zurück, kann aber den Verzeichniswechsel nicht einschließen. Nach dem Commit des Imports kann ein fehlgeschlagener Wechsel oder Start Datenbank und aktiven Baum auseinanderlaufen lassen. Schlägt der Start fehl, stoppe `api worker web` erneut, auch Container, die gestartet sind.

`$ROLLBACK_DUMP` benennt einen privaten Rollback-Dump im Klartext. `mktemp` legt für jeden Versuch eine neue Datei mit Modus `0600` an, ohne `before-restore.dump`, frühere Rollback-Dumps oder Ziele vorhandener Symlinks zu überschreiben. Schlägt der Dump fehl, brechen die Befehle ab, und die Anwendung bleibt gestoppt. Die ausgegebene Teildatei ist keine brauchbare Rollback-Datenbasis. Bewahre frühere Rollback-Paare auf und behebe den Fehler beim Dump, bevor du einen neuen Wiederherstellungsversuch startest.

Notiere den ausgegebenen Pfad des Datenbank-Dumps zusammen mit dem Pfad des dazugehörigen entfernten Baums `$RESTORE/previous`. Behalte dieses Paar, bis du die wiederhergestellte Anwendung geprüft hast. Entferne das Docker-Volume nicht, solange du den Rollback-Baum brauchst. Für einen Rollback nach dem SQL-Commit lässt du die Anwendung gestoppt und stellst den notierten `$ROLLBACK_DUMP` in eine frisch angelegte leere Datenbank wieder her. Verschiebe den fehlgeschlagenen aktiven Baum zur Diagnose an einen eigenen Pfad, verschiebe dann den notierten Baum `$RESTORE/previous` dieses Versuchs zurück nach `$APPDATA` und erstelle die Anwendungscontainer neu. Ist der erste Verzeichniswechsel fehlgeschlagen, liegt der alte Baum noch in `$APPDATA`. Sieh dir beide Pfade an, bevor du etwas verschiebst. Allein den Baum zu wechseln, rollt die Datenbank nicht zurück.

Unverschlüsselte Snapshots nutzen `cat` statt `age -d` und die Dateinamen `paibot.dump` und `appdata.tgz`. Nutze dasselbe Vorgehen mit dem sauberen Verzeichnis.

Um in einen neuen Stack wiederherzustellen, lege die Rolle `paibot_app` an, bevor du das Verfahren oben ausführst. Der Dump erteilt ihr Rechte, und in einem neuen Stack würde nur der Migrationsschritt sie anlegen, sodass `pg_restore` ohne sie stoppt. Führe die Migrationen nicht vorher aus: Tabellen, die neuer sind als der Snapshot, würden die Wiederherstellung blockieren. Der letzte Start des Verfahrens wendet sie an.

```bash
ssh deploy@app.example.com "cd /srv/paibot && $COMPOSE up -d --wait postgres"
ssh deploy@app.example.com "cd /srv/paibot && $COMPOSE exec -T postgres sh -c 'psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -c \"CREATE ROLE paibot_app NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE\"'"
```

## Wiederherstellung zu einem Zeitpunkt

Das nächtliche Backup kann bis zu einen Tag verlieren. Die Wiederherstellung zu einem Zeitpunkt (Point-in-time Recovery) streamt das Write-Ahead-Log (WAL) der Datenbank in einen S3-kompatiblen Objektspeicher und erstellt alle 24 Stunden ein Basis-Backup. So lässt sich die Datenbank auf jeden Moment innerhalb der letzten `PITR_RETAIN_DAYS` Tage (Standard `7`) zurücksetzen, und ein verlorener Server kostet etwa eine Minute an Schreibvorgängen. Sie deckt nur die Datenbank ab. Behalte das nächtliche Backup für die Anwendungsdaten. Sie ist standardmäßig aus und braucht die Produktiv-Compose-Datei mit Postgres 18.

Der optionale Dienst `pitr` streamt das WAL mit `pg_receivewal` über das interne Netzwerk `data`, mit einem Login, der nur für Replikation gilt, und einem Replikations-Slot. Hochgeladen wird aus seinem eigenen Netzwerk, sodass Postgres keinen Internetzugang bekommt. Postgres schließt ein WAL-Segment mindestens jede Minute, solange etwas geschrieben wird (`archive_timeout`). Jedes Segment und jedes Basis-Backup wird mit [age](https://age-encryption.org) für öffentliche Empfänger verschlüsselt, bevor es den Container verlässt, wie beim nächtlichen Backup. Der Server kann seine eigenen Backups also nicht lesen. Du kannst dieselben Empfänger nutzen.

Der Slot behält WAL, das den Sidecar noch nicht erreicht hat, sodass ein Neustart des Sidecars keine Lücke hinterlässt. Der Speicherverbrauch bleibt begrenzt, wenn Uploads stocken: Der Sidecar hält höchstens `PITR_MAX_WAL_GB` (Standard `4`) komprimiertes WAL zum Hochladen vor und pausiert dann das Streamen. Postgres behält für den Slot höchstens nochmals so viel (`max_slot_wal_keep_size`). Darüber hinaus verwirft Postgres das WAL des Slots, die Wiederherstellung hat eine Lücke, und der Sidecar erstellt ein neues Basis-Backup, sobald er sich wieder verbindet.

Nimm einen eigenen Bucket. Seine Zugangsdaten müssen Objekte darin auflisten, lesen, schreiben und löschen dürfen. Das Löschen entfernt nur Backups, die älter als der Aufbewahrungszeitraum sind. Mit `PITR_RETAIN_DAYS=0` wird nichts gelöscht, also braucht es kein Löschrecht, und die Lifecycle-Regeln des Buckets übernehmen das Verfallen. Ergänze in `.env`:

```env
COMPOSE_PROFILES=pitr
PITR_DATABASE_PASSWORD=replace-with-openssl-rand-hex-24
PITR_BUCKET=example-paibot-pitr
PITR_ENDPOINT=https://s3.example.com
PITR_REGION=example-region
PITR_ACCESS_KEY_ID=replace-me
PITR_SECRET_ACCESS_KEY=replace-me
PITR_AGE_RECIPIENTS=age1pq1exampleprimaryrecipient age1pq1examplerecoveryrecipient
# Optional: PITR_PREFIX (a key prefix), PITR_PATH_STYLE=true (path-style bucket addressing),
# PITR_RETAIN_DAYS, PITR_MAX_WAL_GB.
```

`COMPOSE_PROFILES` ist kommagetrennt. Mit dem Updater lautet der Wert `updater,pitr`. Lass `PITR_ENDPOINT` für AWS S3 ungesetzt. Schalte es dann im Checkout ein:

```bash
sudo infra/compose/pitr.sh enable
```

Das legt den Replikations-Login `paibot_pitr` an, erlaubt ihn in `pg_hba.conf`, setzt `archive_timeout` und `max_slot_wal_keep_size` und lädt Postgres neu, ohne es neu zu starten. Der Sidecar erstellt danach sein erstes Basis-Backup. Führe `enable` erneut aus, nachdem du `PITR_DATABASE_PASSWORD` oder `PITR_MAX_WAL_GB` geändert hast oder nachdem du Postgres in einen neuen Cluster verschoben hast. Uploads werden nach der System-ID des Clusters gruppiert, ein neuer Cluster überschreibt also nie das WAL eines alten.

Die Health-Prüfung des Sidecars schlägt fehl, wenn ein Upload länger als zehn Minuten wartet, das Streamen pausiert ist, nichts aus dem Slot streamt oder das letzte Basis-Backup älter als 30 Stunden ist. Ist `PAIBOT_MONITOR_COMPOSE_PROJECT` gesetzt, meldet die Host-Prüfung das. Details:

```bash
sudo docker compose --env-file .env -f infra/compose/docker-compose.prod.yml exec pitr paibot-pitr health
```

Wiederherstellungen laufen auf jedem Computer mit Docker und diesem Checkout. Die Identität kommt über stdin und bleibt im Arbeitsspeicher des Restore-Containers. Beweise, dass der neueste Stand sich wiederherstellen lässt, in ein Wegwerf-Volume, das danach entfernt wird. Führe das nach dem Einschalten aus, nach Änderungen an den PITR-Skripten und regelmäßig:

```bash
sudo infra/compose/pitr.sh drill < paibot-backup.key
```

Setze abseits des Servers `PITR_ENV_FILE` auf eine Datei, die nur die `PITR_`-Speichereinstellungen enthält. Um die Produktion auf einen Zeitpunkt zurückzusetzen, stoppe alles, was in die Datenbank schreibt, und stelle in ihr Volume wieder her. Der aktuelle Cluster wird innerhalb des Volumes zur Seite verschoben, nicht gelöscht. Die Zeit wird als UTC gelesen, sofern sie keine Zeitzone nennt:

```bash
COMPOSE="sudo docker compose --env-file .env -f infra/compose/docker-compose.prod.yml"
ssh deploy@app.example.com "cd /srv/paibot && $COMPOSE stop api worker web pitr postgres"
ssh deploy@app.example.com \
  "cd /srv/paibot && sudo infra/compose/pitr.sh restore '2026-01-31 09:41:00+00' paibot-prod_postgres" \
  < paibot-backup.key
ssh deploy@app.example.com "cd /srv/paibot && $COMPOSE up -d --wait"
```

Die Wiederherstellung nutzt das neueste Basis-Backup, das vor dem Zielzeitpunkt fertig wurde, spielt das WAL bis dahin ab und befördert das Ergebnis. Das beginnt eine neue Timeline, und der Sidecar erstellt dafür ein frisches Basis-Backup. Pausiere während der Wiederherstellung die Deployments der CI. Sobald die wiederhergestellte Datenbank in Ordnung ist, entferne den alten Cluster:

```bash
ssh deploy@app.example.com \
  "cd /srv/paibot && $COMPOSE run --rm --no-deps --entrypoint sh postgres -c 'rm -rf \"\$PGDATA\".before-restore-*'"
```

Zum Ausschalten entfernst du `pitr` aus `COMPOSE_PROFILES` und führst dann `sudo infra/compose/pitr.sh disable` aus. Das entfernt den Sidecar, den Slot (damit Postgres kein WAL mehr für ihn behält), den Login und die Einstellungen. Hochgeladene Backups bleiben im Bucket.

## Ein Konto zwischen Installationen umziehen

Um zwischen zwei Installationen umzuziehen, nutzt du auf der alten Installation **Einstellungen → Daten exportieren** und auf der neuen **Daten importieren**. Der Export ist eine Zip-Datei mit jedem Space, dem du angehörst: Bots, Chats, Dateien, Erinnerungen, Routinen, Skills, Workspace-Dateien der Bots und, in Spaces, die dir gehören, das Board. Die Inhalte sind in der Zip-Datei entschlüsselt, halte sie also privat. Beim Import entstehen neue Spaces, die dir gehören. Routinen kommen ausgeschaltet an. Zugangsdaten und Verbindungen (Modell-Schlüssel, Apps, MCP-Server, Messaging) bleiben zurück, verbinde sie also auf der neuen Installation erneut. Workspace-Dateien über 8 MiB werden ausgelassen, der Export muss unter 4 GiB bleiben, und der Upload muss innerhalb des Request-Timeouts des Servers fertig werden (in Node standardmäßig 5 Minuten).

Um ganze Spaces mit ihren Mitgliedern, IDs und Zugangsdaten zwischen zwei Installationen zu verschieben, die du selbst betreibst, siehe [Spaces zwischen Installationen verschieben](./self-host-space-transfer.md).
