<!-- Übersetzt aus docs/self-host-upgrading.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Aktualisieren

[English](../self-host-upgrading.md)

Stelle ein Deployment auf ein neues Release um, behandle einmalige Migrationen und lass den Updater-Sidecar die Arbeit für dich erledigen.

## Erkennen, dass du hinterherhinkst

Wurde der Server aus einem offiziellen Commit gebaut (`GIT_SHA` ist gesetzt, wie in veröffentlichten Images), zeigt die Seite `/admin` an, wie viele Tage dieser Build hinter dem neuesten stabilen Release liegt. Die API fragt das höchstens alle sechs Stunden bei der öffentlichen GitHub-API ab, und nur, wenn ein Admin die Seite öffnet. Ohne Netzwerkzugang schlägt die Abfrage still fehl, und es erscheint kein Hinweis.

## Aktualisieren

Ein Compose-Deployment auf einem veröffentlichten Release-Tag aktualisierst du, indem du diesen Tag verschiebst:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml pull api worker web
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  up -d --wait --pull never api worker web
```

Ein Deployment mit dem Standard-Tag `local` hat keine Registry, aus der es ziehen kann. Es wird aktualisiert, indem du den Checkout neu baust:

```bash
git pull
GIT_SHA=$(git rev-parse HEAD) docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  up -d --wait --pull never --build api worker web
```

`up --wait` meldet erst Erfolg, wenn die neue API gesund ist und die Container von Worker und Web laufen. Compose stoppt den alten Worker, bevor es den neuen startet. Das Stoppen wartet bis zu 50 Minuten darauf, dass die laufenden Jobs fertig werden, statt sie abzubrechen. Neue Jobs starten, sobald der neue Worker läuft. Die API startet erst, wenn der Container `migrate` fertig ist, ein Fehler bei der Migration verhindert also den Start der neuen API. Ein fehlgeschlagenes Neuerstellen über die CLI rollt nicht automatisch zurück. Stelle es mit dem vorherigen `PAIBOT_IMAGE_TAG` (oder durch Neubau von `local`) und `up -d --wait --pull never` wieder her.

Der Updater-Sidecar hat ein eigenes Image und einen eigenen Tag, damit ein Update nie den Prozess neu erstellt, der es ausführt. Verschiebe ihn bewusst: Setze `PAIBOT_UPDATER_IMAGE_TAG` auf den vollständigen Tag `sha-<commit>` und führe dann `docker compose … pull updater && docker compose … up -d --wait --pull never updater` aus. `/apply` und `/rollback` des Sidecars stellen ein fehlgeschlagenes Neuerstellen wieder her, indem sie nach Möglichkeit das zuvor zwischengespeicherte Image erneut ausrollen. Schlägt auch das fehl, melden sie eine mögliche Laufzeit mit gemischten Versionen.

Quellcode-Checkouts (ohne Compose) aktualisierst du weiterhin auf die alte Art: pullen, mit `GIT_SHA=$(git rev-parse HEAD)` neu bauen, `pnpm db:migrate` ausführen und dann API und Worker neu starten.

## Auf den getrennten App-Datenbank-Login umsteigen

Releases mit [Datenbankrollen](self-host-configuration.md#datenbank-rollen) brauchen `POSTGRES_APP_PASSWORD` in der `.env`. Die Desktop-App, `install-images.sh`, der Updater-Sidecar und `infra/compose/deploy-main.sh` ergänzen es, wenn es fehlt. Sonst ergänzt du es selbst (`openssl rand -hex 16`), bevor du pullst. Andernfalls bricht Compose bei der Konfigurationsprüfung mit `Set POSTGRES_APP_PASSWORD in .env` ab. Beim ersten Start legt die API den Login `paibot_app` an, und API und Worker verbinden sich danach mit ihm. Sonst ändert sich nichts, und das Update schreibt keine Daten um.

Verhält sich eine Funktion unter Row-Level-Security falsch, führe `ALTER ROLE <login> BYPASSRLS;` für den Login in `DATABASE_URL` aus (in Compose `paibot_app`), als Superuser (der Compose-Eigentümer ist einer), und starte dann API und Worker neu. Rollenattribute werden nicht vererbt, das Recht an `paibot_app` zu vergeben, bewirkt für einen getrennten Login also nichts. Die App läuft dann wie zuvor, mit einer Warnung beim Start, und spätere Migrationen lassen diesen Login in Ruhe. Mach es mit `NOBYPASSRLS` und einem weiteren Neustart rückgängig und durchsuche dann die Logs von API und Worker nach `violates row-level security` und `without a tenant or system context`. Ein älteres Release ignoriert die zusätzliche Variable und verbindet sich als Eigentümer. Releases vom selben Tag verschlüsseln aber auch Inhalte im Ruhezustand: Führe `content-encryption decrypt` aus, bevor du hinter sie zurückrollst ([Inhaltsverschlüsselung](./content-encryption.md#ausrollen)), sonst zeigen ältere Releases Chiffretext.

## Auf Postgres 18 umsteigen

Die Compose-Dateien für Produktion und Quellcode-Checkout laufen mit Postgres 18. Installationen, die davor angelegt wurden, halten ihre Daten in einem Postgres-16-Volume (`pgdata`), das Postgres 18 nicht öffnen kann. Solange die Daten nicht in das neue Volume `postgres` kopiert sind, beendet sich der Datenbank-Container und loggt, dass er PostgreSQL-Daten in `/var/lib/postgresql/16/docker` gefunden hat. Produktiv-Deployments stoppen, bevor sie etwas ersetzen. Nichts wird gelöscht oder leer gestartet. Neue Installationen brauchen nichts. Die Datei für veröffentlichte Images (`docker-compose.images.yml`, auch von der Desktop-App genutzt) bleibt bei Postgres 16.

Erstelle zuerst ein Backup und führe den Drill darauf aus ([verschlüsselte Backups](./self-host-backups.md#verschlüsselte-backups-und-kopien-außerhalb-des-servers)). Aktualisiere dann den Checkout und führe das Upgrade als root aus:

```bash
cd /srv/paibot
git pull --ff-only
sudo infra/compose/upgrade-postgres.sh
```

Nutzt der Stack weitere Compose-Dateien, etwa das Overlay für Docker-Computer oder den Stack des Quellcode-Checkouts, übergib alle:
`sudo PAIBOT_DEPLOY_DIR="$PWD" infra/compose/upgrade-postgres.sh infra/compose/docker-compose.yml`.
Setze `COMPOSE_PROJECT_NAME`, wenn der Stack unter einem eigenen `-p` läuft. In eingeschränkten Netzwerken setzt du `PAIBOT_POSTGRES_16_IMAGE` auf deinen Mirror des vorherigen Postgres-16-Images (`POSTGRES_IMAGE` muss jetzt ein Postgres-18-Image benennen).

Das Skript stoppt den Stack, kopiert jede Rolle (mit Passwort) und jede Datenbank mit `pg_dumpall` aus Postgres 16 und vergleicht Rollen, Mitgliedschaften, Eigentümer, Rechte, Row-Level-Security-Richtlinien, Sequenzen und die Zeilenzahl jeder Tabelle. Es prüft außerdem, dass sich `paibot_app` mit `POSTGRES_APP_PASSWORD` anmeldet und Row-Level-Security nicht umgeht. Erst dann schaltet es auf Postgres 18 um und startet die Dienste neu, die gelaufen sind. Die Seite ist während des gesamten Kopierens nicht erreichbar. Das dauert etwa so lange wie Dump und Wiederherstellung der Datenbank: bei einer kleinen einige Minuten. Es braucht freien Speicher von 125 % der Größe des alten Datenverzeichnisses der Datenbank plus 1 GiB. Ein erneuter Lauf nach einem Erfolg tut nichts. Schlägt ein Schritt fehl, stoppt das Skript mit gestopptem Stack und unveränderten Postgres-16-Daten. Behebe den Fehler und führe es erneut aus. Auf dem Produktiv-Host wiederholst du danach das Deployment, das gestoppt hat.

Das Postgres-16-Volume bleibt unverändert und ist schreibgeschützt eingebunden. Für einen Rollback checkst du das vorherige Release aus und startest den Stack: Er läuft mit Postgres 16 auf den ursprünglichen Daten. Alles, was nach dem Upgrade geschrieben wurde, gibt es nur in Postgres 18. Rolle also sofort zurück oder gar nicht und pausiere die Deployments der CI, bis du erneut aktualisierst. Brauchst du den Rollback nicht mehr, stoppe `postgres`, entferne das Volume `<project>_pgdata` und starte es erneut. Compose erstellt das Volume leer neu.

## Migration der Privatsphäre-Grenze von Spaces

Bevor du über die Migration `20260830200000_space_scope_names_and_user_credentials` hinweg aktualisierst, prüfe, dass jede vorhandene Zugangsdaten-Zeile für Modelle und Stimmen noch einem Mitglied ihres Spaces gehört. Diese Abfrage nutzt den Spaltennamen `workspaceId` von vor der Migration und darf keine Zeilen liefern:

```sql
SELECT 'model' AS credential_type, credential."id", credential."userId",
       credential."workspaceId" AS "spaceId"
