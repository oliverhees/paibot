<!-- Übersetzt aus docs/self-host-observability.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Logs und Überwachung

[English](../self-host-observability.md)

Sammle Logs, Fehler, Traces und Produkt-Analysen und lass dich bei Sicherheitsereignissen und Problemen am Host
alarmieren.

## Logging

Backend-Dienste schreiben strukturierte Logs nach stdout. `LOG_LEVEL` ist `debug`, `info`, `warn`, `error` oder `off`
(Standard `info`). In Produktion gilt standardmäßig `LOG_FORMAT=json`. In der Entwicklung gilt standardmäßig `pretty`,
außer du setzt `json` oder `pretty`.

Axiom ist optional. Setze `AXIOM_TOKEN` und `AXIOM_DATASET` beide, um in einen gemeinsamen Datensatz zu schreiben.
Die Dienste setzen `service.name` (`paibot-api`, `paibot-worker`, `paibot-sandbox-supervisor`, `paibot-updater`).
Eine unvollständige Axiom-Konfiguration schreibt einmal eine Warnung und bleibt aus. `AXIOM_EDGE` ist ein regionaler
Hostname. `AXIOM_EDGE_URL` muss https sein und gewinnt, wenn beide gesetzt sind.

## Ereignisse zur Computernutzung

Die Computernutzung wird an mehreren Grenzen erfasst:

- `run.computer`: ein Eintrag pro Ausführungsversuch, auch für Läufe, die nie einen Computer anfordern
  (`reason=none`). Sonst ist `reason` `tool`, `takeover` oder `script`. `tool` ist ein eingebauter Name aus einer
  Freigabeliste, und `trigger` nennt die Quelle des Laufs: Nutzer, Routine oder andere. Entferne beim Zählen von
  Läufen doppelte `run.id`, denn ein Lauf kann mehrere Versuche haben.
- `computer.requested`: die erste Computernutzung in einem Versuch, mit Grund, Werkzeug und Auslöser.
- `computer.provisioned`: abgeschlossene Einrichtung, mit `operation=create`, `resume` oder `reuse` und
  `durationMs`. Eine Einrichtungsanfrage kann einen schon laufenden Computer wiederverwenden, ohne einen Start zu
  verbrauchen.
- `sandbox.start`: die tatsächlichen Anfragen `create`, `resume` und `recover` an Boat, auch Starts während der
  Vorbereitung oder nachdem der Anbieter einen Computer ablaufen ließ. `outcome=accepted` heißt, dass der Anbieter die
  Anfrage angenommen hat, nicht, dass alle späteren Einrichtungsschritte gelungen sind. `rate_limited` und `failed`
  sind eigene Ergebnisse. Zähle angenommene Creates und Resumes als Startnutzung. Wiederherstellungen werden getrennt
  gezeigt, weil es vom Anbieter abhängt, wie sie aufs Kontingent angerechnet werden.
- `computer.suspended`: erfolgreiches Anhalten wegen Leerlauf oder Grenze für aktive Zeit, mit der aktiven Dauer.
- `sandbox.wait`: Wartezeiten auf Bereitschaft und Stopp beim Anbieter, mit Sandbox-ID, Zustand, Hydration,
  Snapshot-Status und Zeitstempeln, Stopp-Status und Zeitstempeln sowie der vergangenen Zeit. Unveränderte Abfragen
  erzeugen keine zusätzlichen Zeilen. Fortschreitende Zeitstempel von Snapshot- oder Stoppversuchen zählen als
  Änderung. Ein sofortiger Erfolg erzeugt keine Zeile. Wer eine Wiederherstellung aufgibt oder einen Stopp erzwingt,
  erfasst den zuletzt gesehenen Zustand und die vergangene Zeit. Fehler beim Warten sind Warnungen, weil
  Hintergrundjobs es erneut versuchen können. Schlägt eine angeforderte Wiederherstellung oder Aktualisierung fehl,
  weil ihr Anbieter nicht verfügbar ist oder nicht antwortet, meldet sie dem optionalen Fehler-Collector einen
  festen Fehlergrund mit Korrelations-IDs für Computer und Bot. Fehlertext des Anbieters und Ursachenketten sind in
  dieser Meldung nicht enthalten.
