<!--
PaiBot – Entwickler-Seite: Abgleich-Klasse je Tabelle der Datenbank (Vertrag und Test).

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-23
-->

# Datenbank: Abgleich-Klasse je Tabelle – für Entwickler

**Anwender-Doku:** keine eigene Seite. Es gibt heute keinen Abgleich zwischen Orten; die Zuordnung ist ein Vertrag im Code und hat keine Wirkung für Nutzer.

## Zweck und Entscheidung

Jede Tabelle der Datenbank trägt eine Klasse dafür, wie sie zwischen zwei Orten einer Installation abgeglichen würde. Eine Tabelle, die später dazukommt, muss nicht nachträglich eingeordnet werden, weil schon beim Anlegen eine Klasse feststeht (`packages/db/src/schema/abgleich-klassen.ts`). Ein Test sorgt dafür, dass keine Tabelle ohne Klasse bleibt (`packages/db/src/abgleich-klassen.test.ts`).

Die drei Klassen:

- **A, nur anhängen:** Zeilen kommen dazu und ändern sich nicht (oder nur auf festen, einseitigen Wegen).
- **B, letzter Stand:** Zeilen werden geändert; es zählt der neueste Stand je Zeile.
- **C, bleibt am Ort:** Zeilen gelten nur dort, wo sie entstanden sind.

**Verworfene Alternativen:**

- **Alles als Klasse B („letzter Stand gewinnt“):** verworfen. Bei Rechten und Sicherheitsfeldern würde jede neue Zeile gewinnen, auch eine unberechtigte. Deshalb sind `rules` und `bot_app_grants` Klasse A (nur anhängen, `packages/db/src/schema/abgleich-klassen.ts`, Einträge `rules` und `bot_app_grants`); siehe Abschnitt „Für den künftigen Abgleich“.
- **Geheimnisse als Geheimtext zu einem anderen Ort übertragen:** verworfen. Die Kennzeichnungen `nie` und `je-ort-neu-verschluesselt` in `ABGLEICH_GEHEIM_WERTE` (`packages/db/src/schema/abgleich-klassen.ts`, Kommentar an der Konstante) schließen das aus; nur `nur-gekoppelt-verschluesselt` lässt einen Hash über einen gekoppelten Kanal zu.
- **Warteschlange `pgboss` abgleichen:** verworfen. Sie ist Klasse C; der Grund steht im Eintrag `pgboss` in `ABGLEICH_KLASSEN` (`packages/db/src/schema/abgleich-klassen.ts`): laufende Läufe werden beim Wechsel beendet, nicht nachgeholt.

## Aufbau

| Datei                                        | Aufgabe                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/db/src/schema/abgleich-klassen.ts` | die Zuordnung `ABGLEICH_KLASSEN` (Tabelle → Klasse, Grund und Geheimnis-Kennzeichnung), `ABGLEICH_KLASSEN_FREMDE_SCHEMAS`, die Wertelisten `ABGLEICH_KLASSEN_WERTE` (A, B, C) und `ABGLEICH_GEHEIM_WERTE` (vier Kennzeichnungen), das Namensmuster `GEHEIMNIS_SPALTE`, die Prüffunktionen `abgleichKlassenFehler` und `abgleichGeheimFehler`                                                                                                                       |
| `packages/db/src/abgleich-klassen.test.ts`   | jede Tabelle des Schemas hat eine Klasse; keine Klasse ohne Tabelle; Klassen A bis C mit Begründung; Warteschlange und Migrations-Stand sind C; Tabellen aus `APPEND_ONLY_TABLES` sind A (außer `nie`-Geheimnisse: C); jede Spalte, die nach `GEHEIMNIS_SPALTE` aussieht (etwa `…_enc`, `…_hash`, `…token`, `…_key`, `secret`, `password`), ist gekennzeichnet; Klassen und Kennzeichnung der Geheimnis-Tabellen sind festgenagelt; Gegenproben der Prüffunktionen |

## Datenmodell und Migrationen

Keine eigene Tabelle, keine Migration: Die Zuordnung ist reiner Code. Die Klassen im Überblick (die Begründung je Tabelle steht in `packages/db/src/schema/abgleich-klassen.ts`):

| Klasse | Tabellen                                                                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A      | `belege`, `rules`, `app_tools`, `bot_app_grants`, `conversation_events`, `team_anlagen`, `faeden`, `faden_punkte`, `auftraege`, `auftrag_ereignisse`, `auftrag_zuschlaege` |
| B      | `settings`, `providers`, `models`, `bots`, `conversations`, `messages`, `runs`, `tool_calls`, `apps`, `owner`                                                              |
| C      | `installation_keys`, `sessions`, `geraete`, `rate_limits`, `schleuse_zustand`; außerhalb des Schemas `pgboss` (Warteschlange) und `drizzle` (Stand der Migrationen)        |

**Aufträge (Migration 0020):** `auftraege` ist Klasse A wie `faeden`, obwohl sich der Stand ändert: Zettel, Entscheidung und Baum stehen fest, der Stand geht nur feste, einseitige Wege, „belastet“ wird nie zurückgenommen (Trigger in `packages/db/drizzle/0020_auftraege.sql`). `auftrag_ereignisse` und `auftrag_zuschlaege` sind nur anhängen und stehen in `packages/db/src/rollen.ts#APPEND_ONLY_TABLES`. Einzelheiten in [Datenbank für Aufträge](auftraege.md).

