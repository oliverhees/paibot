<!-- PaiBot-eigene Seite (keine Übersetzung). -->

# Apps anbinden (PaiBot)

[English](../paibot-apps-anbinden.md)

PaiBot bindet Apps **über MCP** an: PaiBot spricht direkt mit dem Dienst, ohne einen Vermittler
dazwischen. Ein eingebauter Vermittler mit Sitz in den USA bleibt wählbar, ist aber ab Werk aus.

PaiBot bindet Apps auf zwei Wegen an. Hier steht, welcher der Standard ist und wann sich der andere
lohnt.

## Der Standardweg: das MCP-Verzeichnis

In **Integrationen** stehen vordefinierte Dienste bereit, die PaiBot ohne einen Vermittler
dazwischen verbindet (Stand 02.12.2026, im Quelltext gelesen: `MCP_SOURCE_PRESETS` in
`packages/core/src/integrations/integration-catalog.ts`):

| Dienst   | Anmeldung                              | Adresse  | Im Verzeichnis  |
| -------- | -------------------------------------- | -------- | --------------- |
| GitHub   | persönliches Token, bewusst nur lesend | fest     | gleich sichtbar |
| Linear   | Anmeldung im Browser                   | fest     | gleich sichtbar |
| Notion   | Anmeldung im Browser                   | fest     | gleich sichtbar |
| Postiz   | Anmeldung im Browser                   | fest     | nein, siehe (1) |
| Executor | Anmeldung im Browser                   | änderbar | über die Suche  |

1. **Postiz erscheint im Verzeichnis nicht.** Der Eintrag ist im Quelltext an einen einzigen
   Ursprung gebunden (`signInOrigins`), und das ist seit der Umbenennung die Platzhalter-Adresse
   `https://app.paibot.invalid`, die nie auflöst. Das Verzeichnis bietet ihn deshalb nur noch an,
   wenn du die Oberfläche lokal auf diesem Rechner aufrufst. Such also nicht danach, wenn dein
   PaiBot unter deiner eigenen Domäne läuft. Du kannst Postiz stattdessen von Hand als Fern-MCP-Server eintragen
   (`https://api.postiz.com/mcp-oauth-dynamic`); ob die Anmeldung von einer anderen Adresse aus
   durchläuft, ist hier nicht geprüft.
2. **Executor bringt seine Adresse nur als Vorschlag mit** (`https://mcp.executor.sh/mcp`) und lässt
   sie änderbar. Wer Executor selbst hostet, trägt dort seine eigene Adresse ein.
3. Ohne Suchbegriff zeigt das Verzeichnis nur die drei hervorgehobenen Einträge. Postiz und Executor
   findest du, indem du im Verzeichnis nach dem Namen suchst.

![Apps verbinden mit den eingebauten MCP-Einträgen](../assets/screenshots/de/paibot-apps-anbinden-mcp-directory.webp)

Dazu kommen, ohne neuen Dienst:

- **jeder Fern-MCP-Server über HTTPS**, mit Anmeldung nach MCP-Standard,
- **eigene Schnittstellen ohne MCP** als OpenAPI- oder GraphQL-Connector,
- **MCP-Server auf dem eigenen Server** (`MCP_STDIO_ENABLED`, `MCP_STDIO_ALLOWED_COMMANDS`, nur für
  Admins),
- **Adressen im eigenen Netz** mit `MCP_ALLOW_PRIVATE_ENDPOINT=true`,
- **ein eigener Sammel-Katalog** über `INTEGRATIONS_CATALOG_URL`.

Welche dieser Adressen heute antworten, ist nicht geprüft.

## Die freiwillige Wahl: der US-Dienst

Der eingebaute verwaltete App-Katalog läuft über einen Dienst in den Vereinigten Staaten.

> Optional. US-Dienst: Daten gehen über einen Unterauftragsverarbeiter in den USA. Nur einschalten,
> wenn du das willst.

Ab Werk ist er aus, und zwar auf beiden Wegen:

1. **Als verwalteter Katalog:** Ohne `COMPOSIO_API_KEY` wird der Connector nicht gebaut, sein
   Programmpaket nicht geladen, und in der Oberfläche erscheint keine seiner Apps. Über die
   Oberfläche lässt er sich in der selbst gehosteten Fassung nicht einschalten.
2. **Als persönliche MCP-Verbindung:** PaiBot lehnt eine von Hand eingetragene MCP-Adresse des
   Dienstes ab, solange kein Schlüssel gesetzt ist. Die Prüfung sitzt an der Stelle, die jede
   Fern-Verbindung und jede einzelne Anfrage durchläuft (`istComposioHost` in
   `packages/adapters/src/providers/integration/composio/composio-ab-werk-aus.ts`, aufgerufen in
   `inspectSafeRemoteUrl` in `packages/adapters/src/mcp/remote-mcp.ts`). Es geht also keine Anfrage
   an den Dienst hinaus, bevor du ihn einschaltest.

### Einschalten

1. `COMPOSIO_API_KEY` in `.env` setzen. In `.env.example` steht die Zeile auskommentiert: ohne dein
   Zutun ist der Schlüssel nirgends gesetzt.
2. API und Worker neu anlegen.

Die Compose-Dateien führen `COMPOSIO_API_KEY:` ohne Wert. Diese Zeile setzt nichts, sie reicht den
Schlüssel nur durch: Steht er in deiner `.env`, kommt er in die Container; steht er dort nicht,
bleibt er in den Containern ungesetzt. Du musst an den Compose-Dateien also nichts ändern.

Danach steht der verwaltete Katalog unter Integrationen bereit. Jede App daraus trägt in der
Oberfläche den Hinweis oben, damit sichtbar bleibt, wohin die Daten gehen.

### Ausschalten

Schlüssel entfernen und API und Worker neu anlegen. Bestehende Verbindungen bleiben in der
Datenbank, liefern aber keine Werkzeuge mehr. Der Code des Dienstes bleibt im Repo: PaiBot schaltet
ab, statt zu löschen.

### Was ohne ihn fehlt

- Der große Katalog mit vielen Apps auf Knopfdruck.
- Die Kalender-Verbindung über **Integrationen**: Sie ist heute die einzige Umsetzung des
  Kalender-Anbieters (`composio/calendar.ts`). Was genau davon betroffen ist, ist nicht ausgemessen.
- **Plugins**: Die Liste der verbundenen Plugins fragt nur diesen Dienst und bleibt ohne ihn leer.
- Der Komfort bei fertigen Entwürfen für Gmail und Slack.