- `computer.maintenance_refused`: eine Wiederherstellung oder Aktualisierung, die als beschäftigt abgelehnt wurde,
  mit ihrem Schutzgrund sowie dem Zustand des Computers und der Steuerungs-Reservierung, wie sie zuletzt gelesen
  wurden. Ein abgelehnter bedingter Zugriff heißt, dass sich der Zustand geändert haben kann oder ein aktiver Lauf
  oder ein Ausführungs-Lease die Wartung verhindert hat.
- `computer.checkpoint_skipped`: ein Ersatz, der vom zuletzt gespeicherten Arbeitsbereich weitermacht, nachdem ein
  Checkpoint fehlgeschlagen oder die alte Sandbox verschwunden ist, mit der Aktion und der Zeit der letzten
  Speicherung des Arbeitsbereichs.

Diese Einträge nutzen feste Metadaten, undurchsichtige Korrelations-IDs, Dauern und Wahrheitswerte. Sie fügen keine
Prompts, Antworten, Dateinamen, Dateiinhalte, Befehlsargumente oder Zugangsdaten hinzu. Trace-Felder von Anfragen
und Jobs verbinden Starts, die nicht zu einem Lauf gehören, mit der API-Route oder dem Hintergrundjob, der sie
ausgelöst hat. Axiom ist ein zusätzliches Ziel für dieselben Logs. Diese Ereignisse brauchen keine weiteren
Schlüssel, wenn das Einspielen eingerichtet ist.

Setze zum Beispiel deinen eigenen Datensatz in diese APL-Abfragen ein:

```apl
['YOUR_DATASET']
| where message == 'sandbox.start'
| summarize requests=count() by provider, operation, outcome
```

```apl
['YOUR_DATASET']
| where message == 'computer.requested'
| summarize requests=count() by trigger, reason, tool
```

```apl
['YOUR_DATASET']
| where message == 'run.computer'
| summarize attempts=count(), withoutComputer=countif(reason == 'none') by trigger
```

Beobachte angenommene Starts pro Stunde und Tag, Ablehnungen wegen Ratenbegrenzung, die Werkzeuge der ersten Nutzung
und den Anteil der Versuche ohne Computer, bevor du `SANDBOX_IDLE_MS` anpasst. Ein längeres Leerlauf-Fenster
verringert Resumes zwischen nahe beieinander liegenden Nutzungen, erhöht aber die abgerechnete Laufzeit. Eine
Änderung entfernt keine unnötigen Starts, die von Werkzeugen ausgelöst werden. Für das Kontingent bleiben die
Grenzen des Anbieters über ein gleitendes Zeitfenster maßgeblich.

## Browser-Speicher

Auf Boat-Computern erfasst `computer.page_browser_health` den verfügbaren und gesamten Speicher der Gast-VM in Bytes
zusammen mit der Zahl offener Tabs für den Browser auf dem Bildschirm des Werkzeugs. Erfolgreiche Aufrufe von
`browser_navigate`, `browser_snapshot` und `browser_act` melden höchstens einmal pro Browser, Minute und Prozess. Ein
Ereignis `computer.page_browser_failed` enthält dieselben Messwerte, wenn der Helfer sie geliefert hat. Ein Aufruf,
der das Zählen der Tabs nicht abschließen konnte, meldet nur den Speicher. Ältere Helfer melden Fehler ohne diese
Messwerte, bis der Computer den neuen Helfer vorbereitet.

Nutze `sandbox.provider_ref`, um die VM im Dashboard des Anbieters zu finden, und `sandbox.id`, um zugehörige
PaiBot-Fehler zu finden. Die Speicherwerte umfassen den ganzen Gast. Prüfe also die Prozessliste, wenn der Speicher
sinkt, während die Zahl der Tabs gleich bleibt. Die Messungen decken die Aktivität der Seiten-Werkzeuge ab.

Stelle zum Beispiel beide Reihen für eine betroffene Sandbox in Axiom dar:

```apl
['YOUR_DATASET']
| where message in ('computer.page_browser_health', 'computer.page_browser_failed')
| where ['sandbox.id'] == 'SANDBOX_ID'
| summarize availableBytes=min(['computer.memory.available_bytes']),
    openTabs=max(['browser.tabs']) by bin(_time, 1m)
```

Für einen Alarm such zuerst nach anhaltend wenig verfügbarem RAM über mehrere gemessene Minuten für dieselbe Sandbox.
Nutze die Zahl der Tabs als Hinweis bei der Diagnose.

## Geplante Routinen

`routine.paused_after_failures` erfasst eine automatische Pause mit `routine.id`, `space.id`, `bot.id`,
`routine.failure_count` und einem festen `run.failure_kind`. Alarmiere auf dieses Ereignis, wenn ein Betreiber
Routinen prüfen soll, die Aufmerksamkeit brauchen.

Für Routinen, die weiterlaufen, gruppiere `agent.tool.completed`-Ereignisse mit `tool.outcome=error` nach
`routine.id` und `tool`. Zähle verschiedene `run.id`-Werte in einem kurzen Zeitfenster, damit mehrere Wiederholungen
in einem Lauf nicht wie ein fehlschlagender Zeitplan aussehen. Shell-Exits ungleich null zählen als Werkzeugfehler.
Nutze `run.trigger`, um interaktive und geplante Läufe zu vergleichen. Ein abgeschlossener Lauf kann trotzdem
fehlgeschlagene Werkzeugaufrufe haben, und wiederholte Werkzeugfehler verdienen eine Untersuchung, auch wenn der Lauf
endet. Diese Logs enthalten keine Werkzeug-Eingaben, -Ausgaben oder Fehlertexte.

## Fehlerberichte

Fehlerberichte an Sentry oder einen Sentry-kompatiblen Collector wie GlitchTip sind optional:

- `SENTRY_DSN` meldet `error`-Logs des Backends mit der Ausnahmekette, `service` und den IDs von Anfrage oder Job als
  Tags. Nicht abgefangene Ausnahmen werden vor dem Beenden gemeldet.
- `SENTRY_BROWSER_DSN` meldet Fehler der Web-App. Der Browser liest ihn beim Start aus `/api/monitoring/config` und
  schickt Berichte an `/api/monitoring/tunnel`. Die API leitet nur Umschläge weiter, die an diesen DSN adressiert
  sind. Nutze ein anderes Projekt als für `SENTRY_DSN`.
- `SENTRY_ENVIRONMENT` benennt das Deployment. `SENTRY_RELEASE` ist standardmäßig der `GIT_SHA` des Images.

Desktop und Mobile nutzen den `SENTRY_BROWSER_DSN` des verbundenen Servers. Electron sendet Absturz-Metadaten ohne
Speicherabbilder. Native Fehlerberichte auf dem Handy brauchen eine neu gebaute App. Expo Go wird nicht unterstützt.
Für lesbare Absturz-Stacks auf dem Handy baue mit `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` und optional
`SENTRY_URL`, um Symbole hochzuladen.

Keines der beiden SDKs sendet Cookies, Header, Anfrage-Inhalte, Nutzeridentität, Konsolenausgabe oder Log-Kontext. Ist
`ANALYTICS_PSEUDONYM_SECRET` gesetzt, tragen Berichte einen mit Schlüssel berechneten Hash der ID der angemeldeten Person,
damit der Collector betroffene Nutzer zählen kann. Die echte ID, E-Mail-Adresse und IP-Adresse werden nie gesendet,
und der Browser bekommt seinen Hash von der API. Ohne DSN sind Fehlerberichte aus. Ein ungültiger DSN schreibt eine
Warnung und bleibt aus.

Compose gibt diese Werte an API, Worker, Supervisor und Updater weiter. Computer-Container und Kind-Befehle des
Updaters bekommen sie nicht.

## Tracing

