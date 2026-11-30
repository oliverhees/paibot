<!--
PaiBot – Entwickler-Doku: Überblick, Aufbau des Monorepos, lokal prüfen und testen, Liste der Seiten.

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-21
-->

# Entwickler-Doku

**Ergebnis:** Zu jeder Funktion gibt es neben der Anwender-Seite eine Seite für Entwickler: wie sie gebaut ist, welche Dateien, Tabellen, Routen und Aktionen beteiligt sind, wie sie abgesichert und getestet ist und was noch fehlt. Jede Aussage nennt die Stelle im Code.

Die Anwender-Doku steht in der [Übersicht der Doku](../README.md). Wie man lokal entwickelt und den Test-Anbieter benutzt, beschreibt [Entwickeln und Testen](../entwickeln.md); den Gesamtaufbau [Architektur](../architektur.md).

## Seiten

| Funktion                                            | Entwickler-Seite                                       | Anwender-Seite                                                              |
| --------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Einrichtung und Zugang                              | [einrichtung-und-zugang.md](einrichtung-und-zugang.md) | [funktion-einrichtung-und-zugang.md](../funktion-einrichtung-und-zugang.md) |
| Chat                                                | [chat.md](chat.md)                                     | [funktion-chat.md](../funktion-chat.md)                                     |
| Bot                                                 | [bot.md](bot.md)                                       | [funktion-bot.md](../funktion-bot.md)                                       |
| Anbieter und Modelle                                | [anbieter-und-modelle.md](anbieter-und-modelle.md)     | [funktion-anbieter-und-modelle.md](../funktion-anbieter-und-modelle.md)     |
| Datenschleuse                                       | [datenschleuse.md](datenschleuse.md)                   | [funktion-datenschleuse.md](../funktion-datenschleuse.md)                   |
| Belege                                              | [belege.md](belege.md)                                 | [funktion-belege.md](../funktion-belege.md)                                 |
| Das Tor und die Regeln                              | [tor.md](tor.md)                                       | [funktion-tor.md](../funktion-tor.md)                                       |
| Einstellungen und Info                              | [einstellungen.md](einstellungen.md)                   | [funktion-einstellungen.md](../funktion-einstellungen.md)                   |
| Selbsttest                                          | [selbsttest.md](selbsttest.md)                         | [funktion-selbsttest.md](../funktion-selbsttest.md)                         |
| Sicherung                                           | [sicherung.md](sicherung.md)                           | [sicherung.md](../sicherung.md)                                             |
| Apps (Datenmodell)                                  | [apps-datenmodell.md](apps-datenmodell.md)             | [funktion-tor.md](../funktion-tor.md#pai-liest-in-apps-fassung-3)           |
| Installierbare Web-App                              | [web-app.md](web-app.md)                               | [installation.md](../installation.md#als-web-app-installieren)              |
| Bots und Teams (Datenbank)                          | [bots-und-teams.md](bots-und-teams.md)                 | [funktion-tor.md](../funktion-tor.md#bots-pausieren-und-teams-fassung-4)    |
| Datenbank für Teams (A)                             | [datenbank-teams-a.md](datenbank-teams-a.md)           | [funktion-datenbank-teams-a.md](../funktion-datenbank-teams-a.md)           |
| Team-Entwurf (Format)                               | [team-entwurf.md](team-entwurf.md)                     | folgt mit der Oberfläche                                                    |
| Doku-Index im Image                                 | [doku-index.md](doku-index.md)                         | –                                                                           |
| In der Doku nachschlagen (noch nicht eingeschaltet) | [doku-nachschlagen.md](doku-nachschlagen.md)           | –                                                                           |
| Teamchat (Regeln)                                   | [teamchat.md](teamchat.md)                             | –                                                                           |
| Werkzeug-Kern (Vertrag, Datenbank, Schleife)        | [werkzeug-kern.md](werkzeug-kern.md)                   | [funktion-tor.md](../funktion-tor.md)                                       |
| Apps (MCP-Schicht, noch nicht angeschlossen)        | [apps.md](apps.md)                                     | folgt mit der Oberfläche                                                    |
| Fertige Apps (Verzeichnis der Vorlagen)             | [fertige-apps.md](fertige-apps.md)                     | [funktion-fertige-apps.md](../funktion-fertige-apps.md)                     |
| Datenbank (Abgleich-Klasse je Tabelle)              | [datenbank.md](datenbank.md)                           | –                                                                           |
| Datenbank für Aufträge                              | [auftraege.md](auftraege.md)                           | –                                                                           |
| Vorlage                                             | [VORLAGE.md](VORLAGE.md)                               | –                                                                           |

## Aufbau des Monorepos

pnpm-Workspace mit den Ordnern `apps/*`, `packages/*` und `tools/*` (`pnpm-workspace.yaml`), gebaut mit Turborepo (`turbo.json`). Node.js steht in `.nvmrc` (26), pnpm in `package.json` (Feld `packageManager`). In der CI nimmt `setup-node` aus `.nvmrc` die jeweils neueste 26er-Fassung, die Docker-Images sind dagegen mit Digest auf Node 26.13.1 gepinnt; die CI kann also eine neuere Fassung als die Images nutzen. Das Werkzeug `corepack` kommt in Images, Sicherung und CI aus `deploy/corepack` (Fassung und Prüfsummen in `package.json` und `package-lock.json`, installiert mit `npm ci --ignore-scripts`). Dependabot beobachtet diesen Ordner (`.github/dependabot.yml`); hebt ein Dockerfile-Update den Node-Digest, wird `tools/lint-regeln/src/werkzeug-gesperrt.test.ts` rot, bis `ci.yml`, `deploy/sicherung.sh` und die Compose-Datei im selben Commit nachgezogen sind.

| Ordner                 | Paket                   | Inhalt                                                                     |
| ---------------------- | ----------------------- | -------------------------------------------------------------------------- |
| `apps/web/`            | `@paibot/web`           | Web-App (Next.js): Seiten, API-Routen, Proxy                               |
| `apps/worker/`         | `@paibot/worker`        | Worker: holt Läufe aus der Warteschlange und führt sie aus                 |
| `packages/shared/`     | `@paibot/shared`        | gemeinsame Verträge: Aktionen, Regeln, Belege, Ereignisse, Eingaben, Texte |
| `packages/gate/`       | `@paibot/gate`          | das Tor                                                                    |
| `packages/receipts/`   | `@paibot/receipts`      | Belege: bauen, anhängen, prüfen, exportieren; Befehl `belege:pruefen`      |
| `packages/db/`         | `@paibot/db`            | Schema, Migrationen (`packages/db/drizzle/`), Zugriff (`repo`), Rollen     |
| `packages/crypto/`     | `@paibot/crypto`        | Wurzel-Geheimnis, Schlüssel, Passwörter, Tokens, Signaturen                |
| `packages/llm/`        | `@paibot/llm`           | Anbieter-Schicht und Modell-Zugang                                         |
| `packages/agents/`     | `@paibot/agents`        | Motor und Lauf-Steuerung                                                   |
| `packages/jobs/`       | `@paibot/jobs`          | Warteschlange (pg-boss)                                                    |
| `packages/ui/`         | `@paibot/ui`            | Bausteine der Oberfläche und Design-Tokens                                 |
| `packages/mcp/`        | `@paibot/mcp`           | Platzhalter, noch ohne Inhalt (`packages/mcp/src/index.ts`)                |
| `packages/stub/`       | `@paibot/stub`          | Fehler „noch nicht umgesetzt“                                              |
| `tools/fake-provider/` | `@paibot/fake-provider` | Test-Anbieter für Tests ohne echtes Modell                                 |
| `tools/durchstich/`    | `@paibot/durchstich`    | Tests über alle Bausteine im Zusammenspiel                                 |
| `tools/e2e/`           | `@paibot/e2e`           | Ende-zu-Ende-Lauf (`pnpm e2e`)                                             |
| `tools/lint-regeln/`   | `@paibot/lint-regeln`   | eigene Lint-Regeln und Tests der Skripte (u. a. `pnpm doku:check`)         |
| `scripts/`             | –                       | Skripte der Wurzel: Doku-Check, Urheber-Kopf, Lizenzen, Screenshots        |
| `deploy/`              | –                       | Docker Compose und Hilfsskripte für den Betrieb                            |
| `services/browser/`    | –                       | geplanter Browser-Dienst, nur Beschreibung (`services/browser/README.md`)  |

Abhängigkeiten zwischen den Paketen begrenzt `biome.json` (`noRestrictedImports`); zum Beispiel darf die Web-App `@paibot/llm/modell` nicht importieren.

## Lokal prüfen und testen

Diese Befehle sind am 21.11.2026 in einem frischen Arbeitsstand gelaufen, ohne Datenbank-Server (ohne `PAIBOT_TEST_DATABASE_URL`):

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm headers:check
pnpm typecheck
pnpm exec turbo run test --concurrency=1 --continue --force
pnpm build
pnpm licenses:check
pnpm doku:check --streng
```

Ergebnis dieses Laufs:

| Befehl                                                        | Ergebniszeile                                           |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| `pnpm lint`                                                   | `Checked 766 files in 9s. No fixes applied.`            |
| `pnpm headers:check`                                          | `Urheber-Kopf ok (720 Dateien geprüft).`                |
| `pnpm typecheck`                                              | `Tasks: 16 successful, 16 total`                        |
| `pnpm exec turbo run test --concurrency=1 --continue --force` | `Tasks: 18 successful, 18 total`                        |
| `pnpm build`                                                  | `Tasks: 4 successful, 4 total`                          |
| `pnpm licenses:check`                                         | `Lizenz-Check bestanden.`                               |
| `pnpm doku:check --streng`                                    | `Doku-Check bestanden: 0 Fehler, 0 Warnungen (streng).` |

Tests je Paket in diesem Lauf. Ganz übersprungen wurden die Testdateien, die einen echten Postgres-Server (`PAIBOT_TEST_DATABASE_URL`), Playwright (`packages/ui/browser/tastatur.test.mjs`) oder eine laufende Datenschleuse (`tools/durchstich/src/schleuse-vertrag.test.ts`) brauchen; dazu einzelne Tests in anderen Dateien.

| Paket                   | Tests                          |
| ----------------------- | ------------------------------ |
| `@paibot/web`           | 803 bestanden, 8 übersprungen  |
| `@paibot/gate`          | 748 bestanden                  |
| `@paibot/db`            | 394 bestanden, 42 übersprungen |
| `@paibot/llm`           | 232 bestanden                  |
| `@paibot/receipts`      | 149 bestanden, 3 übersprungen  |
| `@paibot/agents`        | 128 bestanden, 1 übersprungen  |
| `@paibot/lint-regeln`   | 124 bestanden, 1 übersprungen  |
| `@paibot/shared`        | 119 bestanden                  |
| `@paibot/crypto`        | 94 bestanden                   |
| `@paibot/worker`        | 91 bestanden, 1 übersprungen   |
| `@paibot/fake-provider` | 42 bestanden                   |
| `@paibot/ui`            | 40 bestanden, 12 übersprungen  |
| `@paibot/jobs`          | 36 bestanden, 5 übersprungen   |
| `@paibot/durchstich`    | 11 bestanden, 19 übersprungen  |
| `@paibot/e2e`           | 5 bestanden                    |
| `@paibot/stub`          | 2 bestanden                    |

Die Zahlen gelten für diesen Stand und ändern sich mit jedem neuen Test.

Gut zu wissen:

- Ohne `PAIBOT_TEST_DATABASE_URL` laufen die Datenbank-Tests mit PGlite im Speicher; Tests gegen echtes Postgres werden übersprungen (z. B. `packages/receipts/src/postgres.test.ts`, `apps/worker/src/postgres.test.ts`). Wie man sie mit einem Wegwerf-Server laufen lässt, steht in [Entwickeln und Testen](../entwickeln.md#tests-gegen-echtes-postgres).
- Die CI führt die Tests mit `pnpm test --concurrency=1` aus (`.github/workflows/ci.yml`).
- Ein einzelnes Paket testen: `pnpm --filter <paket> test`, z. B. `pnpm --filter @paibot/gate test`.

## Geheimnisse und Schwachstellen in der CI

Zwei Prüfungen in `.github/workflows/ci.yml` messen, ob das Projekt Geheimnisse und bekannte Schwachstellen vermeidet. Beide laufen als Docker-Image mit Fassung und Digest (keine Action), damit sich der Inhalt nicht unbemerkt ändert.

- **gitleaks** (Job `geheimnisse`): sucht über die ganze Git-Historie (`fetch-depth: 0`) nach Geheimnissen. Ein Fund in einem alten Commit macht die Prüfung rot, auch wenn die Datei längst geändert ist. Ein Fund heißt: Geheimnis widerrufen bzw. austauschen; die Historie umzuschreiben genügt nicht. Lokal funktionieren sowohl `git /repo` als auch `dir /repo`: `docker run --rm -v "$PWD:/repo:ro" <Image aus ci.yml> git /repo --config /repo/.gitleaks.toml --redact --no-banner`.
- **Trivy** (Schritt im Job `docker`): ermittelt die Compose-Dienste mit Build-Anweisung aus der aufgelösten Konfiguration und prüft jedes in diesem Lauf gebaute Image. Die Liste darf nicht leer sein und muss `paibot:lokal` enthalten; andernfalls scheitert die Prüfung. Mit `--profile schleuse` werden die Dienste dieses Profils aktiviert. Ein Image der Compose-Liste, das in diesem Lauf nicht vorhanden ist, wird übersprungen und im Protokoll genannt. Das über die Test-Overlays gebaute Testdouble `paibot-fake-provider:test` gehört nicht zu dieser Compose-Liste und wird nicht gescannt. Jedes geprüfte Image wird als Tar-Archiv an Trivy übergeben; der Scanner erhält keinen Docker-Socket. CRITICAL oder HIGH mit verfügbarer Korrektur macht die Prüfung rot (`--ignore-unfixed`, `--exit-code 1`), für alle Images gleich, ohne Sonderregel für die Datenschleuse. Behoben wird ein Fund durch eine neue Paketfassung oder einen neuen Basis-Digest, zum Beispiel in `apps/web/Dockerfile`. Dort entfernt das Laufzeit-Image auch das mitgelieferte npm, das Web und Worker nicht brauchen.
- **Ausnahmen** gibt es nur für nachgewiesene Fehlalarme oder einzeln begründete, zeitlich befristete Übergänge: `.gitleaks.toml` gilt nur für eine Regel und nur für genannte Pfade; `.trivyignore` enthält eine Kennung pro Eintrag mit Begründung und Prüftermin. Pauschale Ausnahmen (ganze Ordner, alle Regeln oder ein ganzes Image) sind nicht erlaubt.
- **Neue Fassung** der Images: Fassung und Digest in `ci.yml` zusammen ändern und danach beide Prüfungen lokal laufen lassen.

## Prüfung dieser Seiten

`pnpm doku:check` prüft die Entwickler-Doku mit (`scripts/doku-check.mjs`):

- Zu jeder `docs/funktion-<name>.md` gibt es `docs/entwickler/<name>.md` mit den Abschnitten aus `docs/entwickler/VORLAGE.md` in derselben Reihenfolge.
- Jeder Pfad in Backticks, der wie eine Datei im Repo aussieht (etwa `packages/gate/src/gate.ts`, Ordner mit `/` am Ende wie `packages/gate/`), muss existieren. Mit `#name` dahinter (etwa `packages/gate/src/gate.ts#createGate`) muss `name` in der Datei vorkommen.
- In allen Seiten unter `docs/` stehen keine HTML-Kommentare außer dem Urheber-Kopf am Anfang und keine unsichtbaren oder Bidi-Zeichen; jede Seite steht in genau einer der beiden Listen in `scripts/doku-umfang.mjs` (siehe [Doku-Index](doku-index.md)).

Die Tests dazu stehen in `tools/lint-regeln/src/doku-check.test.ts`.

## Besitzer sicherheitsrelevanter Dateien (CODEOWNERS)

`.github/CODEOWNERS` verlangt eine Freigabe von `@oliverhees` für Dateien, bei denen ein Pull Request (auch aus einem Fork) sonst unbemerkt eine eigene Fassung mitbringen könnte: `.github/` (Workflows, Vorlagen), die Ausnahme-Listen der Sicherheits-Scanner (`.gitleaks.toml`, `.trivyignore*`), `deploy/` (Compose-Stack, Geheimnisse) und die Vertragsdateien des Tors (`packages/gate/`, `packages/shared/src/tor-fassung-*.ts`).

`pnpm codeowners:check` (`scripts/codeowners-check.mjs`) prüft, dass jedes Muster in `.github/CODEOWNERS` zu mindestens einem vorhandenen Pfad passt; die Ausführung in der CI ist vorgesehen (Job `check`, nach `pnpm headers:check`). Tests dazu stehen in `tools/lint-regeln/src/codeowners-check.test.ts`.

**Wichtig:** Damit GitHub die Freigabepflicht tatsächlich durchsetzt, muss im Regelsatz von `main` die Einstellung „Require review from Code Owners“ eingeschaltet sein. Das ist eine Einstellung auf GitHub, keine Datei in diesem Repo, und muss vom Besitzer des Repositorys einmal gesetzt werden.

## Neue Entwickler-Seite anlegen

1. `docs/entwickler/VORLAGE.md` nach `docs/entwickler/<name>.md` kopieren; `<name>` wie bei `docs/funktion-<name>.md`.
2. Jeden Abschnitt füllen und jede Aussage mit Pfad (und wo sinnvoll `#name`) belegen. Was sich nicht belegen lässt, weglassen.
3. Die Seite in die Tabelle „Seiten“ oben eintragen.
4. `pnpm doku:check` ausführen.
