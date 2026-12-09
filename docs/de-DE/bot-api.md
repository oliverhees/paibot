<!-- Übersetzt aus docs/bot-api.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# API, MCP und CLI

[English](../bot-api.md)

Gib deinen Bots Arbeit aus Skripten und anderen Agenten. Ein API-Schlüssel handelt als du: Er kann
die Bots nutzen, die du nutzen kannst, in jedem Space, zu dem du gehörst. Sonst kann er nichts in
deinem Konto.

Die Beispiele nutzen `https://paibot.example.com` für die Adresse, unter der du PaiBot öffnest.
Ersetze sie durch deine.

## API-Schlüssel

![Einstellungen, API-Schlüssel, mit dem Dialog zum Erstellen eines Schlüssels](../assets/screenshots/de/bot-api-create-key.webp)

Wähle in den **Einstellungen** unter **API-Schlüssel** den Punkt **Schlüssel erstellen** und gib
dem Schlüssel einen Namen. PaiBot bittet dich zu bestätigen, dass du es bist. Dann zeigt es den
Schlüssel einmal an. Kopiere ihn sofort: PaiBot speichert nur einen Hash.

Sende den Schlüssel als `Authorization: Bearer <key>`. Lösche einen Schlüssel an derselben Stelle,
um alles auf einmal zu stoppen, was ihn nutzt. Jeder Schlüssel darf 60 Anfragen pro Minute stellen.
Darüber hinaus lautet die Antwort `429` mit einem `Retry-After`-Header.

## Wie Unterhaltungen funktionieren

Jeder Bot führt eine Unterhaltung mit dir. Es ist derselbe Chat, den du in der App siehst, mit
seinem eigenen Gedächtnis. Jede Anfrage fügt diesem Chat eine Nachricht hinzu und startet den Zug
des Bots so wie eine Nachricht aus der App. So kannst du von jedem Gerät aus zusehen und eingreifen.
Sende nur, was neu ist: Frühere Nachrichten, die ein Client wiederholt, stehen schon im Chat.

Ein Zug, der dich braucht, etwa eine Freigabe oder eine Frage, wartet mit dem Status
`needs_input`. Beantworte eine Frage mit einer weiteren Nachricht. Eine Aktion genehmigst oder
ablehnst du in der App.

## OpenAI-kompatibler Endpunkt

`https://paibot.example.com/api/v1/openapi.json` beschreibt diese Endpunkte und die Task-API für
Werkzeuge, die OpenAPI lesen.

Richte ein beliebiges OpenAI-SDK mit deinem Schlüssel auf `https://paibot.example.com/api/v1`. Die
Modelle sind deine Bots: `GET /models` listet sie auf, und `model` nimmt die ID eines Bots oder
seinen genauen Namen.

```ts
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://paibot.example.com/api/v1",
  apiKey: process.env.PAIBOT_API_KEY,
});

const stream = await client.chat.completions.create({
  model: "Research", // Name oder ID eines Bots
  messages: [
    { role: "user", content: "Watch r/LocalLLaMA for new model releases and tell me daily." },
  ],
  stream: true,
});
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
```

`POST /chat/completions` liest die letzte `user`-Nachricht und ignoriert Sampling-Einstellungen:
Der Bot nutzt das Modell, auf das er eingestellt ist. Beim Streaming kommt jede Antwort, sobald der
Bot sie postet. Die Antwort trägt einen `x-paibot-task-id`-Header. So lässt sich ein langer Zug mit
der Task-API weiter unten verfolgen. Eine Anfrage ohne Streaming antwortet, sobald der Zug
abgeschlossen ist. Oder sie antwortet nach 15 Minuten mit dem, was der Bot bis dahin gesagt hat,
markiert mit `finish_reason: "length"`. Der Bot arbeitet in beiden Fällen weiter. Ein Zug, der
fehlschlägt oder abgebrochen wird, antwortet mit einem Fehler, beim Streaming als letztes Ereignis.
Token-Zahlen werden als null gemeldet.

## Tasks

Für lange Aufgaben startest du einen Task und holst das Ergebnis später ab.

| Anfrage                                                        | Wirkung                                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `POST /api/v1/tasks` mit `{ "bot", "input", "callback_url"? }` | Startet einen Task                                                          |
| `GET /api/v1/tasks/<id>`                                       | Liest ihn                                                                   |
| `GET /api/v1/tasks/<id>/events`                                | Streamt ihn als Server-Sent-Events vom Typ `task`, bis er abgeschlossen ist |
| `POST /api/v1/tasks/<id>/messages` mit `{ "input" }`           | Sendet eine weitere Nachricht, etwa eine Antwort                            |