FROM "user_model_credentials" AS credential
LEFT JOIN "space_members" AS membership
  ON membership."spaceId" = credential."workspaceId"
 AND membership."userId" = credential."userId"
WHERE membership."id" IS NULL
UNION ALL
SELECT 'voice', credential."id", credential."userId", credential."workspaceId"
FROM "user_voice_credentials" AS credential
LEFT JOIN "space_members" AS membership
  ON membership."spaceId" = credential."workspaceId"
 AND membership."userId" = credential."userId"
WHERE membership."id" IS NULL;
```

Die Migration benennt Spalten um, die API und Worker nutzen, und ist deshalb ein abgestimmter Umstieg, keine Online-Migration mit fortlaufender Umstellung. Stoppe die alte API und den alten Worker, wende die Migration an und starte die neuen Versionen gemeinsam. Ihre Wartezeiten auf Sperren sind begrenzt, sodass ein Konflikt die Migration fehlschlagen lässt, statt Anfragen der Anwendung endlos warten zu lassen.

## Vor dem 30. Oktober 2026 verbundene Integrationen

Integrationen, die vor dem 30. Oktober 2026 über Pipedream verbunden wurden, haben nur den Namen der App gespeichert, nicht, welches Konto angemeldet war. Releases seit diesem Datum nutzen eine Verbindung nur, wenn sie ihr Konto nennt. Diese Apps geben Bots deshalb keine Werkzeuge. Versucht ein Bot zum ersten Mal, eine zu nutzen, bittet er die Person, sich neu zu verbinden. Um sie vorab zu finden, führe aus:

```sql
SELECT "id", "spaceId", "provider" FROM "connections"
WHERE "connectorId" = 'pipedream' AND "status" = 'connected' AND "providerRef" = "provider";
```

Verbinde jede aufgeführte App neu, auf der Seite **Integrationen** ihres Spaces. Nichts wird automatisch nachgetragen, weil ein Space mehr als ein Konto für dieselbe App haben kann.

## Veröffentlichte Images und Tags

`.github/workflows/publish-server-image.yml` veröffentlicht nach `ghcr.io/<owner>/<repo>/…`, abgeleitet aus `${{ github.repository }}` statt fest eingetragen, sodass die CI eines Forks den eigenen Namensraum des Forks füllt. Für dieses Repository sind das:

| Image                                | Inhalt                                                               |
| ------------------------------------ | -------------------------------------------------------------------- |
| `ghcr.io/oliverhees/paibot/app`      | API, Worker, Web und Sandbox-Supervisor – ein Image, mehrere Befehle |
| `ghcr.io/oliverhees/paibot/computer` | Linux-Desktop, der als Computer jedes Bots dient                     |
| `ghcr.io/oliverhees/paibot/updater`  | der Updater-Sidecar samt Docker-CLI                                  |

`infra/compose/docker-compose.images.yml` ist der Weg ohne Checkout für diese App- und Computer-Tags samt Postgres. Der Supervisor läuft aus dem App-Image, nur im internen Netzwerk (kein eigenes veröffentlichtes Supervisor-Image und kein Host-Port). Auch die Produktiv-Compose-Datei (`docker-compose.prod.yml`) kann dieselben App-Tags ziehen, sobald `PAIBOT_IMAGE_TAG` auf einen veröffentlichten Wert gesetzt ist.

Wenn du aus einem eigenen Fork deployst, setze `PAIBOT_IMAGE` und `PAIBOT_UPDATER_IMAGE` auf deinen Namensraum – deine CI kann nicht in den Namensraum einer anderen Person veröffentlichen.

| Tag                   | Veröffentlicht bei                                   | Bewegt er sich?                           |
| --------------------- | ---------------------------------------------------- | ----------------------------------------- |
| `local`               | nichts – lokal mit `up --build` gebaut               | wird an Ort und Stelle neu gebaut         |
| `local-<full-commit>` | nichts – auf dem Server von einem Fork-Update gebaut | nie                                       |
| `vX.Y.Z`, `vX.Y`      | Release-Tags                                         | üblicherweise nein / bei Patch-Releases   |
| `latest`              | nur stabile `vX.Y.Z`-Tags (keine Vorabversionen)     | ja, auf das neueste stabile Release       |
| `sha-<full-commit>`   | jeder Main-Commit, Release-Tag und manuelle Lauf     | quellbezogen; vom Updater-Sidecar genutzt |
| `edge`                | Pushes auf main                                      | ja, auf den neuesten Main-Build           |

Jede Veröffentlichung, auch `edge` bei Merges nach main, ist Multi-Arch (`amd64` + `arm64`): Jede Architektur wird nativ gebaut, auf Depot, wenn die Repository-Variable `DEPOT_PROJECT_ID` ein Projekt benennt, sonst auf den Runnern von GitHub. Pro Image wird ein Manifest zusammengesetzt. Depot-Builds veröffentlichen und beglaubigen jedes Image im selben Job. Native GitHub-Builds führen ihre Artefakte je Architektur in einem eigenen Veröffentlichungs-Job zusammen. Die Revisionen der Main-CI werden unabhängig voneinander geprüft. Veröffentlichungssperren gelten pro Image, und ein überholter Main-Build behält seinen Commit-Tag, ohne `edge` zu verschieben. Die Warteschlangen für Images und Releases behalten ausstehende Jobs, damit ein langsamerer älterer Lauf keinen neueren verdrängen kann. Das Produktiv-Deployment bleibt serialisiert und rollt genau die Revision aus, die ihre Prüfungen bestanden hat. Bevor ein Tag auf ein neues App-Image zeigt, lässt die CI die Veröffentlichung fehlschlagen, wenn es eine `.env`-Datei, ein `.git`-Verzeichnis oder einen privaten Schlüssel enthält (`infra/compose/check-image.sh`). Bis ein stabiles `vX.Y.Z` veröffentlicht wurde, hat GHCR möglicherweise nur die Tags `edge` und `sha-*`. Pinne `latest` nicht, wenn dieser Tag in der Registry nicht existiert.

Die Images selbst zu bauen, braucht kein QEMU. `docker compose up --build` baut für die eigene Architektur des Hosts. Ein Fork, der Multi-Arch-Images veröffentlicht, sollte es so machen wie `publish-server-image.yml`: jede Architektur auf einem nativen Runner bauen (GitHub Actions bietet für öffentliche Repositories `ubuntu-24.04-arm`) und die Digests zu einem Manifest zusammenführen. QEMU-Emulation (`docker/setup-qemu-action`, `binfmt`) funktioniert weiterhin, wenn du keinen nativen arm64-Computer hast, ist aber um ein Vielfaches langsamer: Stunden statt Minuten für das Image `computer`.

Der Updater löst das neueste stabile Quell-Tag `vX.Y.Z` auf, rollt aber dessen Image `sha-<full-commit>` aus, nicht `latest` oder einen beweglichen Minor-Tag. Ein Registry-Tag ist kein OCI-Digest, und Personen mit Schreibrechten auf GHCR-Pakete können ihn ersetzen. Die Vertrauensgrenze bleiben also die Veröffentlichungs-Zugangsdaten dieses Repositorys. Der Workflow verkleinert diese Grenze durch SHA-gepinnte Actions, schreibgeschützte Pull-Request-Jobs, per Digest gepinnte Basis-Images, SBOM- und Provenance-Ausgabe und eine GitHub-Build-Attestierung. Wer Content-Adressierung auf Registry-Ebene braucht, kann `PAIBOT_IMAGE` außerhalb des automatischen Updaters auf einen geprüften Digest pinnen.

Der Rollback kontaktiert nie die Registry: Er rollt den vorherigen Tag aus dem lokalen Docker-Cache erneut aus, sodass ein späteres Verschieben von Tags den Inhalt des Rollbacks nicht ändern kann. Räume das vorherige Anwendungs-Image nicht auf, bevor das nächste Update angenommen wurde. Fehlt es, schlägt der Rollback sicher fehl, statt unter einem alten Tag neuen Inhalt zu ziehen.

Um die Registry zum ersten Mal zu füllen, starte den Workflow manuell (`workflow_dispatch`) oder pushe einen Tag `v*`. Ein manueller Lauf erzeugt `sha-<full-commit>`. Nur ein stabiler Tag `vX.Y.Z` (ohne Vorabversions-Suffix) erzeugt `latest`, und jeder Tag `v*` erzeugt Semver-Tags. Der Updater ignoriert Vorabversionen und verweigert den offiziellen Pfad, bis ein stabiles `vX.Y.Z` existiert.

## Updater-Sidecar

Compose-Produktiv-Deployments bieten ein optionales Profil `updater` in einem privaten Netzwerk `control`. Normale Deployments starten es nicht und brauchen seine Zugangsdaten nicht. Um es zu aktivieren, setze ein eigenes `PAIBOT_UPDATER_TOKEN` und starte das Profil ausdrücklich:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  --profile updater up -d --build updater
```

