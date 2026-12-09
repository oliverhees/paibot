<!-- Übersetzt aus docs/build-a-plugin.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Ein Plugin bauen

[English](../build-a-plugin.md)

## Die meisten Plugins kapseln einen MCP-Server

Du hostest deine Werkzeuge, beschreibst die Verbindung in zwei JSON-Dateien und veröffentlichst sie
in einem öffentlichen GitHub-Repository. PaiBot liest die Plugin-Dateien. Code aus dem Repository
führt es nie aus. Fang mit dem [MCP-Server-Beispiel](../../examples/plugins/mcp-server/README.md) an.

### 1. Hoste deinen Server

Stelle deinen MCP-Server unter einer öffentlichen HTTPS-Adresse bereit. Lokale `stdio`-Server,
localhost und Endpunkte im privaten Netz werden in Plugins nicht unterstützt. Ein Repository, das
nur Server-Code enthält, ist kein installierbares Plugin.

### 2. Lege die Plugin-Dateien an

Lege diese zwei Dateien in die oberste Ebene des Repositorys oder zusammen in einen Ordner:

```text
mcp-server/
├── plugin.json
└── mcp.json
```

`plugin.json`:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.1.0/plugin.schema.json",
  "name": "mcp-server",
  "version": "1.0.0",
  "description": "Search documentation through a hosted MCP server."
}
```

`mcp.json`:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.1.0/mcp.schema.json",
  "mcpServers": {
    "docs": {
      "type": "streamable-http",
      "url": "https://mcp.example.com/mcp"
    }
  }
}
```

Ersetze die Beispiel-Adresse durch deinen bereitgestellten Endpunkt. Sie ist ein Platzhalter, kein
laufender Server. Jeder benannte Server wird zu einer eigenen Verbindung. `streamable-http` und
`sse` werden unterstützt. Die `$schema`-Version von MCP muss zur `$schema`-Version des Plugins
passen.

Das Manifest braucht `$schema` und `name`. Namen bestehen aus 1 bis 64 Kleinbuchstaben, Ziffern,
Punkten oder Bindestrichen. Sie beginnen und enden mit einem Buchstaben oder einer Ziffer und
dürfen weder `--` noch `..` enthalten. `version` und `description` sind optional, ebenso `author`
(`name`, `email`, `url`), `homepage`, `repository`, `license` und `keywords` (ein Array aus
Zeichenketten).

### Authentifizierung

Einträge für MCP-Server erlauben nur `type`, `url` und optional `headers`. Das ist eine Zuordnung
von HTTP-Header-Namen zu Zeichenketten. Nutze Header nur für Einstellungen, die nicht geheim sind,
zum Beispiel `"headers": { "X-Docs-Collection": "public" }`. Veröffentliche nie Zugangsdaten in
diesen Dateien und schreib sie nie in die Endpunkt-Adresse.

- **OAuth:** Nutzer wählen beim installierten Server **Anmelden** und bestätigen im Browser.
  PaiBot erkennt OAuth am Server. OAuth-Felder gehören nicht in die Plugin-Dateien. Ist keine
  dynamische Client-Registrierung möglich, können Nutzer ihre registrierte Client-ID und optional
  ein Secret eintragen: **MCP-Server verwalten** → Server bearbeiten → **Erweitert**.
- **API-Schlüssel oder Bearer-Token:** Nutzer öffnen **Integrationen** → **+** → **MCP-Server
  verwalten**, bearbeiten den installierten Server und klappen **Erweitert** auf. Für ein
  Bearer-Token gibt es **Zugriffstoken (optional)**, für einen eigenen Header **Header-Name** und
  **Header-Wert**.
- **Öffentliche Werkzeuge:** Server ohne Authentifizierung funktionieren sofort.

Es gibt keine Angabe für Plugin-Secrets und kein Einrichtungsformular. Platzhalter wie `${VAR}`
werden abgelehnt. Sie werden weder ersetzt noch zu Eingabefeldern. Beschreibe in deiner README,
welche Authentifizierung nötig ist.

### 3. Füge optional einen Skill hinzu

