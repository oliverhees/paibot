<!-- Übersetzt aus docs/self-host-space-transfer.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Spaces zwischen Installationen verschieben

[English](../self-host-space-transfer.md)

`space-transfer` verschiebt ganze Spaces mit ihren Mitgliedern aus der Datenbank und dem Objektspeicher einer
Installation in die einer anderen, Zeile für Zeile: IDs, Verlauf, Bots, Routinen, Verbindungen, Computer und
gespeicherte Dateien funktionieren danach weiter. Es ist ein Werkzeug für Betreiber, um ein Team zwischen zwei
Installationen umzuziehen, die die Betreiber beider Seiten kontrollieren. Willst du nur dein eigenes Konto umziehen,
nutze stattdessen [Einstellungen → Daten exportieren](./self-host-backups.md#ein-konto-zwischen-installationen-umziehen).

Beide Installationen müssen dasselbe Release ausführen. Haben die Spaces Dateien, muss jede Installation einen
Objektspeicher nutzen. Liegen die Dateien auf der Quelle noch auf der Festplatte, führe dort zuerst
[`shared-storage artifacts`](./self-host-storage.md#migration-auf-gemeinsamen-speicher)
und [`home-storage migrate`](./self-host-storage.md#vorhandene-home-verzeichnisse-verschieben)
aus. `ENCRYPTION_KEY`, `BETTER_AUTH_SECRET` und die Master-Schlüssel der Quelle verlassen sie nie. Die Schlüssel des
Ziels erreichen den Export-Prozess der Quelle, aber nur im Arbeitsspeicher. Führe ihn deshalb nur zwischen
Installationen aus, die du selbst betreibst.

## So funktioniert es

1. `keys` läuft auf dem Ziel und gibt dessen `ENCRYPTION_KEY` und `ENCRYPTION_MASTER_KEYS` aus.
2. `export` läuft auf der Quelle, liest diese Schlüssel von stdin und schreibt ein Bündel nach stdout. Jeder Wert,
   der mit den Schlüsseln der Quelle versiegelt ist, wird dort geöffnet und für das Ziel neu versiegelt.
   Space-Schlüssel werden mit dem Master-Schlüssel der Quelle ausgepackt (auch über einen Schlüsselverwalter) und mit
   dem des Ziels neu verpackt. Inhalte, die mit einem Space-Schlüssel versiegelt sind, werden unverändert kopiert.
   Das Bündel enthält kein Geheimnis im Klartext, keinen ausgepackten Schlüssel und nichts, was die Schlüssel der
   Quelle noch schützen.
3. `import` läuft auf dem Ziel. Es prüft, ob das Bündel für seine Schlüssel und dieselben Datenbank-Migrationen
   erstellt wurde, und öffnet jeden neu versiegelten Wert, bevor es ihn schreibt. Es schreibt alles in einer
   Transaktion, lädt die Dateien hoch, prüft jeden Fremdschlüssel und öffnet dann eine Stichprobe. Eine Zeile, die
   schon existiert, überschreibt es nicht.

Schlüssel und Bündel gehen nur durch die Pipe, nie über Argumente, die Umgebung oder eine Datei.

## Ausführen

Jeder Befehl läuft mit der Konfiguration der API und dem Login des Datenbank-Eigentümers, den die laufende API nicht
hat. Lege bei einer Compose-Installation dieses Skript auf beiden Hosts neben `docker-compose.images.yml` und `.env`.
Es startet einen einmaligen API-Container, der den Eigentümer-Login bekommt und endet, wenn der Befehl endet:

```sh
#!/bin/sh
# space-transfer: run from the directory that holds the Compose file and .env
COMPOSE="${DOCKER:-docker} compose --env-file .env -f ${COMPOSE_FILE:-docker-compose.images.yml}"
DATABASE_MIGRATION_URL="$($COMPOSE run --rm --no-deps -T --entrypoint printenv migrate DATABASE_MIGRATION_URL </dev/null)"
[ -n "$DATABASE_MIGRATION_URL" ] || { echo "No owner login in the Compose file" >&2; exit 1; }
export DATABASE_MIGRATION_URL
exec $COMPOSE run --rm -T --no-deps -w /app/apps/api -e DATABASE_MIGRATION_URL \
  api node dist/cli/space-transfer.js "$@"
```

[Pausiere die Spaces](./self-host.md#einen-space-pausieren) auf der Quelle und warte, bis `space status` meldet, dass
kein Lauf mehr aktiv ist. Mach dann ein Backup beider Datenbanken. Die Spaces kommen pausiert an: Führe auf dem Ziel
`space resume` aus, sobald `verify` erfolgreich ist. Dann, von einem Rechner aus, der beide Hosts erreicht:

```sh
ssh destination 'cd /path/to/paibot && ./space-transfer keys' \
  | ssh source 'cd /path/to/paibot && ./space-transfer export <space-id> <space-id>' \
  | ssh destination 'cd /path/to/paibot && ./space-transfer import --dry-run'
```

Der Probelauf liest das ganze Bündel, prüft jeden Wert und jede Datei und schreibt nichts. Führe ihn ohne `--dry-run`
erneut aus, um zu importieren. In einem Source-Checkout nutzt du stattdessen
`pnpm --filter @paibot/api space-transfer <command>`.

Jeder Space einer Organisation, der umziehen soll, muss zusammen mit dem Standard-Space dieser Organisation genannt
werden. Mitglieder der verschobenen Spaces und ihre Organisationen kommen mit ihren Konten mit. Ein Mitglied, dem
keine dieser Organisationen gehört, bekommt auf dem Ziel eine neue persönliche Organisation. Personen, die nur als
Autoren vorkommen (zum Beispiel ein Kommentar von jemandem, der inzwischen gegangen ist), werden als Konto ohne
Anmeldung kopiert.

`import` gibt die Zeilenzahlen, die geöffnete Stichprobe und eine Liste mit Nacharbeiten aus. Später erneut prüfen:

```sh
ssh destination 'cd /path/to/paibot && ./space-transfer verify <space-id> <space-id>'
```

## Probelauf

Übe vor dem echten Umzug mit echten Daten, ohne etwas zu pausieren: `export --rehearsal` überspringt die Prüfung auf
laufende Läufe und lässt den Beleg weg, sodass `delete-source` nie darauf wirken kann. `import` nimmt so ein Bündel
nur mit `--rehearsal` an. Importiere es in eine Wegwerf-Installation mit eigener Datenbank, eigenen Schlüsseln und
eigenem Bucket (oder Präfix), nie in das echte Ziel. Sie braucht keine laufende API und keinen Worker und sollte keine
Zugangsdaten für Computer oder Integrationen eingerichtet haben. Die importierten Spaces kommen pausiert und mit
getrennten Computern an, weil sie echte Verbindungen und Maschinen halten. Beide Befehle protokollieren, wie lange
jede Tabelle und jeder Schritt dauert.

```sh
time (ssh practice 'cd /path/to/paibot && ./space-transfer keys' \
  | ssh source 'cd /path/to/paibot && ./space-transfer export <space-id> <space-id> --rehearsal' \
  | ssh practice 'cd /path/to/paibot && ./space-transfer import --rehearsal')
```

## Was umzieht und was sich ändert

| Unverändert übernommen                                                                           | Übersetzt                                                                                                      | Bleibt zurück                                                                                           |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Jede Zeile der Spaces und ihrer Organisationen, die Konten und persönlichen Daten der Mitglieder | Geheimnisse, Zugangsdaten für Modelle und Messaging, Wallets und andere mit `ENCRYPTION_KEY` versiegelte Werte | Anmelde-Sitzungen, Passkeys, API-Schlüssel, OAuth-Clients, Geräte und Push-Tokens                       |
| Verschlüsselte Inhalte, Tresor-Einträge, Schlüssel des Home-Speichers und die Dateien selbst     | Space-Schlüssel, verpackt für den Master-Schlüssel des Ziels                                                   | Anmelde-Tokens sozialer Anbieter (Mitglieder behalten ihre Passwörter, alle anderen melden sich neu an) |
| Verbindungen, Computer (mit ihren Anbieter-Referenzen) und Routinen mit ihren Zeitplänen         |                                                                                                                | Abrechnungs-, Nutzungs- und Audit-Einträge, Einladungen, Zustellungen in der Warteschlange              |

Die Liste mit Nacharbeiten nennt, was der Betreiber von Hand erledigen muss, weil es auf die Adresse oder die
Schlüssel der Quelle zeigt: Installationen von Messaging-Apps und Webhooks, E-Mail-Adressen der Bots,
Callback-Adressen von Aufgaben, Auslöser von Routinen, öffentliche Seitenlinks, Verbindungen, deren Akteur-ID von
`ENCRYPTION_KEY` abgeleitet ist, Kalenderverbindungen und Cloud-Agenten. Sie nennt auch Dateien, die in Zeilen der
Quelle stehen, die ihr Speicher aber nicht mehr hatte.

## Die Quelle löschen

Ist das Ziel geprüft, entfernt der `Receipt for delete-source`, den `import` ausgegeben hat, die Zeilen und Dateien
der verschobenen Spaces von der Quelle, zusammen mit ihren offenen Einladungen und wartenden Zustellungen. Er bricht
ab, wenn sich eine dieser Zeilen seit dem Export geändert hat (lass die Spaces bis dahin pausiert) oder wenn eine
Zeile, die bleibt, auf eine zeigen würde, die er entfernt. Er ruft nie einen Anbieter auf: Verbindungen werden nicht
widerrufen und Computer nicht gelöscht, weil das Ziel sie jetzt nutzt. Der Export bricht ab, wenn die Quelle den
Objektspeicher des Ziels sehen kann, denn dann würde das Löschen der Dateien der Quelle auch die des Ziels löschen.

```sh
ssh source "cd /path/to/paibot && ./space-transfer delete-source <space-id> <space-id> --receipt <receipt>"  # preview
ssh source "cd /path/to/paibot && ./space-transfer delete-source <space-id> <space-id> --receipt <receipt> --confirm"
```

Die Konten der Mitglieder bleiben auf der Quelle, weil sie dort zu anderen Spaces gehören können. Eine Organisation,
deren Abrechnungseinträge die Quelle behält, bleibt ebenfalls, mit ihren Mitgliedern und Einstellungen, aber ohne
ihre Spaces. Die Liste mit Nacharbeiten nennt sie.