Er stellt `/health`, `/state`, `/plan`, `/apply` und `/rollback` unter `http://updater:7092` bereit, geschützt mit `PAIBOT_UPDATER_TOKEN`. Die Updates über die Operator-CLI oben brauchen ihn nicht. Der Sidecar ist für automatisches Anwenden und Zurückrollen über diese private HTTP-API da. Nur Deployment-Werkzeuge rufen ihn auf. App-Konten haben keinen Update-Endpunkt, und die Anwendungs-API erhält das Updater-Token nicht.

Die API kann sich nicht selbst aktualisieren – ihr Image hat kein `.git`, und nichts im Container würde sie neu starten. Die Arbeit geschieht deshalb in einem getrennten Container `updater`, der das Neuerstellen überlebt:

- _Offizielles Repository:_ löst das neueste stabile Release und seinen Quell-Commit mit `git ls-remote --tags` auf, pinnt den passenden vollständigen Image-Tag `sha-<commit>` in der `.env`, behält den ausgehenden Tag in `PAIBOT_IMAGE_TAG_PREVIOUS`, zieht das neue Image ausdrücklich und führt dann `up -d --wait --pull never` aus. Auf dem Server läuft kein Build.
- _Fork (fortgeschritten):_ Ein Fork hat keine veröffentlichten Images. Der Sidecar spult deshalb den Checkout in `PAIBOT_DEPLOY_DIR` per Fast-Forward vor und führt `up -d --build` aus. Das baut auf dem Server und dauert Minuten statt Sekunden. Richte ihn nur auf einen Fork, den du kontrollierst und geprüft hast – der Sidecar führt diese Compose-Datei über einen Docker-Socket mit Root-Rechten aus.

