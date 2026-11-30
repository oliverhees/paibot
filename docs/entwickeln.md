<!--
PaiBot – Entwickeln und Testen: lokale Entwicklung und der Test-Anbieter.

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-20
-->

# Entwickeln und Testen

**Ergebnis:** Du kannst PaiBot lokal entwickeln und testen, ohne ein echtes Modell oder Internet zu brauchen, denn der Test-Anbieter antwortet wie ein OpenAI-kompatibler Dienst, aber mit Antworten, die du vorgibst.

## Wofür

Tests dürfen weder Geld kosten noch von einem fremden Dienst abhängen. Der Test-Anbieter (`tools/fake-provider`) steht deshalb an der Stelle eines Modell-Anbieters. Du legst fest, was er antwortet, wie schnell, und wann er absichtlich scheitert. Danach kannst du auslesen, was PaiBot ihm geschickt hat.

## So benutzt du es

### Lokal entwickeln

```bash
pnpm install        # Abhängigkeiten
pnpm dev            # Web-App starten
pnpm lint && pnpm headers:check && pnpm typecheck && pnpm test && pnpm build
```

Den Text-Index der Doku, der ins Image kommt, baut `pnpm doku:index` (Datei `doku-index.json` im Ordner `doku-index`, nicht im Repo); beim Bau des Images läuft das von selbst ([Doku-Index](entwickler/doku-index.md)). Der Worker startet nur mit gültigem Index: `pnpm dev`, der Ende-zu-Ende-Lauf und die Bild-Aufnahmen bauen ihn vorher, Tests bekommen einen kleinen Index aus der Test-Fabrik (`packages/agents/src/testing/doku-index.ts`). Wer den Worker selbst startet, baut ihn mit `pnpm doku:index` oder setzt `PAIBOT_DOKU_INDEX`.

Mit `pnpm dev` (nicht Produktion) migriert die Web-App die Datenbank aus `DATABASE_URL` beim Start selbst; ein Worker ohne `DATABASE_WORKER_URL` nutzt dann ebenfalls `DATABASE_URL` und warnt beim Start. In Produktion und im Docker-Stack migriert die Web-App nie: Dort richtet zuerst der Einmal-Dienst `migrate` Migrationen, App-Rolle, Worker-Rolle und die Warteschlange (Schema `pgboss`, mit den Rechten der Worker-Rolle darin) ein. Danach starten `web` mit der App-Rolle (`DATABASE_URL`) und `worker` mit der eigenen Worker-Rolle (`DATABASE_WORKER_URL`). Ohne `DATABASE_WORKER_URL` bricht der Worker in Produktion den Start ab (`apps/worker/src/umgebung.ts#checkWorkerEnv`); nur für den Übergang startet er mit `PAIBOT_ALLOW_PRIVILEGED_DB=1` doch mit der App-Rolle.

Wer den Produktions-Build lokal startet, braucht deshalb drei Verbindungen und führt die Schritte in dieser Reihenfolge aus:

1. `PAIBOT_ROLE=migrate` mit allen drei Verbindungen: `DATABASE_MIGRATION_URL` (Besitzer der Tabellen), `DATABASE_URL` (App-Rolle) und `DATABASE_WORKER_URL` (Worker-Rolle). Der Schritt legt die Rollen an, gibt ihnen ihre Rechte und richtet die Warteschlange ein.
2. `web` nur mit `DATABASE_URL`.
3. `worker` (`PAIBOT_ROLE=worker`) nur mit `DATABASE_WORKER_URL`; ist `DATABASE_URL` oder `DATABASE_MIGRATION_URL` gesetzt, warnt er, benutzt sie aber nicht.