Setze `OTEL_EXPORTER_OTLP_ENDPOINT` im Worker, um optionale OpenTelemetry-Traces einzuschalten (zum Beispiel
`http://otel-collector:4318`). Der OTLP/HTTP-Exporter hängt `/v1/traces` an den Basis-Endpunkt an und beachtet die
üblichen `OTEL_EXPORTER_OTLP_HEADERS` (durch Kommas getrennte `key=value`-Paare) und `OTEL_SERVICE_NAME` (Standard
`paibot-worker`). Worker in Compose lesen diese Einstellungen aus `.env`. Ist der Endpunkt leer oder nicht gesetzt,
wird kein Tracing-SDK geladen oder gestartet. Für den Betrieb von PaiBot sind kein Collector und kein gehosteter
Dienst nötig.

Traces enthalten einen `paibot.agent.run`-Span mit `pi.ai.request`-Spans für Modellaufrufe und `pi.agent.tool`-
Schritten, mit Dauer, Token-Nutzung, Kosten (wenn bekannt) und Status für Erfolg oder Fehler. Jeder Span trägt
`paibot.bot.id`, `paibot.run.id` und `paibot.routine.id`, wenn der Lauf zu einer Routine gehört. Modellaufrufe von
Helfern übernehmen dieselbe Korrelation. Pi 0.87.1 stellt eingebaute Telemetrie über seinen neueren Harness bereit.
Der ältere Agent-Adapter von PaiBot bildet seinen Modell- und Werkzeug-Lebenszyklus über denselben
Telemetrie-Vertrag von Pi ab.

Prompt, Antwort, Werkzeug-Argumente und Werkzeug-Ergebnisse sind standardmäßig nicht enthalten.
`OTEL_CAPTURE_CONTENT=true` nimmt sie auf. Schalte das nur mit einem vertrauenswürdigen Collector und passender
Aufbewahrung und Zugriffskontrolle ein, denn diese Inhalte können Geheimnisse oder personenbezogene Daten enthalten.
Unbekannte Attribute sowie Meldungen und Stacks von Ausnahmen bleiben ausgeschlossen. Der Export läuft gebündelt,
nach bestem Bemühen, und wird beim Herunterfahren des Workers geleert. Fehler des Collectors lassen keine Läufe
fehlschlagen.

Die üblichen `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` und `OTEL_EXPORTER_OTLP_TRACES_HEADERS` werden ebenfalls
durchgereicht, für einen Collector, der Traces unter einer anderen Adresse annimmt.

Traces werden als JSON gesendet. Für einen Collector, der nur Protobuf annimmt, setze
`OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf` oder `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL`, um es nur für Traces zu
wählen. gRPC wird nicht unterstützt.

Ein Worker, der Traces nicht zustellen kann, schreibt einmal `OTLP trace export failed` ins Log und erst wieder,
nachdem zwischendurch ein Export gelungen ist.

## Produkt-Analysen

Produkt-Analysen sind standardmäßig aus. Um den PostHog-Adapter einzuschalten, setze in API und Worker
`ANALYTICS_PROVIDER=posthog`, `ANALYTICS_KEY` auf ein Capture-Token des Projekts und `ANALYTICS_HOST` auf den
HTTPS-Host für das Einspielen (Standard `https://us.i.posthog.com`). Setze außerdem `ANALYTICS_PSEUDONYM_SECRET` auf
einen zufälligen Wert, der nur auf dem Server liegt (`openssl rand -hex 32`), gleich in API und Worker. Behalte ihn,
wenn du das öffentliche Capture-Token austauschst, damit die Identitäten von Nutzern und Ereignissen gleich bleiben.
Schicke dieses Geheimnis nie an den Browser oder den Collector. Setze `ANALYTICS_PROVIDER=none`, um die Analysen
auszuschalten. Die öffentliche Website nutzt ihre eigene Konfiguration `PUBLIC_POSTHOG_KEY`.