Updates und Rollbacks laufen nacheinander. Ein fehlgeschlagener Pull lässt laufende Dienste in Ruhe. Ein fehlgeschlagenes Neuerstellen stellt den vorherigen Pin in der Umgebung wieder her und versucht, das zwischengespeicherte vorherige Image erneut auszurollen. Ein fehlgeschlagener Fork-Build stellt auch den Branch und Commit von vor dem Update wieder her (auch wenn der Checkout gelang, der Merge aber nicht), damit ein späteres manuelles `--build` nicht die abgelehnte oder unbeabsichtigte Revision ausrollt. Datenbankmigrationen werden nicht rückgängig gemacht. Der Sidecar erstellt sich nie selbst neu, fasst nie Postgres oder Caddy an und führt nie Migrationen aus – diese Reihenfolge ergibt sich aus der Abhängigkeit der API vom Dienst `migrate`.

Nur `https://`- und `ssh://`-Git-Remotes werden akzeptiert. Merges sind nur per Fast-Forward möglich. Ein veränderter oder nicht versionierter Quellbaum lässt den Lauf sicher fehlschlagen, bevor etwas ausgeführt wird (das Dockerfile der Anwendung nutzt `COPY . .`).

## Geplante stabile Updates

Sowohl die Produktiv-Compose-Datei als auch `docker-compose.images.yml` ohne Checkout bieten das optionale Profil `updater`. Dieses Profil allein zu starten, aktiviert die Zeitplanung **nicht**. Es gewährt Docker-Zugriff mit Root-Rechten, lass es also ausgeschaltet, wenn du kein Update-Werkzeug willst.

