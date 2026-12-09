<!-- Übersetzt aus docs/troubleshooting.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Fehlerbehebung

[English](../troubleshooting.md)

Wenn ein Fehler **Fehlerbehebung** anbietet, folge diesem Link für die Ursache und die Schritte zur
Behebung. Wenn du den Server nicht selbst betreibst, gib die Anleitung an die Person weiter, die ihn
betreibt.

![Eine Fehlermeldung im Chat eines Bots mit Details und Erneut versuchen](../assets/screenshots/de/troubleshooting-error-link.webp)

## Hilfe von einem KI-Assistenten holen

Du kannst diese Seite, den Fehlercode und die App-Version einem KI-Assistenten geben, damit er dir
hilft, die Anleitung auf deine Einrichtung anzuwenden. Kopiere diesen Prompt und fülle die
Platzhalter aus:

```text
Help me troubleshoot PaiBot using this guide:
<address or text of this page>

Error code: <code from the relevant section below>
App version: <version>
Installation method: <published Docker images, source, or other>
What I was doing: <action that failed>

Read the relevant section before recommending changes. Ask for any missing details.
Explain what each change does and how to verify it. Do not request passwords, API keys,
access tokens, cookies, or an entire .env file. Ask only for the specific non-secret
settings needed. Do not disable authentication or URL validation to bypass the error.
```

Prüfe vorgeschlagene Befehle, bevor du sie ausführst. Löst die Anleitung den Fehler nicht,
[melde einen Fehler](https://github.com/oliverhees/paibot/issues) mit dem Fehlercode, der Version,
der Installationsart und den Schritten zum Nachstellen. Entferne vorher Geheimnisse und persönliche
Daten.

## MCP-OAuth: Weiterleitungsadresse stimmt nicht überein

**Code:** `MCP_OAUTH_REDIRECT_MISMATCH`

**Meldung:** „The sign-in address does not match this server's configuration.“ (Die Anmeldeadresse
passt nicht zur Konfiguration dieses Servers.) Ältere Versionen zeigen „MCP OAuth redirect URI is not
allowed“.

Die App baut ihren Anmelde-Callback aus der Adresse in deinem Browser. Die API erlaubt nur den
Callback, der über `WEB_ORIGIN` konfiguriert ist. Der Fehler heißt, dass diese Adressen
verschieden sind. Er tritt auf, bevor die Anmeldung beim externen Dienst beginnt.

1. Kopiere den Origin aus der Browser-Adresse: Schema, Hostname und Port, ohne Pfad. Zum Beispiel
   `https://app.example.com` oder `http://127.0.0.1:5173`.
2. Prüfe das tatsächlich wirksame `WEB_ORIGIN` der API. Ist es die beabsichtigte öffentliche
   Adresse, öffne PaiBot stattdessen unter dieser Adresse. `localhost` und `127.0.0.1` sind für diese
   Prüfung verschieden, ebenso HTTP und HTTPS oder verschiedene Ports.
3. Ist die Konfiguration falsch, setze `WEB_ORIGIN` auf die Adresse, die die Leute tatsächlich
   nutzen. Nimm bei einem öffentlichen Betrieb den HTTPS-Origin und gleiche `BETTER_AUTH_URL` und
   `API_URL` an, wie in der [Anleitung zum Selbst-Hosting](./self-host.md) beschrieben.
   Bei lokaler Entwicklung aus dem Quellcode kann `API_URL` weiterhin den getrennten API-Listener
   nennen.
4. Starte die API mit der aktualisierten Umgebung neu. Erstelle bei Docker Compose den API-Dienst
   mit denselben Compose-Dateien und derselben Umgebungsdatei neu wie bei deiner Installation.
   Ein bloßer Neustart eines bestehenden Containers aktualisiert dessen Umgebung nicht.
5. Öffne die gewählte Adresse und verbinde die Integration erneut. Die Anmeldung sollte jetzt an
   diesem Fehler vorbeikommen.

Hast du selbst einen OAuth-Client registriert, muss auch dessen erlaubte Redirect-URI zu
`<WEB_ORIGIN>/mcp/oauth/callback` passen. Das ist eine eigene Prüfung des externen Dienstes. Siehe
[MCP-Server](./self-host-integrations.md).

## Bots laufen nicht mehr oder geplante Routinen starten nicht

**Was du siehst:** Bots antworten nicht mehr oder starten keinen Durchlauf, geplante Routinen
verpassen ihre Zeiten, und Docker meldet weiterhin jeden Container als gesund.