**Regel für jede neue Migration:** Legt sie eine Tabelle an, trägt dieselbe Änderung die Tabelle mit Klasse und einem Satz Begründung in `ABGLEICH_KLASSEN` ein. Sonst ist `packages/db/src/abgleich-klassen.test.ts` rot. Wird eine Tabelle entfernt, fällt auch ihr Eintrag weg (der Test meldet eine Klasse ohne Tabelle).

## Rollen: App und Worker

Neben dem Besitzer der Tabellen (Migrations-Rolle) gibt es zwei Arbeits-Rollen. Beide richtet der Migrations-Schritt bei jedem Lauf neu ein (`packages/db/src/rollen.ts#prepareAppRole`, `#prepareWorkerRole`, aufgerufen aus `packages/db/src/migrate.ts#runMigrations`); eine SQL-Migration für Rechte gibt es nicht.

| Rolle  | Variable              | Rechte je Tabelle                               | Prüfung beim Start                               |
| ------ | --------------------- | ----------------------------------------------- | ------------------------------------------------ |
| App    | `DATABASE_URL`        | `packages/db/src/rollen.ts#APP_TABLE_RIGHTS`    | `checkAppRole`                                   |
| Worker | `DATABASE_WORKER_URL` | `packages/db/src/rollen.ts#WORKER_TABLE_RIGHTS` | `checkWorkerRole` (zusätzlich zu `checkAppRole`) |

**Regel für jede neue Tabelle:** Sie bekommt einen Eintrag in **beiden** Listen; in `WORKER_TABLE_RIGHTS` heißt `""` „keine Rechte“. Fehlt ein Eintrag, ist `packages/db/src/rollen.test.ts` rot. Die Worker-Rolle darf nie mehr als die App-Rolle (selber Test).

**Warteschlange:** Das Schema `pgboss` gehört der App-Rolle. Die Worker-Rolle bekommt dort Rechte je Tabelle (`packages/jobs/src/pgboss-queue.ts#workerQueueGrants`, aufgerufen in `prepareQueueWith` über `prepareQueue` aus `apps/web/src/lib/betrieb.ts` im Migrations-Schritt). Die Anweisungen gehen in einer Abfrage ohne Parameter an den Server und laufen damit in einer Transaktion; sie nehmen zuerst alles zurück (Tabellen, Nummern, Funktionen, `create` auf dem Schema, Vorgabe-Rechte) und vergeben dann genau:

| Tabelle in `pgboss`                                      | Worker                           | Beleg in pg-boss 12.38.2 (Worker ohne `migrate`, `supervise`, `schedule`)                                                                     |
| -------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `job` und jede Teil-Tabelle (rekursiv aus `pg_inherits`) | `select, insert, update, delete` | `fetchNextJob`, `completeJobs`, `failJobsById`, `insertRetryJob`, `deleteJobsById` (Datei `plans.js` im Paket `pg-boss`)                      |
| `instance`                                               | `select, insert, update, delete` | `registerInstance`, `heartbeatInstance`, `stopInstance`, `countCrashRestarts`, `pruneInstanceLives` (Datei `registrar.js` im Paket `pg-boss`) |
| alle anderen (`version`, `queue`, `schedule`, …)         | `select`                         | Schreiben dort nur Migration, Wartung, Zeitpläne und `createQueue`/`updateQueue` – alles App-Rolle                                            |
| künftige Tabellen der App-Rolle                          | `select` (Vorgabe-Rechte)        | neue Teil-Tabellen von `job` bekommen ihre Rechte beim nächsten Lauf von `migrate`; Warteschlangen legt nur er an                             |

