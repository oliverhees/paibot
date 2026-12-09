<!-- Übersetzt aus docs/infisical-secrets.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Optionale Ablage von Geheimnissen in Infisical

[English](../infisical-secrets.md)

`SECRET_STORE` steht standardmäßig auf `encrypted`. Zugangsdaten bleiben dann in Postgres, im
bestehenden versionierten Verschlüsselungsformat. Tresor-Einträge wechseln nach
`content-encryption migrate` auf die Schlüssel der [Inhaltsverschlüsselung](./content-encryption.md).
Halte `ENCRYPTION_KEY` in beiden Modi verfügbar. Ältere Zugangsdaten, Einmalcodes und Sitzungen des
OAuth-Handshakes nutzen immer die lokale verschlüsselte Ablage. Die Tokens der
Authentifizierungs-Datenbank bleiben unverändert.

Für Infisical setzt du auf API und Worker dieselbe Konfiguration:

```dotenv
SECRET_STORE=infisical
INFISICAL_URL=https://secrets.example.test
INFISICAL_ALLOW_INSECURE_HTTP=false
INFISICAL_CLIENT_ID=replace-with-machine-identity-client-id
INFISICAL_CLIENT_SECRET=replace-with-machine-identity-client-secret
INFISICAL_PROJECT_ID=replace-with-project-id
INFISICAL_ENVIRONMENT=production
INFISICAL_FOLDER=/paibot
```

`INFISICAL_URL` verlangt HTTPS, außer für Loopback-Hosts (`localhost`, `127.0.0.0/8`, `::1`). Setze
`INFISICAL_ALLOW_INSECURE_HTTP=true` ausdrücklich für vertrauenswürdige HTTP-Installationen, auch für
Compose-Dienstnamen im selben Cluster. Anmeldung und Geheimnisse gehen dann ohne
Transportverschlüsselung über die Leitung.

Lege den Ordner vorher an. Gib einer Machine Identity mit Universal Auth nur in diesem Projekt, dieser
Umgebung und diesem Ordner die Rechte Lesen, Anlegen und Löschen. Nutze einen eigenen Ordner und
HTTPS, wenn die Installation nicht lokal und vertrauenswürdig ist. Infisical kannst du selbst hosten.
Ein gehosteter Dienst oder ein SDK ist nicht nötig. Die Infisical-Konfiguration wird nur geprüft, wenn
du Infisical wählst.

Jedes Schreiben legt einen eigenen, versionierten Schlüssel an. Gespeicherte, undurchsichtige Verweise
stehen in den vorhandenen `ciphertext`-Spalten. Ein fehlgeschlagenes Ersetzen kann den alten
Schlüssel nicht ändern. Verweise sind an die ID ihres Datensatzes gebunden. Leser holen einzelne
Schlüssel. Ein neuer Worker kann also sofort Zugangsdaten lesen, die die API gespeichert hat. Kein
Ordner wird gespiegelt.

Prozesse halten höchstens 256 Werte für 30 Sekunden im Cache. Lokales Löschen und die
Echtzeit-Verteilung machen Verweise im Cache ungültig. Läuft ein Eintrag ab, wird der Klartext im
Cache still verworfen. Ein späteres Lesen erkennt einen geänderten Wert und benachrichtigt die
Nutzer des Werts. Wer Zugangsdaten lange hält, prüft sie bei der nächsten Nutzung erneut (Klartext
von Webhooks hat einen eigenen Cache von 30 Sekunden). Externe Rotation heißt: den Wert des
verwiesenen Schlüssels ändern. Bis die Rotation greift, kann es die Cache-Dauer plus die nächste
Nutzung dauern. Schlägt die erneute Prüfung bei MCP fehl, bleiben bestehende Sitzungen nur bei
typisierten Ausfällen der Ablage erhalten und werden bei der nächsten Nutzung erneut versucht.
Fehlende Zugangsdaten beenden diese Sitzungen. MCP- und Integrationseinstellungen vergleichen frische
Lesevorgänge mit einem Digest der gehaltenen Zugangsdaten, auch nachdem der Digest aus der Ablage
verdrängt wurde. Schon laufende Vorgänge können Zugangsdaten von vor der Rotation genutzt haben. Beim
Herunterfahren werden Caches geleert und Anfragen abgebrochen. Schreiben und Lesen haben begrenzte
Wiederholungen und Zeitlimits. Gleichzeitige entfernte Lesevorgänge teilen sich eine Anfrage. Bricht
ein Aufrufer ab, endet nur sein eigenes Warten.