Der Worker führt geplante Routinen aus sowie die Backup-Jobs, die unterbrochene Durchläufe
wiederherstellen. Ältere Versionen konnten den Job-Runner nach einem Zeitüberschreitungsfehler der
Datenbankverbindung stoppen, während der Worker-Prozess weiterlief. Prüfe im Bereitstellungs-Ordner
einer Installation mit veröffentlichten Images das Log des Workers:

```bash
docker compose --env-file .env -f docker-compose.images.yml logs --since 24h worker | grep -i "runner stopping"
```

Eine Zeile wie `Runner stopping (reason: worker pool exited with error ...)` bedeutet, dass der
Worker keine Jobs mehr annimmt. In neueren Versionen zeigt auch der
[Diagnosebericht](./self-host.md#ein-problem-melden) Jobs, die fällig sind, aber nicht
abgeholt werden.

1. Starte den Worker neu, damit die Jobs sofort weiterlaufen:
   `docker compose --env-file .env -f docker-compose.images.yml restart worker`.
2. [Aktualisiere](./self-host-upgrading.md#aktualisieren-1) auf die neueste Version, in der das
   behoben ist.
3. Schalte [geplante stabile Updates](./self-host-upgrading.md#geplante-stabile-updates)
   ein, damit Korrekturen wie diese deinen Server ohne manuelles Aktualisieren erreichen.

## Browser-Sitzungen brechen immer wieder ab

**Was du siehst:** Der Browser eines Bots schließt sich oder wird mitten in einer Aufgabe
zurückgesetzt, oft auf Hosts, auf denen mehrere Bots gleichzeitig laufen.

Jeder Docker-Computer hat eine Speichergrenze, und Chromium ist meist der größte Prozess darin.
Erreicht ein Computer die Grenze, beendet der Kernel Chromium. Prüfe das Kernel-Log des Hosts:

```bash
sudo dmesg -T | grep -i "out of memory"
sudo journalctl -k --since "-24h" | grep -i "out of memory"
```

Zeilen wie `Memory cgroup out of memory: Killed process ... (chromium)` bestätigen es. Der Supervisor
schreibt außerdem `computer.memory_near_limit` ins Log, wenn ein Befehl nahe an der Grenze
fehlschlägt:

```bash
docker compose --env-file .env -f docker-compose.images.yml logs --since 24h supervisor | grep memory_near_limit
```

Erhöhe `PAIBOT_COMPUTER_MEMORY` in `.env` (siehe
[Ressourcengrenzen](./self-host-docker-computers.md)) und erstelle dann
den Supervisor mit `up -d supervisor` neu. Neue Computer bekommen die neue Grenze. Der Host braucht
genug Speicher für alle gleichzeitig laufenden Computer plus API, Worker und Datenbank. Lass auf
einem kleinen Host deshalb weniger Bots gleichzeitig laufen oder wechsle auf einen größeren.

## Durchläufe scheitern mit Rate-Limit-Fehlern

**Was du siehst:** Viele Durchläufe scheitern auf einmal, und der Fehler des Durchlaufs oder das
Log des Workers zeigt ein `429` oder `rate_limit_error` vom Modellanbieter.

Der Anbieter lehnt Anfragen ab, weil der Schlüssel sein Limit für Anfragen oder Token erreicht hat.
Zähle, wie oft das zuletzt passiert ist:

```bash
docker compose --env-file .env -f docker-compose.images.yml logs --since 24h worker | grep -ci "rate_limit"
```

- Erhöhe das Limit des Schlüssels beim Anbieter oder verbinde einen Schlüssel einer höheren Stufe.
- Verteile geplante Routinen auf verschiedene Zeiten, damit sie nicht alle zusammen starten.
- Setze bei einem lokalen oder OpenAI-kompatiblen Server mit festem Token-Kontingent
  `PAIBOT_LOCAL_TOKENS_PER_MINUTE`, damit PaiBot seine Aufrufe darunter hält. Siehe
  [Modelle](./self-host-models.md).

## Was du mitschicken solltest, wenn du um Hilfe bittest

Gib an:

- Den [Diagnosebericht](./self-host.md#ein-problem-melden). Er enthält keine Geheimnisse
  und keine Nachrichteninhalte.
- Die App-Version: `PAIBOT_IMAGE_TAG` aus `.env` oder die Revision im Diagnosebericht.
- Aktuelle Logs von API und Worker, die das Problem abdecken, zum Beispiel
  `docker compose --env-file .env -f docker-compose.images.yml logs --since 2h api worker > paibot-logs.txt`.
- Bei abgebrochenen Browser-Sitzungen die `out of memory`-Zeilen aus `dmesg` oder dem Kernel-Journal.

Schicke nicht deine `.env`-Datei und keine kompletten Log-Dumps. Kürze die Logs auf den Zeitraum des
Problems und entferne E-Mail-Adressen, Hostnamen und andere persönliche Angaben.