Wie die Rollen heißen, was sie dürfen und wie eine bestehende Installation umgestellt wird: [Installation, Abschnitt „Rollen der Datenbank“](installation.md#rollen-der-datenbank) und [Aktualisieren, Abschnitt „Auf den Stand mit eigener Worker-Rolle“](aktualisieren.md#auf-den-stand-mit-eigener-worker-rolle).

Voraussetzungen: Node.js 26 und pnpm 10 (siehe [CONTRIBUTING.md](../CONTRIBUTING.md)). Node 26 bringt corepack nicht mehr mit. pnpm 10.28.0 bekommst du zum Beispiel so (selbst ausprobiert mit Node v26.13.1; geprüft wird dabei nur die Prüfsumme der npm-Registry, nicht die sha512 aus `packageManager`): `npm install --prefix ~/.pnpm-10.28.0 pnpm@10.28.0 --ignore-scripts` und dann `~/.pnpm-10.28.0/node_modules/.bin` in den `PATH` aufnehmen.

### Test-Anbieter im Test starten

```ts
import { createFakeProvider } from "@paibot/fake-provider";

const provider = createFakeProvider({ apiKey: "test-schluessel" });
const { baseUrl } = await provider.start({ port: 0 }); // freier Port, nur 127.0.0.1

provider.configure({ reply: "Hallo!", chunkChars: 4, chunkDelayMs: 20 });
provider.failNext({ kind: "status", status: 429 }); // nächste Anfrage: Fehler 429

// ... PaiBot-Code gegen baseUrl laufen lassen ...

provider.requests; // alles, was beim Test-Anbieter angekommen ist
await provider.stop();
```

Dazu braucht dein Paket `@paibot/fake-provider` als Entwicklungs-Abhängigkeit (nur in Tests erlaubt).

### Test-Anbieter als eigenen Prozess starten

```bash
pnpm --filter @paibot/fake-provider build
FAKE_PROVIDER_PORT=8080 FAKE_PROVIDER_API_KEY=test-schluessel \
  node tools/fake-provider/dist/fake-provider.mjs
```

Oder als Container (Build-Kontext ist der Projektstamm):

```bash
docker build -f tools/fake-provider/Dockerfile -t paibot-fake-provider .
docker run --rm -p 127.0.0.1:8080:8080 paibot-fake-provider
```

### Von außen steuern

Läuft der Test-Anbieter als eigener Prozess, steuerst du ihn über HTTP (alle Pfade beginnen mit `/_steuerung/`):

```bash
# Antwort und Strom-Verhalten festlegen
curl -X POST localhost:8080/_steuerung/verhalten \
  -d '{"reply":"Hallo!","chunkChars":4,"chunkDelayMs":50}'

# nächste zwei Anfragen mit Status 503 scheitern lassen
curl -X POST localhost:8080/_steuerung/fehler \
  -d '{"kind":"status","status":503,"count":2}'

# eingegangene Anfragen lesen
curl localhost:8080/_steuerung/anfragen

# alles zurücksetzen
curl -X POST localhost:8080/_steuerung/zuruecksetzen
```

### Drehbuch über mehrere Schritte

Eine Werkzeug-Schleife braucht mehrere Modell-Schritte hintereinander: erst ein Aufruf, dann (nach dem Ergebnis) die Antwort. Dafür spielt der Test-Anbieter ein **Drehbuch** ab: Die n-te Chat-Anfrage seit dem Setzen bekommt `steps[n]`, im Strom und ohne Strom.

```ts
provider.configure({
  script: {
    steps: [
      // Schritt 0: Text und ein Aufruf im selben Schritt
      {
        text: "Ich schaue nach.",
        toolCalls: [{ name: "suche", arguments: { frage: "Tagesbudget" } }],
      },
      // Schritt 1: Antwort nach dem Werkzeug-Ergebnis
      { text: "Das Tagesbudget stellst du in den Einstellungen ein." },
    ],
  },
});
```

Ein Schritt kennt `text`, `toolCalls` (je `id`, `name`, `arguments` als Objekt oder fertiger Text, `pieces` = Zahl der Stücke im Strom, Standard 3), `reasoning` (`text` und `field`: `reasoning` oder `reasoning_content`), `usage` (`false` = keine Verbrauchsangabe, auch mit `include_usage`; sonst `{ prompt, completion }`) und `finish` (`stop`, `tool_calls`, `length`). Aufrufe werden gesendet, auch wenn die Anfrage keine `tools` anbietet. Die Kennung `index` im Strom folgt der Reihenfolge in `toolCalls`.

**Absichtlich ungültig** darf alles sein, damit PaiBot zeigen kann, dass es so etwas ablehnt:

| Art                      | Beispiel im Drehbuch                                                                |
| ------------------------ | ----------------------------------------------------------------------------------- |
| erfundener Name          | `name: "gibt_es_nicht"`, `"a.b"`, `""`, 65 Zeichen, Umlaute, `\u202E`               |
| kaputtes JSON            | `arguments: '{"frage": "Not'` (kommt unverändert an)                                |
| Schema-Verstoß           | zusätzliches Feld, Zahl oder Text über der Grenze                                   |
| doppelte Kennung         | zwei Aufrufe mit gleicher `id` (wird zweimal gesendet, nichts wird bereinigt)       |
| leere oder lange Kennung | `id: ""` oder 201 Zeichen (die Grenze der Datenbank liegt bei 1 bis 200)            |
| viele Aufrufe            | `toolCallsRepeated(500, (i) => ({ name: "t", arguments: { i } }))` in einem Schritt |
| endlose Aufrufe          | `after: "letzten-wiederholen"`: der letzte Schritt wiederholt sich immer wieder     |
| Aufruf ohne `tools`      | Schritt mit `toolCalls`, obwohl die Anfrage keine Werkzeuge anbot                   |

`after` legt fest, was nach dem letzten Schritt kommt: `normal` (Standard: wieder das Verhalten ohne Drehbuch, also `reply` und `toolCall`) oder `letzten-wiederholen`. `provider.scriptPosition()` sagt, wie viele Schritte schon gespielt sind. Anfragen, die nicht beantwortet werden (geplante Fehler, falscher Schlüssel, ungültiger Körper), verbrauchen keinen Schritt.

Von außen setzt du ein Drehbuch mit `POST /_steuerung/drehbuch` (gleicher Schutz wie alle Steuer-Pfade: mit `FAKE_PROVIDER_CONTROL_KEY` die Kopfzeile `x-steuerung-schluessel`, sonst nur von Loopback). Das Setzen beginnt wieder bei Schritt 0; eine falsche Form gibt Fehler 400 mit Grund. `…/zuruecksetzen` löscht das Drehbuch.

```bash
curl -X POST localhost:8080/_steuerung/drehbuch \
  -H "x-steuerung-schluessel: $FAKE_PROVIDER_CONTROL_KEY" \
  -d '{"steps":[{"toolCalls":[{"name":"suche","arguments":"{\"frage\": \"Not"}]},{"text":"Fertig."}],"after":"normal"}'
```

Im Protokoll (`…/anfragen`) steht je Anfrage `scriptStep` (Index des Schritts, der sie beantwortet hat; bei Wiederholung der letzte). Die angebotenen `tools` und die Nachrichten mit `role: "tool"` stehen ungekürzt im `body`.

### Test-MCP-Server

Für Tests der MCP-Anbindung gibt es einen kleinen Server, der das Protokoll über HTTP spricht (`tools/test-mcp-server`). Er lauscht nur auf `127.0.0.1`, baut nie eine Verbindung nach außen auf und gehört in kein ausgeliefertes Image. Er kann beide Fassungen des Protokolls (`modern`: Entdeckung über `server/discover`, `legacy`: `initialize` mit Sitzung, `both`) und protokolliert jede eingegangene Anfrage.

Im Test startest du ihn im selben Prozess und stellst sein Verhalten über das Objekt ein:

```ts
import { createTestMcpServer } from "@paibot/test-mcp-server";

const server = createTestMcpServer({
  tools: [{ name: "kaputt", answer: { kind: "text", text: "ging schief", isError: true } }],
});
const { url } = await server.start({ port: 0 }); // Port 0 = freier Port
// ... Client mit `url` verbinden ...
server.count("tools/call"); // wie viele Aufrufe kamen an?
await server.stop();
```

Eine Antwort (`answer`, auch für `listAnswer` und `discoverAnswer`) kann normal sein, ein Text mit `isError`, ein Strom (`sse`; mit `notifications` kommen so viele Fortschrittsmeldungen vor dem Ergebnis, mit `thenEndless: true` bleibt der Strom nach dem Ergebnis offen und sendet weiter Meldungen, bis der Aufrufer ihn schließt; auch mit einer Flut von Anfragen des Servers an den Client, `serverRequests`), übergroß, endlos, tröpfelnd, langsam, nie ankommend, abgebrochen, eine Weiterleitung, kaputtes JSON, ein fester Statuscode, ein Ergebnis mit Medien oder eine Rückfrage des Servers (`inputRequired`). Fertige Einstellungen für typische Fälle stehen in `tools/test-mcp-server/src/presets.ts` (eingeschleuste Anweisung, giftiges Schema, wechselnde Liste, viele Werkzeuge, Token in der Adresse u. a.).

Läuft er als eigener Prozess, steuerst du ihn über HTTP. **Ohne Schlüssel gibt es keine Steuerung**: Die Pfade unter `/_steuerung/` antworten dann mit 403, auch von Loopback. Mit `TEST_MCP_CONTROL_KEY` brauchst du die Kopfzeile `x-steuerung-schluessel` (falsch oder fehlend: 401):

```bash
pnpm --filter @paibot/test-mcp-server build
TEST_MCP_PORT=8090 TEST_MCP_CONTROL_KEY=test-schluessel \
  node tools/test-mcp-server/dist/test-mcp-server.mjs

curl -X POST localhost:8090/_steuerung/verhalten \
  -H 'x-steuerung-schluessel: test-schluessel' \
  -d '{"tools":[{"name":"neu","description":"Neu."}]}'
curl -H 'x-steuerung-schluessel: test-schluessel' localhost:8090/_steuerung/anfragen
curl -X POST -H 'x-steuerung-schluessel: test-schluessel' localhost:8090/_steuerung/zuruecksetzen
```

Das Protokoll gibt Zugangsdaten nicht heraus (`Authorization` und Werte in der Adresse sind unkenntlich). Wie die MCP-Bibliothek den Server liest, prüft `packages/mcp/src/spike/gegen-testserver.test.ts`.

### Tests gegen echtes Postgres

Die meisten Datenbank-Tests laufen mit PGlite im Speicher. Einige Dinge kann PGlite nicht zeigen, weil es nur eine Verbindung kennt: gleichzeitiges Anhängen von Belegen über zwei Verbindungen, Migrationen bei gleichzeitigen Starts, die Warteschlange mit mehreren Prozessen. Diese Tests laufen nur, wenn `PAIBOT_TEST_DATABASE_URL` auf einen **Wegwerf-Server** zeigt, sonst werden sie übersprungen. In der CI läuft dafür ein eigener Postgres-Dienst.

Lokal zum Beispiel mit Docker:

```bash
docker run --rm -d --name paibot-test-pg -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:17-alpine
export PAIBOT_TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:55432/postgres
pnpm test                       # alle Pakete, die Variable wird durchgereicht
docker stop paibot-test-pg      # danach aufräumen
```

Ohne Docker geht auch ein Postgres aus dem System (`initdb` in ein leeres Verzeichnis, `pg_ctl … start`, am Ende `pg_ctl … stop` und das Verzeichnis löschen).

Gut zu wissen:

- Die Tests von `db` und `receipts` legen je Test eine eigene Datenbank an (`createPostgresTestDatabase` aus `@paibot/db/testing`) und löschen sie danach wieder.
- Die Tests der Warteschlange legen eine eigene Datenbank und eine eingeschränkte Rolle an (wie bei einer frischen Installation) und löschen beides danach. Die Adresse braucht deshalb einen Benutzer, der Datenbanken und Rollen anlegen darf; nie auf einen Server mit echten Daten zeigen.

### Durchstich

`tools/durchstich` prüft alle Bausteine im Zusammenspiel, mit PGlite und dem Test-Anbieter: Einrichtung im Kleinen (Signaturschlüssel erzeugen und verschlüsselt speichern, Beleg „Start“), eine Modell-Anfrage durchs Tor bis zum Test-Anbieter, Ergebnis-Beleg, Prüfen der Kette und des Exports, und die Gegenprobe, bei der der Not-Aus ablehnt und beim Test-Anbieter nichts ankommt.

```bash
pnpm --filter @paibot/durchstich test
```

### Jede Aktion geht durch das Tor

Drei Tests stellen sicher, dass nichts am Tor vorbei schreibt. Sie laufen mit `pnpm test`.

| Test                                          | Prüft                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web/src/gate-pflicht.test.ts`           | ruft jede Route des Routen-Vertrags über ihre echte Datei unter `app/api` auf. Ein Schreib-Protokoll in der Datenbank (ein Trigger je Tabelle) zeigt, was die Anfrage geschrieben hat. Verändernde Routen: genau ein Beleg „Entscheidung“ und ein Beleg „Ergebnis“ für ihre Aktion, jede Änderung an Daten liegt dazwischen. Lesende Routen: kein Beleg, keine Änderung. |
| `apps/web/src/gate-pflicht-quelltext.test.ts` | Route-Dateien exportieren nur Handler über `route(…)` (Ausnahmen: Health und Ereignis-Strom, beide nur `GET`); keine Server Actions; schreibende Zugriffsfunktionen aus `@paibot/db` (aus deren Quelltext ermittelt) nur in den Dateien der Liste `ERLAUBT`; keine Tabellen-Objekte, Treiber oder eigenes schreibendes SQL in Web-App und Worker.                        |
| `apps/worker/src/gate-pflicht.test.ts`        | ein Auftrag über den echten Handler des Workers: Modell-Anfrage mit Entscheidung und Ergebnis, der Motor läuft nur dazwischen, eine Ablehnung erreicht ihn nie, der Worker schreibt nur Lauf, Antwort, Ereignisse und Belege.                                                                                                                                            |

Eine neue Route bekommt in `gate-pflicht.test.ts` einen Fall (`AKTIONS_FAELLE` bzw. `LESE_FAELLE`), sonst schlagen Typprüfung und Test fehl. Eine neue Datei, die schreibt, kommt mit Begründung in die Liste `ERLAUBT`. `BEKANNTE_LUECKEN` nennt lesende Routen, die heute noch ohne Tor schreiben; der Test meldet, sobald ein Eintrag überflüssig ist.

### Ende-zu-Ende im Browser

`tools/e2e` startet PaiBot im Produktions-Build und geht den ganzen Weg im Browser:

| Bereich                   | Was geprüft wird                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Einrichtung               | Code, Passwort, Anbieter eintragen und Verbindung testen, Modell wählen                                                                                                                                                                                                                                                                                                                                               |
| Chat                      | Nachricht senden, Antwort kommt Stück für Stück (vorläufig, dann als Ganzes), Verlauf nach dem Neuladen, Beleg öffnen und prüfen                                                                                                                                                                                                                                                                                      |
| Nachschlagen in der Doku  | Werkzeug-Zeile mit Quellen, Antwort, Beleg gültig; eine Frage ohne Fund (Zeile „nichts gefunden“, danach die Antwort des Modells, zwei Anfragen beim Test-Anbieter); Knopf „Schritte“ aus und an                                                                                                                                                                                                                      |
| Handy-Format (390 px)     | senden, Antwort läuft vorläufig, Neuladen mitten in der Antwort, „Stopp“ bricht sie ab (der Test-Anbieter sieht den Abbruch, der Text bis dahin steht als Zwischenschritt), Beleg als Blatt von unten                                                                                                                                                                                                                 |
| Datenschleuse             | mit einer Beispiel-Datenschleuse (`scripts/doku/schleuse-attrappe.mjs`): Standard einschalten, Nachricht mit „geschützt über die Datenschleuse“; „Schlüssel passt nicht“ im Chat mit Ausweg und auf der Seite Datenschleuse, dabei geht keine Anfrage an den Anbieter                                                                                                                                                 |
| Passwort ändern           | falsches aktuelles Passwort ändert nichts; danach ist das zweite Gerät abgemeldet, das alte Passwort gilt nicht mehr, das neue schon                                                                                                                                                                                                                                                                                  |
| Anmelde-Schutz            | fünf Fehlversuche sperren die Adresse (auch das richtige Passwort kommt dann nicht durch), viele Versuche aus vielen Adressen lösen die gemeinsame Bremse aus, ein bekanntes Gerät kommt trotzdem durch                                                                                                                                                                                                               |
| Belege                    | ganze Kette prüfen, Export, `pnpm belege:pruefen` auf dem Export                                                                                                                                                                                                                                                                                                                                                      |
| Zugang und Grenzen        | Abmelden und Anmelden, Tagesbudget setzen, Ablehnung durch das Tor im Chat                                                                                                                                                                                                                                                                                                                                            |
| Seite Modell und Anbieter | falscher Schlüssel wird abgelehnt (beim Anbieter nur die Prüfung, kein Chat, kein Beleg); Schlüssel ersetzen nach Schlüsselwechsel beim Anbieter, Verbindung steht, Chat geht durch, Beleg stimmt; anderes Modell wählen, nach Neuladen „aktuell“, die nächste Anfrage nennt das neue Modell, Beleg stimmt                                                                                                            |
| Seite Bot                 | leerer Name wird erklärt und nicht gespeichert (kein Beleg); Name und Anweisung ändern, nach Neuladen da, die nächste Anfrage trägt die Anweisung, Beleg stimmt                                                                                                                                                                                                                                                       |
| Team aus Vorlage          | Vorlage öffnen (Beleg), Vorschau mit Leitung, Zusammenarbeit, Abnahme, Kosten-Hinweis und jeder Anweisung im vollen Wortlaut; die Leitung lässt sich nicht abwählen; einen Wortlaut ändern, einen Bot abwählen, anlegen (Beleg, Team mit drei Bots), der geänderte Wortlaut steht beim neuen Bot; „Rückgängig“ nimmt alles zurück. Danach derselbe Weg im Format 390 px, dort zusätzlich: nichts ragt seitlich hinaus |

```bash
pnpm build
node tools/e2e/src/e2e.mjs --ausgabe /var/tmp/paibot-e2e
```

Was passiert:

1. Postgres: ein eigener Server aus den Programmen des Systems (Passwort-Anmeldung, freier Port, nur `127.0.0.1`). Mit `PAIBOT_E2E_DATABASE_URL` (Benutzer, der Datenbanken und Rollen anlegen darf) legt die Prüfung stattdessen eine eigene Wegwerf-Datenbank auf diesem Server an und löscht sie am Ende. Dazu Test-Anbieter, Beispiel-Datenschleuse und ein Migrations-Schritt wie der Dienst `migrate` (mit allen drei Verbindungen: legt App- und Worker-Rolle an und richtet die Warteschlange ein). Danach startet die Web-App nur mit der App-Rolle (`DATABASE_URL`), der Worker nur mit der eigenen Worker-Rolle (`DATABASE_WORKER_URL`, `tools/e2e/src/stack.mjs`).
2. Web-App, Worker und Migrations-Schritt laufen mit der Netz-Sperre (`tools/e2e/src/netz-sperre.cjs`, geladen über `NODE_OPTIONS=--require`). Sie lässt nur Postgres, den Test-Anbieter, die Beispiel-Datenschleuse (nur Worker) und (für die Web-App) die eigene Adresse zu. Jeder andere Verbindungsaufbau und jede Namensauflösung wird abgebrochen und in `netz.jsonl` festgehalten.
3. Im Browser wird jede Anfrage an einen anderen Host als die App abgebrochen und gezählt. Konsolenfehler und CSP-Verletzungen werden gesammelt; nur Fehler-Antworten, die ein Schritt absichtlich auslöst (falsches Passwort, Sperre), zählen nicht.
4. Grün ist die Prüfung nur, wenn alle Schritte klappen, die Sperre in allen drei Prozessen geladen war und es keinen Verstoß, keine fremde Anfrage und keinen Konsolenfehler gab.
5. Am Ende räumt das Skript alles ab (Prozesse, Datenbank, temporäre Ordner). Im Ausgabe-Ordner bleiben `ergebnis.json`, die Logs (`web.log`, `worker.log`, `worker-2.log` …, `anbieter.log`, `migrate.log`) und ein Bild je Schritt.

Gegenproben: `--gegenprobe server` lädt in die Web-App zusätzlich einen absichtlichen Aufruf nach außen, `--gegenprobe browser` ruft im Browser eine fremde Adresse auf. Beide Male muss die Prüfung rot werden. Viele Schritte haben ihre Gegenprobe eingebaut, zum Beispiel: Bei „Schlüssel passt nicht“ darf beim Anbieter nichts ankommen, bei der Sperre darf auch das richtige Passwort nicht durchkommen, ein abgelehnter Schlüssel und ein leerer Bot-Name dürfen keinen Beleg erzeugen. Belege werden dabei über `/api/belege` gezählt; wer die Seite „Modell und Anbieter“ öffnet, gleicht die Modell-Liste ab und erzeugt selbst einen Beleg „Anbieter gespeichert“, deshalb zählt die Prüfung nur zwischen zwei Handgriffen auf derselben Seite.

Ohne Playwright meldet das Skript „ÜBERSPRUNGEN“ und endet mit Exit 0, mit `PAIBOT_E2E_PFLICHT=1` (so in der CI) dagegen mit Exit 1. Playwright ist nicht im Projekt enthalten (einmalig einrichten: `pnpm doku:browser --einrichten`, siehe unten).

Was die Netz-Sperre nicht sieht: Verbindungen aus nativen Erweiterungen oder über interne Bindungen von Node am Modul `net` vorbei, Kind-Prozesse, die `NODE_OPTIONS` nicht erben, Programme außerhalb von Node (Postgres selbst, der Browser), lokale Unix-Sockets (zugelassen) und alles vor dem Laden der Sperre. Die Dienstnamen aus Docker Compose (`postgres`, `datenschleuse`, `web`, `worker`), die die Anbieter-Schicht zur Sicherheit auflöst, beantwortet die Sperre selbst mit „unbekannt“; sie stehen als `name-lokal` im Log und zählen nicht als Verstoß.

### Browser-Tests der Oberfläche

Fokus-Falle, Tastatur und Maße der Bausteine lassen sich nur in einem echten Browser prüfen. Die Tests liegen in `packages/ui/browser/` und laufen mit Vitest und Playwright (Chromium).

```bash
pnpm --filter @paibot/ui test:browser
```

Das braucht:

- Playwright **1.63.0** mit dem passenden Chromium (Fassung 153, Revision 1243). Playwright gehört nicht zu den Abhängigkeiten des Projekts, die Fassung ist aber festgelegt (siehe „Der Browser ist festgelegt“ unten): `pnpm doku:browser --einrichten` holt genau diese Fassung, `pnpm doku:browser` prüft sie. Ein Playwright aus `NODE_PATH` oder einer globalen Installation wird weiterhin gefunden.
- Keinen gebauten Stand und keine laufende App: Jede Testdatei startet selbst einen Vite-Server auf einem freien Port und liefert ihre Prüfseite aus.
- Keinen Zugang nach außen: Chromium löst nur `127.0.0.1` auf, ein Aufruf nach draußen scheitert sofort (`packages/ui/browser/hilfen.mjs`).

Der Aufruf setzt `PAIBOT_BROWSER_TESTS=1`: Fehlt Playwright oder Chromium, schlägt der Lauf fehl. Unter `pnpm test` werden diese Tests ohne die Variable übersprungen.

Für neue Browser-Tests gilt: Jeder Vite-Server bekommt mit `neuerCacheOrdner()` einen eigenen Zwischenspeicher (Option `cacheDir`) und räumt ihn mit `loescheCacheOrdner()` auf, und `chromium.launch(CHROMIUM_OPTIONEN)` startet den Browser. Teilen sich die Server den Standard-Ordner `node_modules/.vite`, bündeln sie beim ersten Lauf gleichzeitig dieselben Abhängigkeiten, und die Prüfseite bleibt leer.

### Der Browser ist festgelegt

Doku-Bilder und Browser-Läufe nehmen **nicht** irgendeinen Browser, sondern den im Repo
festgelegten. Grund: `pnpm doku:screenshots` erklärt eine Aufnahme für ungültig, sobald die Konsole
irgendeine Meldung `error` oder `warning` bringt (`scripts/doku/konsole.mjs`). Welche Meldungen
kommen, entscheidet der Browser. Am 30.11.2026 hat das eine Maschine blockiert: Chromium
159.0.8154.6 kennt den Eintrag `browsing-topics` der `Permissions-Policy` nicht mehr und warnt auf
jeder Seite der App über den unbekannten Eintrag, womit jede Aufnahme fiel. Das gepinnte Chromium
153.0.8010.12 warnt nicht. Die Kopfzeile selbst bleibt, wie sie ist – sie gehört zu den
Sicherheits-Kopfzeilen (`apps/web/src/lib/kopfzeilen.ts`), und das Prüfnetz bleibt scharf.

| Was        | Wert                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------- |
| Playwright | aus `tools/e2e/playwright-ci/package.json` – dieselbe Liste mit Prüfsummen, aus der die CI installiert            |
| Chromium   | Hauptfassung 153 (voll 153.0.8010.12, Revision 1243), Konstante `CHROMIUM_ERWARTET` in `scripts/doku/browser.mjs` |
| Einrichten | `pnpm doku:browser --einrichten`                                                                                  |
| Prüfen     | `pnpm doku:browser`                                                                                               |

```bash
pnpm doku:browser --einrichten   # genau die festgelegte Fassung samt Chromium holen
pnpm doku:browser                # Prüfschritt: Pin, gefundene Fassung, Herkunft, Chromium
```

`--einrichten` geht nach dem Rezept der CI: die gesperrte Liste in einen Ordner außerhalb des
Projekts kopieren, `npm ci --ignore-scripts` (jedes Paket gegen seine Prüfsumme), dann Chromium über
die Playwright-Befehlszeile. Der Ordner ist `~/.cache/paibot/playwright-<fassung>` (bzw. unter
`XDG_CACHE_HOME`) und steht fest, damit die Skripte ihn ohne `NODE_PATH` finden.

Gesucht wird in dieser Reihenfolge (`scripts/doku/browser.mjs`, Funktion `ladePlaywright`):

1. `PAIBOT_PLAYWRIGHT` – ein Ordner `node_modules`, in dem Playwright liegt (bewusst gesetzt)
2. der Ordner aus `--einrichten`
3. die normale Auflösung von Node, also auch `NODE_PATH` – so macht es die CI

Der eingerichtete Ordner gewinnt damit gegen eine fremde Fassung im Pfad oder in `NODE_PATH`.
Passt die gefundene Playwright-Fassung nicht zum Pin oder die Chromium-Hauptfassung nicht zur
Erwartung, bricht der Lauf ab und nennt beide Fassungen, die Herkunft und den Einrichtungs-Befehl.

**Wenn du die Fassung erhöhst**, sind es drei Stellen: die Liste in `tools/e2e/playwright-ci/`,
`PLAYWRIGHT_VERSION` in der CI und `CHROMIUM_ERWARTET` in `scripts/doku/browser.mjs`. Die dritte
vergisst man leicht – darum hält `pruefeErwartung` die Konstante bei jedem Lauf gegen das, was die
gefundene Fassung selbst angibt (`playwright-core/browsers.json`). Stimmen sie nicht, sagt die
Meldung genau das:

```
Die Erwartung im Repo ist veraltet: Playwright 1.64.0 bringt Chromium 156.… (Revision 1250) mit,
CHROMIUM_ERWARTET nennt aber 153.0.8010.12 (Revision 1243).
```

Das ist bewusst **nicht** die Meldung „Falscher Browser“: Der Browser ist ja der festgelegte, nur
die Angabe im Repo ist alt. Danach gilt: Doku-Bilder neu aufnehmen und dabei nachsehen, ob das
neue Chromium über die Kopfzeilen der App warnt – sonst fällt jede Aufnahme.

### In der CI

| Job             | Was er tut                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e`           | nach `check`: Postgres als Dienst-Container, Playwright in fester Fassung, `pnpm build`, die Prüfung oben, danach beide Gegenproben (müssen mit Exit 1 und der passenden Meldung enden). Im Fehlerfall stehen Schritte, Prüfungen und die Enden der Logs im Protokoll.                                                                                                                                                                                                                                                                                                                                                                         |
| `browser`       | nach `check`: Playwright und Chromium in fester Fassung (wie in `e2e`), dann `pnpm --filter @paibot/ui test:browser`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ohne-internet` | nach `check`: der echte Docker-Stack mit `deploy/docker-compose.ohne-internet.yml`. Dort ist auch das Netz `paibot-aussen` intern, der Test-Anbieter steht im selben Netz, `web` veröffentlicht keinen Port. Ein Prüf-Container im Netz geht über HTTP Einrichtung, eine Nachricht mit Antwort, die Kette der Belege und den Export samt eigenständigem Prüfer durch (`tools/e2e/src/ohne-internet.mjs`). Danach versucht `tools/e2e/src/netz-probe.cjs` aus `web` und `worker` Verbindungen nach draußen (ein Dienst auf dem Runner, öffentliche Adressen, Namen): keine darf klappen, Postgres und der Test-Anbieter müssen erreichbar sein. |

Den Job `ohne-internet` kannst du mit Docker auch lokal nachstellen:

```bash
sh deploy/env-erzeugen.sh deploy/.env
echo "FAKE_PROVIDER_API_KEY=$(od -An -tx1 -N24 /dev/urandom | tr -d ' \n')" >> deploy/.env
pnpm exec turbo run build --filter=@paibot/receipts
compose="docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.ohne-internet.yml --env-file deploy/.env"
$compose up -d --build
code=$($compose logs web | grep -oE 'Einrichtungs-Code: [0-9A-Z-]{14}' | tail -1 | cut -d' ' -f2)
mkdir -p /tmp/paibot-ohne-internet && chmod 0777 /tmp/paibot-ohne-internet
PAIBOT_PRUEF_CODE="$code" $compose --profile pruefen run --rm pruefer
$compose exec -T web node - --draussen 1.1.1.1:443 example.org:443 --drinnen postgres:5432 < tools/e2e/src/netz-probe.cjs
$compose --profile pruefen down -v
```

### Berechtigungen in Tests

Code, der eine Berechtigung des Tors braucht (zum Beispiel `resolveModel`), testest du mit dem Test-Zugang des Tors:

```ts
import { withTestPermit } from "@paibot/gate/testing";

await withTestPermit(aktion, fakten, async (permit) => {
  const model = resolveModel(permit, wahl, { secretsKey });
  // …
});
```

Die Berechtigung entsteht auf demselben Weg wie im Tor und gilt nur innerhalb der Funktion. Eine Lint-Regel erlaubt Importe von `@paibot/<paket>/testing` nur in Tests (`*.test.ts`).

## So sieht es aus

Der Test-Anbieter hat keine Oberfläche, darum gibt es hier keine Screenshots. Beim Start meldet er:

```text
Test-Anbieter bereit: http://127.0.0.1:8080/v1
```

## Einstellungen

| Einstellung             | Wo                          | Bedeutung                                                              | Standard                           |
| ----------------------- | --------------------------- | ---------------------------------------------------------------------- | ---------------------------------- |
| `FAKE_PROVIDER_PORT`    | Umgebungsvariable           | Port; `0` wählt einen freien                                           | `0` (im Image `8080`)              |
| `FAKE_PROVIDER_HOST`    | Umgebungsvariable           | Adresse, an die er sich bindet                                         | `127.0.0.1` (im Image `0.0.0.0`)   |
| `FAKE_PROVIDER_API_KEY` | Umgebungsvariable           | verlangt `Authorization: Bearer <Schlüssel>`, sonst Fehler 401         | leer (keine Anmeldung)             |
| `reply`                 | `configure` / `…/verhalten` | Antworttext (im Code auch eine Funktion der Nachrichten)               | ein kurzer Satz                    |
| `chunkChars`            | `configure` / `…/verhalten` | Zeichen pro Stück im Strom                                             | 8                                  |
| `firstChunkDelayMs`     | `configure` / `…/verhalten` | Pause vor dem ersten Stück                                             | 0                                  |
| `chunkDelayMs`          | `configure` / `…/verhalten` | Pause zwischen den Stücken                                             | 0                                  |
| `holdAfterChunks`       | `configure` / `…/verhalten` | hält den Strom nach so vielen Text-Stücken an, bis der Client schließt | 0 (nie)                            |
| `models`                | `configure` / `…/verhalten` | Modell-Liste (`id`, `name`, `contextLength`, `modality`, …)            | zwei Text-Modelle, ein Bild-Modell |
| `toolCall`              | `configure` / `…/verhalten` | meldet einen Werkzeug-Aufruf (`name`, `arguments`); `null` entfernt    | aus                                |
| `script`                | `configure` / `…/drehbuch`  | Drehbuch über mehrere Schritte (siehe oben); `null` entfernt           | aus                                |

Fehler legst du mit `failNext` bzw. `…/fehler` fest:

| `kind`    | Wirkung                                                              |
| --------- | -------------------------------------------------------------------- |
| `status`  | antwortet mit dem Status (400 bis 599) und optional `body`           |
| `abbruch` | trennt die Verbindung nach `afterChunks` Stücken im Strom            |
| `haengen` | antwortet nie; endet erst, wenn der Aufrufer die Verbindung schließt |

## So funktioniert es

- **Pfade:** `GET /v1/models` (Liste mit `architecture.modality`, `supported_api_endpoints`, `supported_parameters`) und `POST /v1/chat/completions`. Dazu `GET /health` für Container-Prüfungen.
- **Strom:** Mit `stream: true` kommen Server-Sent Events im OpenAI-Format, am Ende `data: [DONE]`. Die Token-Zahlen (`usage`) stehen im letzten Stück, aber nur mit `stream_options.include_usage`. Ohne Strom steht `usage` in der Antwort. Die Zahlen sind eine gleichbleibende Schätzung (ein Token je vier Zeichen).
- **Werkzeug-Aufruf:** Mit `toolCall` kommt der Aufruf im Strom (Name zuerst, Argumente in Stücken, Ende mit `finish_reason: "tool_calls"`). Steht in den Nachrichten als letztes ein Ergebnis mit Rolle `tool`, antwortet er wieder mit Text.
- **Drehbuch:** Mit `script` beantwortet er die n-te Chat-Anfrage mit `steps[n]` (Code: `tools/fake-provider/src/drehbuch.ts`, Antwort-Aufbau in `tools/fake-provider/src/index.ts`). `toolCall` und `reply` gelten dann nur noch nach dem letzten Schritt mit `after: "normal"`.
- **Anmeldung:** Ist ein Schlüssel gesetzt, gibt ein falscher oder fehlender Schlüssel Fehler 401 im OpenAI-Fehlerformat.
- **Protokoll:** Jede Anfrage an `/v1/…` landet nur im Speicher (Methode, Pfad, Kopfzeilen, Körper, Zeitpunkt). Nichts wird auf Platte oder ins Log geschrieben. `closedByClient` zeigt, ob der Aufrufer die Verbindung vor dem Ende der Antwort geschlossen hat, so prüfst du, dass ein Abbruch wirklich beim Anbieter ankommt. Die Steuerung gibt den Schlüssel nicht im Klartext wieder.
- **Unabhängig:** Parallele Anfragen stören sich nicht. Er baut nie eine Verbindung nach außen auf und nutzt nur `node:http`.

## Grenzen

- Er ist ein Test-Werkzeug, kein Modell: Antworten sind festgelegter Text, keine echte Sprachverarbeitung.
- Die Token-Zahlen sind geschätzt, nicht die eines echten Modells.
- Die Steuerung unter `/_steuerung/` antwortet ohne Schlüssel nur auf Anfragen von derselben Maschine (Loopback). Mit `FAKE_PROVIDER_CONTROL_KEY` verlangt sie die Kopfzeile `x-steuerung-schluessel` mit diesem Wert. Binde ihn trotzdem nie an ein offenes Netz, ein Container gehört in ein internes Netz.
- Er bildet das Format nach, das PaiBot heute nutzt (OpenAI-kompatibel), nicht jeden Anbieter. Was echte Anbieter zusätzlich oder anders senden, taucht im Drehbuch nur auf, wenn du es dort nachstellst.
- Nur Chat und Modell-Liste sind nachgebildet (keine Einbettungen, keine Bilder).
- Gebaut ist der Docker-Stack ohne Weg nach draußen: der CI-Job `ohne-internet` mit `deploy/docker-compose.ohne-internet.yml` (siehe oben). Noch nicht gebaut sind Playwright-Tests im Compose-Stack und der nächtliche Lauf mit Datenschleuse. Die Browser-Prüfung mit Playwright läuft heute ohne Docker, mit der Netz-Sperre in den Node-Prozessen (siehe oben).

## Fehlerbehebung

| Beobachtung                                                                                                                | Ursache                                                      | Was tun                                                                          |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Fehler 401 vom Test-Anbieter                                                                                               | Schlüssel gesetzt, aber ein anderer gesendet                 | gleichen Schlüssel verwenden oder `apiKey` leeren                                |
| Aus dem Container nicht erreichbar                                                                                         | bindet standardmäßig nur an `127.0.0.1`                      | `FAKE_PROVIDER_HOST=0.0.0.0` setzen (im Image schon so)                          |
| Port belegt                                                                                                                | fester Port wird schon genutzt                               | `FAKE_PROVIDER_PORT=0` oder anderen Port nehmen                                  |
| Test hängt                                                                                                                 | `haengen` war geplant und niemand bricht ab                  | im Test abbrechen, `reset()` oder `stop()` beendet es                            |
| Werkzeug-Aufruf kommt immer wieder                                                                                         | `toolCall` bleibt gesetzt, bis er entfernt wird              | nach dem Aufruf `configure({ toolCall: undefined })`                             |
| E2E: „Kein Postgres gefunden“                                                                                              | `initdb` fehlt im System                                     | Postgres installieren oder `PAIBOT_DOKU_PG_BIN` setzen                           |
| E2E: „Nicht gebaut“                                                                                                        | `pnpm build` fehlt                                           | `pnpm build`, dann erneut                                                        |
| E2E: Verstoß in `netz.jsonl`                                                                                               | ein Prozess wollte nach außen                                | `rolle`, `ziel` und `stapel` im Eintrag zeigen, wer                              |
| Tests gegen Postgres übersprungen                                                                                          | `PAIBOT_TEST_DATABASE_URL` ist nicht gesetzt                 | Variable auf einen Wegwerf-Server setzen (siehe oben)                            |
| Browser-Tests: `#wurzel > *` nie sichtbar                                                                                  | Server teilen sich den Zwischenspeicher `node_modules/.vite` | je Server `cacheDir` mit `neuerCacheOrdner()` setzen                             |
| Browser-Tests: Chromium nicht gefunden                                                                                     | Playwright oder Chromium fehlt                               | `pnpm doku:browser --einrichten` (siehe oben)                                    |
| Jede Aufnahme fällt mit „Konsole (warning): Error with Permissions-Policy header: Unrecognized feature: 'browsing-topics'“ | ein zu neues Chromium; die Funktion kennt es nicht mehr      | `pnpm doku:browser` zeigt es, `pnpm doku:browser --einrichten` stellt es richtig |
| `Falscher Browser: Playwright … statt der festgelegten Fassung …`                                                          | eine andere Fassung im Pfad oder in `NODE_PATH`              | `pnpm doku:browser --einrichten`; der eingerichtete Ordner gewinnt danach        |