`queue` braucht kein Schreibrecht: `deleteJob` setzt die Zähler `retained_count`/`total_count` nur für abgeschlossene oder abgebrochene Aufträge herab (`#reduceRetained` in der Datei `manager.js` im Paket `pg-boss`), der Worker löscht nur gescheiterte. Ändert eine neue Fassung von pg-boss das, meldet der Test in `packages/jobs/src/postgres.test.ts` die Ablehnung (42501). Der Worker startet die Warteschlange ohne Migration, Wartung und Zeitpläne (`createQueue(url, { rolle: "worker" })`); die Wartung läuft in der Web-App (`apps/web/src/lib/warteschlange.ts#warteschlangeBeimStart`).

**Verworfen:** Das Schema `pgboss` der Worker-Rolle geben. Wer eine Tabelle besitzt, kann Trigger darauf legen; die Web-App schreibt beim Einreihen in `pgboss.job`, ein Trigger des Workers liefe dann mit den Rechten der App-Rolle. Ebenso verworfen: dem Worker für die Warteschlange zusätzlich die Zugangsdaten der App-Rolle geben – dann wäre die Trennung wertlos.

**Ohne `DATABASE_WORKER_URL`:** In Produktion startet der Worker nicht (`apps/worker/src/umgebung.ts#workerDatabaseSource`), außer mit `PAIBOT_ALLOW_PRIVILEGED_DB=1`; in der Entwicklung nutzt er `DATABASE_URL` mit Warnung.

## Für den künftigen Abgleich

Diese Punkte gelten für das Paket, das später Klassen auswertet. Sie stehen hier, damit sie nicht verloren gehen.

- **Geheimnisse:** Jeder Eintrag in `ABGLEICH_KLASSEN` sagt, ob er Geheimnisse enthält (`geheim`) und in welchen Spalten (`spalten`). `nie` heißt: verlässt den Ort nie, auch nicht verschlüsselt (`installation_keys`, `sessions`, `geraete`, `settings.setup_code_hash`). `nur-gekoppelt-verschluesselt` heißt: geht nur über einen gekoppelten, verschlüsselten Kanal zu einem anderen Ort, nie im Klartext, Änderungen nur als signiertes Ereignis (`owner.password_hash`, ein Hash, kein Geheimtext). `je-ort-neu-verschluesselt` heißt: nie als Geheimtext zu einem anderen Ort, nur auf ausdrückliche Wahl am Zielort, der den Wert mit seinem eigenen Schlüssel neu verschlüsselt (`providers`, `apps`). Der Abgleich überträgt gekennzeichnete Spalten nur so. Spalten, die nach einem Geheimnis heißen und keines sind, stehen unter `oeffentlich` (zum Beispiel `public_key`, `tool_key`, `prev_hash`, `password_changed_at`).
- **Kein reines „letzter Stand gewinnt“ für Rechte:** In Klasse B und bei „die neueste Fassung gilt“ (`rules`, `bot_app_grants`) würde sonst jede Änderung gewinnen, auch an Sicherheitsfeldern (Passwort-Abdruck, Abdruck des Einrichtungs-Codes, Adressen von Apps, `messages.untrusted`). Änderungen an Rechten und Sicherheitsfeldern nimmt ein Ort nur von einem gekoppelten Ort mit gültigem Staffelstab an, signiert und mit Beleg; `messages.untrusted` geht nur in Richtung „wahr“.
- **Geheimnisse je Ort:** Beide Orte hängen heute am selben `PAIBOT_SECRET`. Mit dem Abgleich braucht jeder Ort sein eigenes Geheimnis; das gemeinsame fällt weg.
- **Widerruf:** Sitzungen und Geräte sind Klasse C; ein Widerruf (Passwort ändern, „Alle Sitzungen beenden“, Gerät entfernen) gilt dort nur am eigenen Ort. Der Abgleich muss den Widerruf an alle Orte tragen, sonst bleibt eine Sitzung an einem anderen Ort gültig.
- **Löschen:** `conversation_events` ist Klasse A, wird aber durch Löschen verkürzt (Zwischenstücke der Antwort, `text.delta` und `draft.delta`; alles mit der Unterhaltung). Das Löschen einer Unterhaltung wird als Ereignis übertragen; die `*.delta`-Ereignisse gehen nie über den Abgleich.
- **Fremdschlüssel über Klassengrenzen:** Tabellen verschiedener Klassen verweisen aufeinander (zum Beispiel `sessions` in C auf `owner` in B). Der Abgleich hält eine feste Reihenfolge ein und weist eine Zeile ab, deren Bezug fehlt.