Ersetzen eines Geheimnisses, Löschen einer Zeile und Löschen des übergeordneten Datensatzes räumen
nicht mehr genutzte entfernte Verweise nach dem Datenbank-Commit ausdrücklich auf. Ein Rollback räumt
eigene, neue Schreibvorgänge auf. Wiederholte Transaktionen bei Agent-Geheimnissen schreiben je
Versuch einen frischen entfernten Schlüssel. Bei fehlgeschlagenen entfernten Schreibvorgängen wird
ein Löschen versucht, mit einer eigenen Frist von zwei Sekunden. Das Aufräumen geschieht nach bestem
Bemühen, Fehler erzeugen geschwärzte Warnungen. Wiederhole ein fehlgeschlagenes Aufräumen, bevor du
der Machine Identity den Zugriff entziehst. Ein Aufräumen nach Alter gibt es nicht.

Einige Daten gehen weiter, mit einem Hintergrundjob `secret.cleanup`:

- Zeilen mit Zugangsdaten, Bot-Geheimnisse, Tresor-Einträge und Einstellungen von
  Integrationsanbietern (für Ersetzen, Löschen der Zeile, Löschen des übergeordneten Datensatzes und
  Rollback wie oben);
- Computer-Einstellungen;
- Zugangsdaten von Messaging-Workspaces;
- Zugangsdaten von Zahlungs-Wallets;
- versiegelte Kopien, die ein Kauf nicht behalten hat (eine bezahlte Anfrage, eine Karte oder ein
  Zahlungstoken);
- der Schlüssel, den eine Auffrischung einer MCP-Anmeldung geschrieben hat, als ihr Speichern
  fehlschlug.

Hört eine Zeile auf, einen Verweis zu halten, wird der Job in der Transaktion festgehalten, die ihn
entfernt. So löscht auch ein Absturz nach dem Commit den Schlüssel noch. Für einen neuen
Schreibvorgang, der nie gespeichert wurde, wird der Job direkt vor dem Löschversuch festgehalten. Das
Löschen wird sofort versucht. Gelingt es, verschwindet der Job. Schlägt es fehl, übernehmen die
Wiederholungen der Warteschlange. Sowohl das direkte Löschen als auch der Job lesen zuerst den
Datensatz und überspringen einen Verweis, den er wieder hält. Zeilen mit Zugangsdaten,
Bot-Geheimnisse, Tresor-Einträge und Einstellungen von Integrationsanbietern können sich einen
Verweis teilen. Für sie zählt dieses Lesen deshalb jede Zeile aller vier Tabellen, in jedem Space.
Nur Infisical-Verweise werden festgehalten. Ein verschlüsselter Verweis ist der versiegelte Wert
selbst, verschwindet mit seiner Zeile und wird nie in einen Job kopiert. Jeder andere Weg geschieht
nach bestem Bemühen wie oben: Ein fehlgeschlagenes Löschen wird protokolliert, aber nicht wiederholt.

Jeder Schreibvorgang in Infisical wird vorher festgehalten. Bevor der Schlüssel angelegt wird, kommt
ein Job `secret.cleanup` mit seinem Namen in die Warteschlange. Er läuft fünfeinhalb Minuten später
(die Frist des Schreibens von 30 Sekunden plus Zeit für das folgende Speichern). Das Speichern
entfernt den Job, für die vier Geheimnis-Tabellen in seiner eigenen Transaktion, sonst direkt nach dem
Commit. Stirbt der Prozess zwischen Schreiben und Speichern, läuft der Job, findet in keiner Spalte,
die einen Verweis halten kann, eine Zeile und löscht den Schlüssel. Einen Schlüssel, den bis dahin
eine Zeile hält, behält er. Ein Schreibvorgang, dessen Job nicht in die Warteschlange kommt, wird
abgelehnt. So entsteht kein Schlüssel ohne Job. Ein Schreibvorgang in einer Datenbanktransaktion
(eine Auffrischung von Zugangsdaten) stellt seinen Job über die Verbindung dieser Transaktion ein und
wartet so nie auf eine zweite. Wird die Transaktion zurückgerollt, kommt der Job danach erneut in die
Warteschlange. Stirbt ein Prozess, während diese Transaktion noch offen ist, geht der Job mit ihr
verloren. Schreibvorgänge vor dem Start der Warteschlange und von Werkzeugen, die ohne sie laufen,
werden nicht festgehalten.