Für eine Installation mit veröffentlichten Images unter Linux ergänze diese Einstellungen in der `.env` des Hosts:

```dotenv
COMPOSE_PROFILES=updater
PAIBOT_DEPLOY_DIR=/srv/paibot
PAIBOT_AUTO_UPDATE_INTERVAL_HOURS=6
```

Nimm für `PAIBOT_DEPLOY_DIR` das tatsächliche absolute Deployment-Verzeichnis. Pfade bei Docker Desktop brauchen die Zuordnung, die unten beschrieben ist. Der Installer erzeugt `PAIBOT_UPDATER_TOKEN` für neue Installationen. Bei einer älteren Installation hängst du ein eigenes Token an, ohne es auszugeben:

```bash
printf '\nPAIBOT_UPDATER_TOKEN=%s\n' "$(openssl rand -hex 32)" >> .env
```

Behalte ein vorhandenes Token. Nutzt dein Stack ein Overlay, setze `PAIBOT_COMPOSE_FILE` auf dieselbe geordnete Dateiliste, die du manuell nutzt, zum Beispiel `docker-compose.images.yml:docker-compose.override.yml`. Der Images-Stack zieht das Computer-Image und erstellt standardmäßig seinen einmaligen Pull-Stub zusammen mit dem Supervisor neu. Vorhandene Bot-Computer laufen weiter. Starte dann den Updater im Deployment-Verzeichnis:

```bash
docker compose --env-file .env -f docker-compose.images.yml up -d updater
docker compose --env-file .env -f docker-compose.images.yml logs --tail 50 updater
```

Für einen Quellcode-Checkout nutzt du die Produktiv-Compose-Datei, nicht den Entwicklungs-Stack `docker-compose.yml`. Steige mit dem oben beschriebenen manuellen Update-Ablauf auf veröffentlichte stabile Anwendungs-Images um, bevor du die Zeitplanung aktivierst. Das laufende Image muss dem zwischengespeicherten Quell-Commit-Image entsprechen. Aus dem Quellcode gebaute oder überschriebene Images mit anderen Bytes erfordern eine manuelle Migration. Der Updater weist diese Bytes nie einem gemeinsamen veröffentlichten Release-Tag zu.

Starte den Updater dann mit `-f infra/compose/docker-compose.prod.yml --profile updater` und baue oder ziehe sein Image ausdrücklich, wie oben beschrieben. Aktiviere geplante Updates nicht auf einem Server, der schon über CI-Deployments verwaltet wird.