## Schnittstellen

| Art       | Name                                                                                             | Datei                                        |
| --------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Konstante | `ABGLEICH_KLASSEN`                                                                               | `packages/db/src/schema/abgleich-klassen.ts` |
| Konstante | `ABGLEICH_KLASSEN_FREMDE_SCHEMAS`                                                                | `packages/db/src/schema/abgleich-klassen.ts` |
| Konstante | `ABGLEICH_KLASSEN_WERTE` (A, B, C)                                                               | `packages/db/src/schema/abgleich-klassen.ts` |
| Konstante | `ABGLEICH_GEHEIM_WERTE` (vier Kennzeichnungen)                                                   | `packages/db/src/schema/abgleich-klassen.ts` |
| Konstante | `GEHEIMNIS_SPALTE` (Namensmuster für Geheimnisse)                                                | `packages/db/src/schema/abgleich-klassen.ts` |
| Funktion  | `abgleichKlassenFehler(tabellen, zuordnung)`                                                     | `packages/db/src/schema/abgleich-klassen.ts` |
| Funktion  | `abgleichGeheimFehler(spaltenJeTabelle, zuordnung)`                                              | `packages/db/src/schema/abgleich-klassen.ts` |
| Typ       | `AbgleichKlasse`, `AbgleichGeheim`, `AbgleichEintrag`                                            | `packages/db/src/schema/abgleich-klassen.ts` |
| Konstante | `APPEND_ONLY_TABLES` (für den Test)                                                              | `packages/db/src/rollen.ts`                  |
| Konstante | `WORKER_TABLE_RIGHTS`, `WORKER_READ_ONLY_TABLES`, `WORKER_HIDDEN_TABLES`, `WORKER_FADEN_COLUMNS` | `packages/db/src/rollen.ts`                  |
| Funktion  | `prepareWorkerRole(sql, workerUrl, appUser)`, `checkWorkerRole(sql)`                             | `packages/db/src/rollen.ts`                  |
| Funktion  | `prepareQueue(appUrl, { workerRole })`                                                           | `packages/jobs/src/index.ts`                 |

Alles steht auch im Index von `@paibot/db` (`packages/db/src/schema/index.ts`). Es gibt keine Aktion des Tors und keine Route.

## Sicherheit

- Die Klasse ändert nichts an den Rechten: Welche Rolle eine Tabelle ändern darf, steht weiter in `packages/db/src/rollen.ts#APP_TABLE_RIGHTS` und in den Triggern der Migrationen. Der Test verlangt nur, dass jede Tabelle aus `packages/db/src/rollen.ts#APPEND_ONLY_TABLES` (die App-Rolle darf weder ändern noch löschen) Klasse A hat; nur ein Geheimnis, das den Ort nie verlässt (`installation_keys`), macht sie zu C.
- `installation_keys` ist Klasse C: Der private Signaturschlüssel verlässt den Ort nie; der öffentliche Teil wird später über die Tabelle der Orte verteilt. `owner` ist Klasse B und trägt einen Passwort-Abdruck (einen Hash, nicht verschlüsselt), der nur über einen gekoppelten, verschlüsselten Kanal und nie im Klartext zu einem anderen Ort geht. `providers` und `apps` (verschlüsselte Schlüssel und Tokens) gehen nie als Geheimtext, nur auf ausdrückliche Wahl am Zielort neu verschlüsselt. Der Abgleich selbst, der das umsetzt, ist noch nicht gebaut.

## Tests