Eine weitere Nachricht an einen beendeten Task startet einen neuen Task. Die Antwort ist der Task,
an den die Nachricht ging. Folge also seiner `id`. Ein Callback am ersten Task meldet auch den neuen.

Ein Task sieht so aus:

```json
{
  "id": "…",
  "object": "task",
  "bot_id": "…",
  "status": "working",
  "output": "The bot's replies so far",
  "question": null,
  "error": null,
  "created_at": "…",
  "updated_at": "…"
}
```

`status` ist `working`, `needs_input`, `completed`, `failed` oder `cancelled`. `question` ist das,
was der Bot gefragt hat, solange er eine Eingabe braucht.

### Callbacks

Mit einer HTTPS-`callback_url` sendet PaiBot dorthin `{ "type": "task.settled", "id": "…", "task": { … } }`,
jedes Mal wenn der Task abgeschlossen ist, fehlschlägt, abgebrochen wird oder eine Eingabe braucht.
Die `id` kommt auch als Header `x-paibot-delivery`. Sie benennt diesen Zustand und bleibt gleich,
wenn eine Zustellung wiederholt wird. Verwirf also eine, die du schon verarbeitet hast. Ein
Callback trägt höchstens die neuesten 65.536 Zeichen der Ausgabe, mit `"truncated": true`, wenn sie
gekürzt wurde. Lies den Task, um alles zu bekommen.

Die Antwort beim Erstellen enthält ein `callback_secret`, das nur einmal angezeigt wird. Es ist für
jeden Task gleich, den ein Schlüssel an dieselbe Adresse sendet. Ein neuer Schlüssel bekommt ein
neues Geheimnis. Jeder Callback trägt `x-paibot-signature: t=<unix seconds>,v1=<signature>`. Die
Signatur ist der Hex-HMAC-SHA256 von `<t>.<raw body>` mit diesem Geheimnis. Prüfe sie und lehne ein
altes `t` ab. Eine fehlgeschlagene Zustellung wird mit wachsendem Abstand wiederholt. Die Adresse
muss öffentlich sein: Private und lokale Adressen werden abgelehnt.

## MCP-Server

`https://paibot.example.com/api/mcp` ist ein MCP-Server mit Streamable HTTP. Trage diese URL in
einen MCP-Client ein, der OAuth unterstützt. Melde dich dann bei PaiBot an und erlaube den Zugriff
auf deine Bots. OAuth gibt es über HTTPS und, für die lokale Entwicklung, über HTTP auf
Loopback-Adressen.

Einen angemeldeten Client trennst du unter **Einstellungen → Allgemein → MCP-Clients**.

<!-- nicht geprüft: Bild fehlt (bot-api-mcp-clients), braucht einen angemeldeten MCP-Client -->

Du kannst auch einen API-Schlüssel nutzen. Mit einem Client, der eine JSON-Konfiguration nimmt:

```json
{
  "mcpServers": {
    "paibot": {
      "type": "http",
      "url": "https://paibot.example.com/api/mcp",
      "headers": { "Authorization": "Bearer <your key>" }
    }
  }
}
```

Seine Werkzeuge sind `list_bots`, `create_task`, `get_task` und `send_task_message`. Die
Task-Werkzeuge warten bis zu `wait_seconds` (standardmäßig 60), bis der Task abgeschlossen ist,
bevor sie antworten.

## CLI

Mit der PaiBot-CLI chattest du mit Bots und gibst Aufgaben aus deinem Terminal ab. Sie braucht
Node.js 24 oder neuer. Baue sie aus dem Quellcode, wie unten gezeigt.

<!-- nicht geprüft: ob es auf npm ein Paket namens @paibot/cli gibt -->

```sh
paibot login --url https://paibot.example.com   # fragt nach dem Schlüssel, speichert beides
paibot bots
paibot chat Research "What changed on our pricing page this week?"
paibot task create Research "Watch for new model releases and report daily" --wait
paibot task wait <task id>
paibot task send <task id> "Yes, post it"
```

`PAIBOT_URL` und `PAIBOT_API_KEY` überschreiben die gespeicherte Anmeldung. Hänge `--json` an für
eine maschinenlesbare Ausgabe.

### Aus dem Quellcode bauen

Führe in einem Checkout des Repositorys aus:

```sh
pnpm install
pnpm --filter @paibot/cli build
alias paibot="node $PWD/apps/cli/dist/paibot.js"
```