Das Backend sendet Kontoerstellung, Sitzungserstellung, feste Bildschirmnamen, Nachrichtenzahlen sowie Start und
Ergebnis von Läufen. Lauf-Ereignisse enthalten die gemeinsame Aufzählung der Auslöser. Die Analysen lesen oder
klassifizieren keinen Fehlertext. Nutzerkennungen werden mit dem Geheimnis, das nur auf dem Server liegt,
pseudonymisiert. Es werden keine Namen, E-Mail-Adressen, Prompts, Antworten, Nachrichtentexte, DOM, URLs,
Suchparameter, Dokumentinhalte, Anfrage-Metadaten oder rohe Fehler exportiert. Es gibt kein Analyse-SDK im Browser
oder auf dem Handy, keine automatische Erfassung, keine Sitzungsaufzeichnung und kein Skript von Dritten. Web,
Electron und Mobile senden nur feste Aufzählungswerte für Bildschirm und Oberfläche an die angemeldete API.
Lebenszyklus-Ereignisse kommen vom gemeinsamen Backend. Das funktioniert über alle Clients, ohne einem Collector
Zugriff auf ihre Inhalte zu geben. Lokale und selbst gehostete Installationen bleiben aus, bis ihr Backend
eingerichtet ist.

Die Zustellung geschieht nach bestem Bemühen: Der Speicher ist begrenzt, Anfragen haben Zeitlimits, und beim
Herunterfahren werden offene Ereignisse gesendet. Ein Fehler der Analysen lässt keine Produktfunktion fehlschlagen.
Das ist kein dauerhafter Prüfpfad, und Ereignisse von vor dem Einschalten werden nicht nachgeliefert.

## Sicherheitsereignisse

API und Worker hängen eine Zeile an `security_events` an und schreiben eine Logzeile `security.event` für:

- Registrierung, Anmeldung, Abmeldung und fehlgeschlagene Anmeldung oder Registrierung
- widerrufene Sitzungen, Änderungen an Passwort und Passkeys sowie Kontolöschung
- Konten, die der Identitätsanbieter deaktiviert oder reaktiviert hat
  ([SCIM](./self-host-accounts.md#verzeichnis-bereitstellung-scim))
- Zugangsdaten für Modelle, MCP, Connectoren, Stimme, Gedächtnis und Geheimnisse, die angelegt, geändert oder
  entfernt wurden
- Änderungen an Einstellungen der Installation, Freigabe-Entscheidungen und Änderungen an Freigaberegeln
- abgelehnte private oder interne Ziele (`egress.refused`) und Treffer der Ratenbegrenzung bei der Anmeldung

Jedes Ereignis enthält Nutzer, Space, Client-Adresse, User-Agent, Zeit und einige Kennungen. Ereignisse enthalten nie
Nachrichteninhalte, Geheimnisse oder Tokens. Zeilen, die älter als `SECURITY_EVENT_RETENTION_DAYS` sind (Standard
90), werden gelöscht, und Postgres lehnt Änderungen an den übrigen Zeilen ab. Die eigenen Ereignisse eines Kontos
werden außerdem ins [Audit-Log](./self-host-audit-log.md) seiner Organisation geschrieben.

Betreiber lesen aktuelle Ereignisse mit Datenbank- oder Log-Werkzeugen auf dem Server. Frage zum Beispiel Postgres
ab:

```bash
docker compose --env-file .env -f infra/compose/docker-compose.prod.yml exec postgres \
  psql -U paibot -d paibot -c 'SELECT "createdAt", type, ip, "userId", "userAgent", metadata
  FROM security_events ORDER BY "createdAt" DESC LIMIT 50'
```

Caddy schreibt für jede Anfrage eine JSON-Zeile ins Zugriffslog auf stdout. Die Zeilen enthalten keine
`Authorization`-, `Cookie`- und `Set-Cookie`-Header, und Tokens in URLs werden durch `REDACTED` ersetzt. Docker
rotiert Container-Logs und verwirft sie, wenn es einen Container neu erstellt. Um die Zeilen von Caddy zu behalten,
schick die stdout der Container mit einem Collector an dein Log-Ziel. Sicherheitsereignisse erreichen das Ziel über
den eigenen Log-Versand der API, und Postgres behält sie ebenfalls.

## Worauf du alarmieren solltest

Die Abfragen unten sind Pseudo-SQL über die JSON-Logzeilen. Übertrage sie also auf dein Log-Ziel. Die Feldnamen sind
die wörtlichen Schlüssel jeder Zeile: `message`, `security.event.type`, `client.ip`, `user_agent.original`,
`user.id` und das Objekt `security.event.metadata`. Passe die Schwellen an deinen Verkehr an.

Viele Registrierungen von einer Adresse:

```sql
SELECT "client.ip", count(*) FROM logs
WHERE message = 'security.event' AND "security.event.type" = 'auth.sign_up'
GROUP BY "client.ip", bucket(1 hour) HAVING count(*) > 3
```

Passwort-Raten, von einer Adresse und über viele:

```sql
SELECT "client.ip", count(*) FROM logs
WHERE "security.event.type" IN ('auth.sign_in.failed', 'rate_limit.hit')
GROUP BY "client.ip", bucket(15 minutes) HAVING count(*) > 10;

SELECT count(DISTINCT "client.ip") FROM logs
WHERE "security.event.type" = 'auth.sign_in.failed'
GROUP BY bucket(15 minutes) HAVING count(*) > 50
```

Abtasten interner Adressen. Jeder Treffer verdient einen Blick:

```sql
SELECT "user.id", "security.event.metadata.host", "security.event.metadata.reason", count(*)
FROM logs WHERE "security.event.type" = 'egress.refused'
GROUP BY 1, 2, 3
```

Skript-Clients auf Konto-Routen:

```sql
SELECT "client.ip", "user_agent.original", count(*) FROM logs
WHERE "security.event.type" LIKE 'auth.%'
  AND ("user_agent.original" IS NULL
    OR lower("user_agent.original") SIMILAR TO '%(curl|wget|python|go-http-client|headless|okhttp|java/)%')
GROUP BY 1, 2
```

Änderungen an Zugangsdaten und Einstellungen von einer Adresse, von der sich diese Person nicht angemeldet hat:

```sql
SELECT * FROM logs c
WHERE (c."security.event.type" LIKE 'credential.%'
    OR c."security.event.type" = 'deployment.settings.changed')
  AND NOT EXISTS (SELECT 1 FROM logs s WHERE s."security.event.type" = 'auth.sign_in'
    AND s."user.id" = c."user.id" AND s."client.ip" = c."client.ip")
```

## Host-Prüfungen und Alarme

Die Überwachung musst du selbst einschalten. Installiere `host-alert.py` als `/usr/local/sbin/paibot-host-alert`,
`check-host.sh` als `/usr/local/sbin/paibot-host-check` und `check-services.py` als
`/usr/local/sbin/paibot-check-services` (alle ausführbar). Installiere dann den mitgelieferten Dienst und Timer für
die Host-Prüfung und schalte `paibot-host-check.timer` ein. Die Prüfungen laufen alle fünf Minuten und melden wenig
freien Speicherplatz, fehlgeschlagene Backups, ein geprüftes Backup, das älter als 36 Stunden ist, fehlende
eingerichtete IPv4-SSH-Regeln oder installierte Updates, die auf einen Neustart warten. Um auch die Container von API
und Worker zu prüfen, setze `PAIBOT_MONITOR_COMPOSE_PROJECT` in `backup.env` auf den Namen des Compose-Projekts
(`paibot-prod` für Produktion). Die Worker-Prüfung prüft, ob Heartbeat und Abgleich aktuell sind. Lass die Variable
leer, wenn die Container woanders überwacht werden.

Die Prüfung auf ein eigenes Volume wird nur mit `PAIBOT_BACKUP_REQUIRE_VOLUME=1` in `backup.env` eingeschaltet.
Gleiche Alarme werden für einen Tag unterdrückt. Eine Erholung sendet eine eigene Benachrichtigung.

Alarme gehen standardmäßig ins Systemjournal. Ein externer Dienst ist nicht nötig. Für die optionale Zustellung an
Slack lege eine Datei `/etc/paibot/alerts.json` an, die nur root lesen darf, mit
`{"slack_webhook":"https://hooks.slack.com/services/REPLACE/ME/SECRET"}`. Committe diese Datei nie. Um bei einem
fehlgeschlagenen Backup sofort zu benachrichtigen, installiere außerdem `paibot-backup-alert.service` und kopiere
`infra/systemd/paibot-backup-alerts.conf.example` nach `/etc/systemd/system/paibot-backup.service.d/alerts.conf`.
Führe nach dem Installieren von Units oder Drop-ins `systemctl daemon-reload` aus. Der Basis-Backup-Dienst braucht
die Überwachungswerkzeuge nicht.

## Prüfpfad des Hosts

`harden-host.sh` installiert Audit-Regeln für Schreibzugriffe auf SSH-Schlüssel, sudoers, Konten, `/etc/paibot`, die
`.env` des Deployments, `/usr/local/sbin`, systemd-Units, cron und die Konfiguration des Docker-Daemons. Eine Regel,
deren Verzeichnis noch nicht existiert, etwa die `.env` vor dem ersten Klonen, wird mit einem Hinweis übersprungen.
Führe das Skript erneut aus, sobald es existiert. Wer root hat, kann lokale Logs löschen. Der Prüfpfad hilft also erst,
wenn er den Host verlassen hat.

Um ihn zu versenden, lege eine Datei `/etc/paibot/audit-ship.env` an, die nur root lesen darf, schreib das Token des
Ziels in `/etc/paibot/audit-ship.token` und führe `harden-host.sh` erneut aus. Erst dann installiert es
`audit-ship.py` als `/usr/local/sbin/paibot-audit-ship` und schaltet `paibot-audit-ship.service` ein. Das Ziel ist
jeder HTTPS-Endpunkt, der ein JSON-Array von Ereignissen mit einem Bearer-Token annimmt, zum Beispiel
`https://api.axiom.co/v1/datasets/<dataset>/ingest` von Axiom.

```env
PAIBOT_AUDIT_SINK_URL=https://ingest.example.com/v1/events
# Optional: name the SSH keys you expect (fingerprints from `ssh-keygen -lf key.pub`).
PAIBOT_AUDIT_KNOWN_KEYS=SHA256:replace-with-fingerprint=laptop SHA256:replace-with-fingerprint=ci
# Optional: PAIBOT_AUDIT_TOKEN_FILE (default /etc/paibot/audit-ship.token), PAIBOT_AUDIT_HOST
# (default: the hostname), and PAIBOT_AUDIT_HEARTBEAT_SECONDS (default 10800, three hours).
```

Nutze ein Token, das nur in dieses eine Ziel schreiben darf, damit ein kompromittierter Host nicht lesen oder löschen
kann, was er schon gesendet hat. Der Versender folgt `/var/log/auth.log` und dem Audit-Log und sendet `ssh.login`
(mit `key_name`, `unknown` für nicht aufgeführte Schlüssel), `ssh.failed`, `sudo.command`, `su`, `identity.change`
und `file.change` (mit dem `watch`-Schlüssel der Regel und den geänderten `paths`). Dazu kommt ein
`shipper.heartbeat` beim Start und alle `PAIBOT_AUDIT_HEARTBEAT_SECONDS`. Jedes Ereignis trägt `event`, `host`,
`source`, `message` und `_time`. Positionen rücken erst vor, wenn das Ziel einen Stapel angenommen hat, und Fehler
werden mit Backoff wiederholt. Ereignisse kommen also mindestens einmal an. Beim ersten Start sendet er das aktuelle
Auth-Log und beginnt das Audit-Log an dessen Ende. Mit installierter Überwachung alarmiert die Host-Prüfung, wenn ein
Ziel eingerichtet ist, der Versender aber nicht läuft.

Alarmiere im Ziel, nicht auf dem Host. Startpunkte, hier als Axiom-APL geschrieben, aber in jedem Log-Speicher
einfache Filter:

| Alarm                                     | Abfrage                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Anmeldung mit einem unbenannten Schlüssel | `where event == "ssh.login" and key_name == "unknown"`                                                |
| Überwachte Datei geändert                 | `where event == "file.change"` außerhalb deiner eigenen Deploys und Wartungen                         |
| Root-Nutzung außerhalb des Deploy-Kontos  | `where (event == "sudo.command" and user != "deploy") or event == "su" or event == "identity.change"` |
| Versand gestoppt                          | kein `shipper.heartbeat` von einem `host` für mehr als zwei Heartbeat-Intervalle                      |