Die erste Prüfung läuft sechs Stunden nach dem Start, danach sechs Stunden nach dem Ende jeder Prüfung. Gültige Intervalle sind 1–168 ganze Stunden, `0` schaltet die Zeitplanung aus. Die Prüfungen nutzen nur das neueste stabile Tag `vX.Y.Z` des offiziellen Repositorys, lösen es in einen vollständigen Image-Tag des Quell-Commits auf und nutzen den vorhandenen Weg aus Anwenden, Health-Prüfung und Wiederherstellung. Vorabversionen und Main-Builds werden nie geplant. Für eigene Image-Repositories ist die Zeitplanung ausgeschaltet, mit einer Warnung beim Start und einem `autoUpdateDisabledReason` in `/state`. Die manuellen Steuerungen bleiben für Deployments verfügbar, die solche Repositories schon nutzen. Das Computer-Repository zu wechseln, ist eine Migration, die du als Betreiber verantwortest: Erstelle den Supervisor mit dem neuen Repository neu und prüfe die dazu passenden Images, bevor du die Updater-Steuerungen nutzt. Der Updater lehnt eine Abweichung zwischen seinem konfigurierten Repository und dem laufenden Supervisor ab. Ist alles schon aktuell, wird nichts neu erstellt. Die erste Prüfung kann Auswahlen von `latest` auf vollständige Release-Commit-Tags abgleichen, auch wenn die Bytes der Images übereinstimmen. Das pinnt die künftigen Computer des Supervisors auf dieses Release. Spätere Prüfungen erstellen keine Dienste neu, solange diese Auswahlen aktuell bleiben. Jede Prüfung validiert die Image-Repositories des Deployments neu. Ein laufendes Update behält diese validierte Repository-Auswahl für Pulls, Neuerstellen, Wiederherstellung und Aufräumen. Geplante Updates folgen stabilen Quell-Commits, nicht Änderungen an Registry-Digests. Ein Image für denselben Quell-Commit neu zu bauen oder neu zu veröffentlichen, löst kein Deployment aus. Veröffentliche ein neues stabiles Release aus einem neuen Commit, um diese Image-Änderungen automatisch auszurollen. Eine fehlgeschlagene Prüfung loggt ihren Wiederherstellungsstatus, die Empfehlung zur Wiederherstellung und die Diagnose der fehlgeschlagenen Schritte und prüft nach dem eingestellten Intervall erneut. Es gibt keine enge Wiederholungsschleife. Der Updater wartet beim geordneten Herunterfahren auf ein laufendes geplantes Update.

Beim Stack mit veröffentlichten Images sind Anwendungs- und Computer-Images auf den vollständigen Tag `sha-<commit>` desselben Releases gepinnt. Der Updater zieht beide, bevor er Dienste neu erstellt. Ein Release, dessen Computer-Image noch nicht fertig veröffentlicht ist, lässt die laufenden Dienste also in Ruhe. Neue Bot-Computer nutzen dieses gepinnte Image statt eines beweglichen Caches `computer:latest`. Vorhandene Bot-Computer laufen weiter. Die aktuellen und vorherigen Computer-Pins werden neben den Anwendungs-Pins festgehalten und beim Rollback gemeinsam wiederhergestellt, ohne die Registry zu kontaktieren. Der Computer-Stub nutzt `pull_policy: missing`, sodass gewöhnliche Pulls und erneute Läufe des Installers lokal zwischengespeicherte Rollback-Images wiederverwenden. Nach erfolgreichen Updates entfernt das Aufräumen veraltete Release-Images von Anwendung und Computer sowie Cache-Tags der Computer. Es behält aktuelle und vorherige Images, Cache- oder Operator-Tags, Images, die Container nutzen, und Images, die laufende Supervisoren ausgewählt haben. Das automatische Aufräumen von Images wird übersprungen, wenn Container eines anderen Projekts oder eines Stacks ohne Label vorhanden sind. Verwaltete Bot-Computer schalten das Aufräumen nicht ab: Docker behält jedes Image, das ein laufender oder gestoppter Container nutzt. Gemeinsam genutzte Hosts brauchen eine vom Betreiber verwaltete Aufbewahrung von Images, weil sich die Rollback-Pins anderer Stacks nicht aus den laufenden Images ableiten lassen.

Bevor der Updater Pins ändert, prüft er die laufende Anwendung gegen das lokale Image des Quell-Commits und zieht diese Baseline aus der Registry, wenn sie nicht zwischengespeichert ist. Stimmen die App-Laufzeiten und die verwalteten Computer-Referenzen schon mit dem Release überein, werden veraltete Compose-Pins ohne Deployment angeglichen. Eine geplante Image-Wiederherstellung wird nur aus einem eindeutigen, einheitlichen vorherigen Release versucht. Eine fehlgeschlagene Reparatur des aktuellen Releases oder eine gemischte Laufzeit erfordert manuelles Eingreifen. Das erneute Versuchen des fehlgeschlagenen Ziels wird nicht als Wiederherstellung eines vorherigen Releases beschrieben. Datenbankmigrationen werden durch die Wiederherstellung von Images nie rückgängig gemacht.

Um die Zeitplanung zu pausieren, setze `PAIBOT_AUTO_UPDATE_INTERVAL_HOURS=0` in der `.env` und führe dann denselben Befehl `up -d updater` aus. Setze den Wert zurück auf `6` und erstelle den Updater neu, um fortzufahren. Pausiere vor einem manuellen Rollback, sonst wendet die nächste geplante Prüfung das neuere Release wieder an. `/state` meldet `autoUpdateIntervalHours` neben dem letzten Update-Ergebnis. Die vorhandenen Endpunkte `/apply` und `/rollback` funktionieren auch, wenn die Zeitplanung ausgeschaltet ist.