Ein Skill kann Bots beibringen, wann und wie sie deine Werkzeuge nutzen. Lege
`skills/search-docs/SKILL.md` an:

```markdown
---
name: search-docs
description: Search the connected documentation server. Use when the user asks how a documented feature works or wants a source for an answer.
---

1. Search the documentation server's tools for the user's topic.
2. Read relevant results before answering and link the sources returned by the server.
3. If the server needs authentication, ask the user to connect it in Integrations.
```

Nutze die echten Werkzeugnamen und Abläufe, die dein Server anbietet. Skills brauchen im YAML ein
nicht leeres `name` (bis 80 Zeichen) und `description` (bis 2000). Gib Skills Namen, die sich
voneinander und von den eingebauten Skills von PaiBot unterscheiden.

### 4. Teste in PaiBot

1. Veröffentliche deine Plugin-Dateien in einem öffentlichen GitHub-Repository. Private
   Repositorys und lokale Ordner sind keine unterstützten Quellen.
2. Öffne **Integrationen**, wähle **+** → **Von GitHub**, füge die Repository-Adresse ein und
   wähle **Vorschau**. Für einen Ordner nimm
   `https://github.com/example/plugins/tree/main/mcp-server`.
3. Prüfe in der Vorschau die Server, Skills und übersprungenen Teile. Wähle **Verbinden**, um den
   Connector zu installieren, und **Skills hinzufügen** im Bereich Skills, wenn du Skills
   mitgeliefert hast.
4. Melde dich an, falls nötig. Wähle bei ausgewähltem Bot **In diesem Bot verwenden** für den
   Server. Bitte den Bot dann, ein echtes Werkzeug aufzurufen. Prüfe, ob ein brauchbares Ergebnis
   kommt und ob ein zugehöriger Skill funktioniert.

Behebe übersprungene Teile, bevor du das Plugin weitergibst.
Eine gültige Konfiguration beweist nicht, dass Werkzeugaufrufe oder die Anmeldung funktionieren.
Installierte Inhalte sind an einen Commit gebunden. Ändern sich Dateien während der Vorschau, rufe
die Vorschau erneut auf.

## Plugins nur mit Skills

Für ein Plugin ohne Werkzeuge kopierst du das
[Hello-World-Beispiel](../../examples/plugins/hello-world/README.md). Behalte `plugin.json` und
mindestens eine `skills/<name>/SKILL.md`. Lass `mcp.json` weg. Veröffentliche das Plugin und rufe
die Vorschau über denselben GitHub-Weg auf, wähle **Hinzufügen** und probiere den Skill dann mit
einem Bot aus.

Optionale Dateien `commands/<name>.md` werden zu Skills, die du mit `/name` aufrufst.
`$ARGUMENTS` ist der Text nach dem Befehl. Optionale Dateien `agents/<name>.md` nutzen
Frontmatter wie bei Skills. Sie werden zu Skills, die den Bot anweisen, `run_subagent` aufzurufen.

## Kompatibilität und Aktualisierungen

PaiBot liest auch Agent Plugins 1.0.0 und ältere Manifeste unter `.cursor-plugin/plugin.json`
oder `.grok-plugin/plugin.json`. Ältere Formate nutzen `mcp.json` oder `.mcp.json` und
akzeptieren `http` auch als anderen Namen für `streamable-http`. Die Orte der Bestandteile sind
fest. Felder im Manifest können sie nicht verlegen.

Editor-Hooks, Regeln, Automationen, lokale Ausführung von MCP sowie Skripte oder Programmdateien
in Skills werden nicht unterstützt. Text-Referenzen neben einer `SKILL.md` können mit ihr
installiert werden, symbolische Links und Submodule nicht. Halte das Plugin klein: höchstens 200
abgerufene Dateien, 100.000 Byte je Datei und 4.000.000 Byte insgesamt. Jeder Skill darf bis zu
40 Referenzdateien mit zusammen 400.000 Byte haben.

Bestehende Installationen bleiben gebunden. Um eine Aktualisierung zu testen, entferne das
installierte Plugin und installiere es neu aus der aktualisierten Quelle. Nur `version` zu ändern
aktualisiert keine Installationen.