| Test                                                   | Prüft                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/db/src/abgleich-klassen.test.ts`             | jede Tabelle des Schemas hat eine Klasse und die Klasse jeder Tabelle ist festgenagelt; keine Klasse ohne Tabelle; Klassen A bis C mit Begründung; Warteschlange und Migrations-Stand sind C; Tabellen aus `APPEND_ONLY_TABLES` sind A (außer `nie`-Geheimnisse: C); jede Spalte mit einem Namen nach `GEHEIMNIS_SPALTE` ist gekennzeichnet, keine Spalte steht in `spalten` und `oeffentlich` zugleich; Gegenproben der Prüffunktionen und des Namensmusters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `packages/db/src/worker-rolle-postgres.test.ts`        | mit der Worker-Rolle scheitern Schreiben in `bots`, `teams`, `team_entwuerfe`, `team_anlagen`, `faden_punkte`, Anlegen/Löschen von `faeden` und das Ändern seiner Kopf-Felder mit 42501; `stand`, `stab_bei`, `belastet` und `updated_at` gehen (die Zeit schreibt Drizzle bei jedem Update mit); `owner`, `sessions`, `geraete`, `rate_limits` nicht lesbar; die Arbeit eines Laufs geht samt Anlegen des Folge-Laufs im Faden, an einem bestehenden `runs`-Eintrag aber nur Status, Start, Herzschlag, Ende, Fehlercode und Abschluss-Grund (Umhängen, z. B. `conversation_id`, `bot_id`: 42501); die Rechte in Postgres stimmen genau mit `WORKER_TABLE_RIGHTS`; `checkWorkerRole` bemerkt von außen vergebene Rechte (Trigger, Fremdschlüssel, Löschen über `PUBLIC`, Sichten, `create` im Schema `pgboss`); `migrate` entzieht Rechte auf Sichten und Vorgabe-Rechte; wiederholbar; dieselbe Rolle wie App/Migration und eine Rolle mit Sonderrechten werden abgelehnt, ohne ihr Passwort zu ändern (nur mit `PAIBOT_TEST_DATABASE_URL`) |
| `packages/db/src/rollen.test.ts`                       | jede Tabelle steht in `WORKER_TABLE_RIGHTS`; nie mehr als die App-Rolle; die festen Pflichten                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `packages/jobs/src/postgres.test.ts`                   | die Worker-Rolle startet die Warteschlange erst nach `prepareQueue`, arbeitet dann einen Lauf der App ab, besitzt nichts und legt nichts an; nach `prepareQueue` sind weitere Rechte einer früheren Fassung weg, ein gescheiterter Lauf wird freigegeben ohne Ablehnung, Schreiben in `version`, `queue`, `schedule`, `subscription`, `warning`, `bam` scheitert mit 42501, künftige Tabellen nur lesbar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `apps/web/src/lib/betrieb-postgres.test.ts`            | Update einer Installation ohne Worker-Rolle: `migrate` ohne Variable warnt, mit Variable legt er die Rolle einmal an; danach arbeitet der Worker einen Lauf von vorher ab und scheitert an `bots`. Update von der ersten Fassung mit Worker-Rolle: die weiteren Rechte in `pgboss` (DML auf alle Tabellen, Vorgabe-Rechte) und auf `runs` sind danach weg, der Worker arbeitet weiter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `apps/web/src/verwaltungsschluessel-quelltext.test.ts` | der verschlüsselte Schlüssel der Modell-Verwaltung (`management_key_enc`) steht nur in den genannten Dateien; `packages/db/src/schema/abgleich-klassen.ts` gehört dazu, weil dort seine Kennzeichnung (`je-ort-neu-verschluesselt`) steht                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Ausführen:

```bash
pnpm --filter @paibot/db exec vitest run src/abgleich-klassen.test.ts
```

## Bekannte Schwächen

- **Nur die Zuordnung, kein Abgleich:** Es gibt keinen Dienst, der Klassen auswertet. Die Klasse sagt nichts über Fremdschlüssel zwischen Tabellen verschiedener Klassen (zum Beispiel `messages` in B mit Bezug auf `conversations` in B, aber `sessions` in C mit Bezug auf `owner` in B).
- **Zweifelsfälle:** `owner`, `runs`, `messages`, `tool_calls`, `conversation_events` und die Tabellen mit Geheimnissen sind nach dem heutigen Verhalten eingeordnet (Begründung je Eintrag); ob der Abgleich sie so behandeln soll, entscheidet erst der Abgleich.
- **Tabellen außerhalb des Schemas:** `pgboss` und `drizzle` sind als Schemas eingetragen, nicht als einzelne Tabellen; ein Test gegen eine laufende Datenbank dafür gibt es nicht.