Der Images-Stack veröffentlicht keinen Updater-Port und leitet seine Steuer-API nicht über die Anwendungs-API. Führe diese Befehle im Deployment-Verzeichnis aus, um sie **im** Updater-Container aufzurufen. Sie lesen das Token aus der Umgebung des Containers, ohne es auszugeben oder in Befehlszeilenargumente zu schreiben:

```bash
# Inspect the schedule and last update result.
docker compose --env-file .env -f docker-compose.images.yml exec -T updater node -e '
fetch("http://127.0.0.1:7092/state", {
  headers: {authorization: "Bearer " + process.env.PAIBOT_UPDATER_TOKEN}
}).then(async response => {
  console.log(await response.text());
  if (!response.ok) process.exitCode = 1;
}).catch(error => { console.error(error.message); process.exitCode = 1; });'

# After pausing scheduling as described above, restore the previous cached application image.
docker compose --env-file .env -f docker-compose.images.yml exec -T updater node -e '
fetch("http://127.0.0.1:7092/rollback", {
  method: "POST",
  headers: {authorization: "Bearer " + process.env.PAIBOT_UPDATER_TOKEN}
}).then(async response => {
  const result = await response.json();
  console.log(JSON.stringify(result, null, 2));
  if (!response.ok || result.ok === false) process.exitCode = 1;
}).catch(error => { console.error(error.message); process.exitCode = 1; });'
```

Für ein manuelles stabiles Update mit dem zweiten Befehl änderst du den Pfad in `/apply` und fügst `"content-type": "application/json"` zu seinen Headern und `body: JSON.stringify({repoUrl: "https://github.com/oliverhees/paibot", branch: "main"})` zu seinen Fetch-Optionen hinzu. Das offizielle Repository wählt weiterhin stabile Releases aus. `main` wählt hier kein Image eines Main-Builds. Lass das Updater-Profil mit dem Intervall `0` laufen, um nur diese manuellen Steuerungen zu nutzen. Ein vom Operator ausgelöstes `/apply` nutzt nicht die Prüfung des Planers auf stabile Quellen. Lies also die Release-Notes und prüfe die Kompatibilität der Datenbank, bevor du einen Build von `edge` oder einen unbekannten Build manuell auf stabil umstellst. Lies die Empfehlung zur Wiederherstellung im Ergebnis, wenn ein Update oder Rollback fehlschlägt. Keiner der beiden Vorgänge macht Datenbankmigrationen rückgängig.

Anwendungs-Updates ersetzen weder den Updater selbst noch Compose-Dateien, Postgres-Hauptversionen oder vorhandene Container der Bot-Computer. Lies die Release-Notes auf Änderungen, die manuelle Einrichtung erfordern, und behalte Datenbank-Backups: Die Wiederherstellung von Anwendungs-Images macht Datenbankmigrationen nie rückgängig. Die Zeitplanung prüft den Quell-Commit jedes laufenden Anwendungsdienstes im Update-Plan gegen die offiziellen stabilen Release-Tags, bevor sie etwas zieht oder neu erstellt. Eine aktuelle API allein reicht nicht: Veraltete oder fehlende Partnerdienste werden abgeglichen, wobei der vorherige Release-Pin erhalten bleibt, wenn sich das gewählte Release nicht geändert hat. Ein Build von `edge`, eine Vorabversion oder ein unbekannter Build kann nicht unbeaufsichtigt durch ein älteres stabiles Release ersetzt werden, selbst wenn die `.env` so bearbeitet wurde, dass dort `latest` steht. Bestehende Installationen auf `edge` müssen die Release-Notes prüfen und manuell auf ein kompatibles stabiles Release umsteigen, bevor die Zeitplanung weitermachen kann.

## Das Deploy-Verzeichnis muss ein einziger Pfad sein

`PAIBOT_DEPLOY_DIR` wird im Updater unter demselben Pfad eingebunden (Bind-Mount), unter dem es gelesen wird (`${PAIBOT_DEPLOY_DIR}:${PAIBOT_DEPLOY_DIR}`). Das ist tragend und nicht bloß ordentlich. Die Produktiv-Compose-Datei setzt beide Seiten standardmäßig auf `/srv/paibot`. Setze die Variable für jedes andere Layout. Führt der Updater `docker compose -p <project> --file $PAIBOT_DEPLOY_DIR/infra/compose/docker-compose.prod.yml up -d` aus, löst die Compose-CLI _im_ Container die relativen Bind-Mounts dieser Datei – `../../.env`, `./Caddyfile.prod` – gegen diesen Pfad auf und gibt die Ergebnisse an den Daemon. Der Daemon muss dieselben Zeichenketten auflösen können, sonst legt er stillschweigend leere Verzeichnisse an, wo deine `.env` und das Caddyfile liegen sollten. Compose stellt den wirksamen Wert von `-p` für die Interpolation bereit, übernimmt ihn aber nicht automatisch in die Umgebung eines Containers. Die Produktivdatei weist deshalb `COMPOSE_PROJECT_NAME` dem Updater ausdrücklich zu. Ein eigenständiger Sidecar kann stattdessen `PAIBOT_COMPOSE_PROJECT_NAME` setzen. Der letzte Rückfall ist `paibot-prod`. Ohne diese Weitergabe bliebe ein Stack, der mit `-p something-else` gestartet wurde, unberührt, während daneben ein zweites Projekt mit einem neuen, leeren Postgres-Volume hochkäme.