## Verfügbarkeit

API und Worker starten auch, wenn die Anmeldung bei Infisical fehlschlägt. Verschlüsselte Verweise
funktionieren weiter. Lesevorgänge aus Infisical ohne Cache schlagen mit `SECRET_STORE_UNAVAILABLE`
fehl. Folgende Vorgänge versuchen Anmeldung und Lesen erneut. Die Einstellungen für
Modell-Zugangsdaten antworten bei Ausfällen der Ablage mit HTTP 503. So bleiben sie von fehlenden
Zugangsdaten unterscheidbar. Klartext im Cache wird beim Ablauf verworfen, auch während eines
Ausfalls. Die Liveness der API bleibt erreichbar. `/ready` antwortet mit 503 und `degraded: true`,
und `/internal/health` meldet den Zustand der Ablage. Der Worker protokolliert beim Start eine
eingeschränkte Ablage. Eine spätere erfolgreiche Anfrage stellt den gesunden Zustand wieder her.

## Migration und Rückweg

Sichere die Datenbank und bewahre den Verschlüsselungsschlüssel auf. Konfiguriere Infisical und
führe dann aus:

```sh
pnpm --filter @paibot/api secrets:infisical --dry-run
pnpm --filter @paibot/api secrets:infisical
```

Die CLI lädt die `.env` im Wurzelverzeichnis, bevor sie die Konfiguration liest. Sie erfasst Zeilen
mit Zugangsdaten, Bot-Geheimnisse und Einstellungen von Integrationsanbietern. Kurzlebige Geheimnisse
von Läufen bleiben lokal. Vorhandene Verweise prüft sie, bevor sie sie überspringt. Beim Aktualisieren
der Datenbank vergleicht sie den ursprünglichen Verweis, und bei einem fehlgeschlagenen Update löscht
sie neue, verwaiste Schreibvorgänge. Gleichzeitige Änderungen gewinnen. Gespeicherte Verweise sind die
Fortsetzungsmarken: Führe den Befehl nach einer Unterbrechung oder einem gemeldeten Fehler erneut
aus. Die Ausgabe enthält nur Tabellennamen, Zeilen-IDs und Ergebnisse. Eine fehlgeschlagene Zeile
setzt einen Exit-Code ungleich null. Ein Probelauf (`--dry-run`) löst die Quellverweise auf, schreibt
und löscht aber nichts.

Für den Rückweg lässt du Infisical erreichbar und führst aus:

```sh
pnpm --filter @paibot/api secrets:infisical --reverse --dry-run
pnpm --filter @paibot/api secrets:infisical --reverse
```

Halte das Schreiben von Zugangsdaten an, während der letzte Durchgang des Rückwegs läuft. Prüfe, dass
er keine Fehler meldet. Setze dann `SECRET_STORE=encrypted` auf API und Worker und starte beide neu.
Schalte Infisical nicht ab, solange Verweise in der Datenbank noch darauf zeigen. Ist `SECRET_STORE`
nicht gesetzt oder auf `encrypted` umgestellt, während noch Infisical-Verweise da sind, schlagen
Lesevorgänge mit einem typisierten Fehler „Ablage nicht verfügbar“ fehl. Dazu kommt je Ablage-Instanz
eine geschwärzte Warnung, die auf die Rückwärts-Migration verweist. Stelle dann
`SECRET_STORE=infisical` und den Zugriff auf Infisical wieder her und schließe die
Rückwärts-Migration ab, bevor du Infisical abschaltest. Die Vorwärts-Migration kann neben normalen
Änderungen laufen. Mit Infisical gewählt werden während des ganzen Übergangs beide Formate gelesen.