Der Wert muss deshalb der Pfad sein, den **der Daemon** sieht, und der ist nicht immer der Pfad, den deine Shell sieht:

- **Linux.** Der Daemon teilt sich das Dateisystem des Hosts, die Antwort ist also der Pfad des Checkouts: `/srv/paibot` ist das Standard-Layout und das unterstützte Produktiv-Layout. Setze `PAIBOT_DEPLOY_DIR` ausdrücklich, wenn der Checkout woanders liegt.
- **Docker Desktop (Windows/macOS).** Der Daemon läuft in einer VM, die dein Laufwerk an anderer Stelle einbindet. Unter Windows erscheint `C:` unter `/run/desktop/mnt/host/c`, ein Checkout in `C:\Users\you\paibot` ist also `PAIBOT_DEPLOY_DIR=/run/desktop/mnt/host/c/Users/you/paibot`. Das Git auf dem Host nutzt vielleicht `core.autocrlf=true`. Der Updater ignoriert Diffs, die nur CR betreffen, sodass das `/apply` nicht blockiert. Prüfe den Mount vor dem Deployment:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml \
  --profile updater run --rm updater \
  sh -c 'git -C "$PAIBOT_DEPLOY_DIR" log --oneline -1'
```

Das muss den HEAD deines Checkouts ausgeben. Die beiden naheliegenden falschen Antworten scheitern beide: Ein nativer Windows-Pfad wird vom Daemon abgelehnt (`mount denied: … too many colons`, weil der Doppelpunkt des Laufwerksbuchstabens mit dem Trennzeichen des Bind-Mounts kollidiert), und `/mnt/c/...` scheitert _stillschweigend_ – der Container startet, der Mount ist ein leeres Verzeichnis, und der Updater meldet einfach keinen Checkout.

## Deployments mit Compose-Overlay

`PAIBOT_COMPOSE_FILE` nimmt eine Liste, getrennt so wie bei `COMPOSE_FILE` von Compose selbst (standardmäßig `:` oder was `COMPOSE_PATH_SEPARATOR` sagt). Jeder Eintrag wird zu einem eigenen `--file`, in der angegebenen Reihenfolge, sodass der Updater denselben Stack abgleicht, den die Betreiber von Hand ausführen:

```
PAIBOT_COMPOSE_FILE=infra/compose/docker-compose.prod.yml:ops/compose/overlay.yml
```

Jeder Eintrag wird einzeln validiert und muss innerhalb von `PAIBOT_DEPLOY_DIR` bleiben.

Fügt das Overlay einen Dienst hinzu, der aus dem Anwendungs-Image gebaut wird, benenne ihn in `PAIBOT_UPDATE_SERVICES` (kommagetrennt), damit er mit dem Rest gezogen, neu erstellt und zurückgerollt wird. Sonst lässt ein Update diesen Dienst mit dem vorherigen Code weiterlaufen:

```
PAIBOT_UPDATE_SERVICES=supervisor
```

Diese Namen werden an die eingebauten `api`, `worker`, `web` angehängt und ersetzen sie nie, sodass kein Wert hier einen Kerndienst aus einem Update herausnehmen kann.

## Die Rechte des Updaters

Der Updater hält den Docker-Socket, der auf dem Host root-gleich ist. Er ist so eng eingegrenzt, wie das zulässt:

- Keine `ports`, es wird also nichts auf dem Host veröffentlicht.
- Nur im eigenen Netzwerk `control`, das er sich mit der API teilt. Caddy hängt nicht daran, der Reverse-Proxy hat also keine Route zum Updater.
- Jede Route außer `/health` verlangt das gemeinsame Bearer-Token, das in konstanter Zeit verglichen wird.
- Die Prozessumgebung enthält nur Updater-Einstellungen (`PAIBOT_UPDATER_TOKEN`, Deploy-Pfad, Image-Name, Projektname). Geheimnisse der Anwendung bleiben in der eingebundenen `.env`, die Compose für die Interpolation liest. Sie werden nicht in diesen Container geladen.
- Die Docker-CLI liegt nur im Updater-Image. Die Container api, worker und web behalten `cap_drop: ALL` und haben keinen Socket.

Um das Profil `updater` zu aktivieren, muss `PAIBOT_UPDATER_TOKEN` ein eigener Zufallswert sein (in Produktion mindestens 32 Zeichen). Er muss sich von `BETTER_AUTH_SECRET`, `SANDBOX_SUPERVISOR_TOKEN` und `SCREEN_PROXY_SECRET` unterscheiden. Lass das Profil ausgeschaltet, wenn du die Fähigkeit lieber nicht gewähren willst.
