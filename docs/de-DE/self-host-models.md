<!-- Übersetzt aus docs/self-host-models.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Modelle

[English](../self-host-models.md)

Wähle das Standardmodell der Installation, verbinde lokale oder OpenAI-kompatible Server und stelle
Freigaben, Medienerzeugung und Stimme ein.

## Modell der Installation

Das Modell der Installation nutzt jeder, der kein eigenes Modell verbunden hat.
`PI_DEFAULT_PROVIDER` wählt den Anbieter und `PI_DEFAULT_MODEL` das Modell:

| `PI_DEFAULT_PROVIDER`   | Schlüssel            | Standardmodell               |
| ----------------------- | -------------------- | ---------------------------- |
| `openrouter` (Standard) | `OPENROUTER_API_KEY` | `anthropic/claude-haiku-5.5` |
| `anthropic`             | `ANTHROPIC_API_KEY`  | `claude-sonnet-5`            |
| `deepseek`              | `DEEPSEEK_API_KEY`   | `deepseek-flash`             |

Wähle ein Modell mit Bildverständnis, damit die Computer-Werkzeuge mit Bildschirmfotos verfügbar
bleiben.

Ein Anbieter, der sich über den Host anmeldet, braucht keinen Schlüssel: Für Amazon Bedrock mit einer
ECS-Task, IRSA oder einer EC2-Instanzrolle schaltest du das mit `PI_DEFAULT_CREDENTIALS=host` ein und
setzt `PI_DEFAULT_PROVIDER=amazon-bedrock`, `PI_DEFAULT_MODEL` und `AWS_REGION`. Bei einer
Instanzrolle lass die [eingeschränkte ausgehende Verbindung der Computer](./self-host-docker-computers.md#eingeschränkte-ausgehende-verbindungen-der-computer)
eingeschaltet. So können die Computer der Bots die Zugangsdaten der Rolle nicht am
Metadaten-Endpunkt lesen.

Google Vertex funktioniert genauso mit `PI_DEFAULT_PROVIDER=google-vertex` und nutzt die Standard-
Zugangsdaten des Hosts (`GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_CLOUD_PROJECT`,
`GOOGLE_CLOUD_LOCATION`). Läufe mit Zugangsdaten des Hosts werden über dieses Cloud-Konto abgerechnet.

Auf einem Server, den nur du nutzt, kann das Modell der Installation auch über die
[Claude-Code-CLI](#claude-code-cli) laufen, die auf dem Host angemeldet ist.

Die Compose-Dateien reichen außerdem die üblichen Schlüssel-Variablen der Anbieter, die die
Agent-Laufzeit selbst liest (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `MISTRAL_API_KEY`, `GROQ_API_KEY`,
`XAI_API_KEY` und weitere), an API und Worker weiter, für Modelle ohne gespeicherte Zugangsdaten.

### Standard für alle

Admins (`PAIBOT_ADMIN_EMAILS`) können das Modell der Installation stattdessen unter
**Einstellungen → Modelle → Default for everyone** festlegen: Wähle einen
Anbieter, der sich mit einem API-Schlüssel verbindet, füge den Schlüssel ein und wähle das Modell.
Das ersetzt `PI_DEFAULT_PROVIDER` und `PI_DEFAULT_MODEL` für alle ohne eigenes Modell, ab ihrem
nächsten Lauf und ohne Neustart; mit **Standard** gilt wieder die Einstellung der Umgebung. Der
Schlüssel wird verschlüsselt gespeichert, nie wieder angezeigt und in der Ausgabe von Läufen
geschwärzt, wie der Schlüssel der Umgebung. Jede Änderung steht im Sicherheits-Auditprotokoll.

`PAIBOT_MODEL_PROVIDER_ALLOWLIST` gilt dafür wie für jede Verbindung, die ein Konto herstellt: Ein
Anbieter, den die Liste auslässt, wird nicht angeboten; ein bereits gespeicherter wird nicht mehr
genutzt, und das Modell der Umgebung gilt wieder. Aufrufe, die der Betreiber bezahlt, etwa der Freigabe-Prüfer der Installation,
nutzen weiter die Schlüssel der Umgebung. Messaging-Apps mit offener Anmeldung werden beim Start nur
eingeschaltet, wenn die Umgebung ein Modell festlegt.

`PAIBOT_LIVE_MODEL_CATALOG=off` (oder `false`, `0`, `no`) schaltet das Abfragen der Live-Kataloge von
Anbietern und Codex aus. Standard ist an; ein unbekannter Wert stoppt die API beim Start.

## Freigaben

Freigaben haben drei Modi unter **Einstellungen → Freigaben**: **Nie fragen** überspringt gewöhnliche
Freigabe-Abfragen, **Auto** lässt ein Freigabemodell Aktionen durchwinken, die zur Anfrage passen, und
**Fragen** fragt vor jeder Änderung. Ein Space startet mit **Auto**, das wie **Fragen** nachfragt, solange
kein Freigabemodell verfügbar ist. Jede Person kann in jedem Modus einzelne Werkzeuge und Websites
erlauben oder sperren, und ein Space kann seine Freigaben getrennt vom Konto anpassen.
Alle Modi setzen Sperrregeln und Sicherheitsprüfungen weiter durch. Käufe brauchen immer die Freigabe
einer Person; Läufe ohne Aufsicht, die keine Freigabe anfragen können, lehnen sie ab.

Unter **Einstellungen → Modelle → Freigabemodell** kann jede Person unabhängig vom Hauptmodell ein
Modell aus einer bestehenden Verbindung wählen und geordnete Ersatzmodelle hinzufügen. Persönliche
Verbindungen nutzen ihre eigenen Zugangsdaten. Ersatzmodelle werden nur versucht, wenn ein Prüfer ausfällt. Eine
ausdrückliche Rückfrage, auch bei einer unsicheren Entscheidung, braucht weiterhin eine Person.

Der Prüfer der Installation bleibt der Standard, solange kein Freigabemodell gewählt ist. Für
OpenRouter Jev setze `PAIBOT_AUTO_REVIEW_PROVIDER=openrouter` und
`PAIBOT_AUTO_REVIEW_MODEL=typesafe/jev-1.14`; es nutzt `OPENROUTER_API_KEY` und die Decisions-API.
TypeSafe direkt bleibt mit `PAIBOT_AUTO_REVIEW_PROVIDER=jev` und `TYPESAFE_API_KEY` möglich. Der Kern
läuft ohne einen dieser gehosteten Dienste.

Mit TypeSafe ist `PAIBOT_AUTO_REVIEW_MODEL` standardmäßig `jev-latest`.
`PAIBOT_AUTO_REVIEW_MIN_CONFIDENCE` (0 bis 1) ist die Sicherheit, unter der **Auto** stattdessen die
Person fragt. Ohne Angabe hat jedes Entscheidungsmodell seine eigene kalibrierte Untergrenze (`0.5` für
Jev). `PAIBOT_AUTO_REVIEW_TIMEOUT_MS` (200 bis 30000, Standard `10000`) begrenzt jede Prüfung.

## Lokale Modelle

Um einen OpenAI-kompatiblen Server zu nutzen, den du selbst betreibst, etwa Ollama, LM Studio,
llama.cpp oder MLX, führe seine Modell-IDs auf und gib eine Adresse an, die API und Worker erreichen
können:

```env
PAIBOT_LOCAL_MODELS=qwen3:4b,llama3.1:8b,qwen3-vl
PAIBOT_LOCAL_MODELS_URL=http://127.0.0.1:11434/v1
# Optional: key for a server that requires one, sent as the bearer token.
PAIBOT_LOCAL_MODELS_API_KEY=
PAIBOT_LOCAL_CONTEXT_WINDOW=32768
PAIBOT_LOCAL_MAX_TOKENS=4096
# Optional: model ids on this endpoint that accept images (screenshot computer tools).
PAIBOT_LOCAL_VISION_MODELS=qwen3-vl
# Optional: model ids on this endpoint that accept OpenAI-style reasoning_effort.
PAIBOT_LOCAL_REASONING_MODELS=qwen3:4b
# Optional: prompt tokens per minute the server accepts (a rate-limited key or quota).
PAIBOT_LOCAL_TOKENS_PER_MINUTE=200000
# Optional: off when the server does not cache prompts.
PAIBOT_LOCAL_PROMPT_CACHE=off
```

Setze `PAIBOT_LOCAL_MODELS_API_KEY`, wenn der Server einen Schlüssel verlangt, etwa LiteLLM, vLLM mit
`--api-key` oder ein Gateway deiner Firma. Jede Anfrage an `PAIBOT_LOCAL_MODELS_URL` sendet ihn dann als
`Authorization: Bearer`; ohne Angabe tragen die Anfragen den Platzhalter `local`. Wie die anderen
Schlüssel der Installation bleibt er auf API und Worker und wird in der Ausgabe von Läufen geschwärzt.
Nutze HTTPS, solange du dem Netzwerk nicht vertraust. Um ein lokales Modell zum Modell der Installation
zu machen, setze `PI_DEFAULT_PROVIDER=local`, `PI_DEFAULT_MODEL` auf eines aus `PAIBOT_LOCAL_MODELS`
und `PI_DEFAULT_CREDENTIALS=host`.

Ein Modell in `PAIBOT_LOCAL_REASONING_MODELS` bietet Denkstufen an und sendet die gewählte Stufe als
`reasoning_effort` (standardmäßig `medium`, `none`, wenn Denken aus ist). Andere lokale Modelle
bekommen das Feld nie.

`PAIBOT_LOCAL_MAX_TOKENS` ist das Ausgabelimit, das mit jeder Anfrage an ein lokales Modell gesendet
wird, es sei denn, die Verbindung legt ein eigenes Max-Tokens-Limit fest. Es übersteigt nie ein Viertel
von `PAIBOT_LOCAL_CONTEXT_WINDOW`, damit der Rest für den Prompt bleibt; ein höheres Limit lässt weniger
Platz für den Prompt, deshalb werden lange Chats früher verdichtet.

Ein Server hinter einem Schlüssel mit Ratenbegrenzung (kostenlose Stufe, Token-Kontingent einer
Organisation) antwortet oft mit `429` und einem festen `Retry-After` von einer Minute, sodass jeder
abgelehnte Aufruf eine Minute kostet. Setze `PAIBOT_LOCAL_TOKENS_PER_MINUTE` auf das Prompt-Token-Limit
des Servers, dann taktet PaiBot die Aufrufe an den lokalen Anbieter mit einem gleitenden Ein-Minuten-
Fenster darunter und wartet nur so lange, wie das Fenster es braucht. Die Schätzung wird an den
Prompt-Tokens kalibriert, die der Server meldet. Lass etwas Luft, wenn andere Clients den Schlüssel
mitnutzen; ein `429`, das trotzdem auftritt, wird weiter wie üblich über `Retry-After` behandelt.
Ohne Angabe werden Aufrufe gesendet, sobald sie bereit sind. Wie die anderen Token-Limits wird ein
Wert, der keine positive ganze Zahl ist, beim Einrichten des lokalen Anbieters abgelehnt.

PaiBot lässt die früheren Nachrichten eines Laufs zwischen den Aufrufen unverändert, damit der
Prompt-Cache des Servers weiter trifft, und kürzt alten Seitenzustand nur, wenn das mehr spart, als der
Cache bringt. Eine neue Nachricht im selben Chat beginnt mit dem vorigen Zug genau so, wie er gesendet
wurde, sodass der Cache auch von Zug zu Zug erhalten bleibt. Ein Server ohne Prompt-Cache (mehrere
gehostete Gateways und Endpunkte mit vertraulicher Berechnung melden keine zwischengespeicherten
Tokens) hat davon nichts, und alte Seiten-Schnappschüsse werden nur bei jedem Aufruf erneut gesendet.
Setze `PAIBOT_LOCAL_PROMPT_CACHE=off`, um das anzugeben: Veralteter Seitenzustand wird dann gekürzt,
sobald sich etwa 3.000 Tokens davon angesammelt haben. Ohne Angabe bleibt das Verhalten unverändert.

Die Loopback-Vorgabe passt, wenn du PaiBot aus einem Quellcode-Checkout startest. Aus Containern nimm
lieber eine stabile Adresse im LAN (RFC 1918), nicht nur den DNS-Namen des Compose-Dienstes. Unter
Docker Desktop funktioniert auch `host.docker.internal`.
Unter Docker Desktop erreicht die Shell eines Bot-Computers über denselben Hostnamen oft Dienste, die
an `127.0.0.1` des Hosts gebunden sind. Betreibe keine sensiblen Dienste ohne Anmeldung auf Loopback,
solange Bots laufen, oder sperre diesen Weg per Firewall. Linux bekommt `host.docker.internal`
standardmäßig nicht auf dieselbe Weise.
Richte nur einen Endpunkt ein, den du kontrollierst: Prompts, Anhänge und Werkzeugergebnisse, die an
dieses Modell gehen, verlassen PaiBot über diese URL. Lass `PAIBOT_LOCAL_MODELS` leer, um den Anbieter
auszuschalten.

## Claude-Code-CLI

Claude-Pro- und Max-Tarife funktionieren auf jeder Installation schon über **Sign in with Claude** (mit
Claude anmelden) unter **Einstellungen → Modelle** ([Modell-Abonnements](model-subscriptions.md)). Alternativ kann ein Server, den nur du nutzt, sein Modell der Installation über die
offizielle Claude-Code-CLI laufen lassen, angemeldet mit deinem eigenen Konto. Für jeden Modellzug
startet PaiBot den auf dem Server installierten Befehl `claude` und liest seine Antwort. PaiBot liest,
speichert, leitet oder erneuert deine Claude-Anmeldung nie, und jede Anfrage an Anthropic stammt von
der CLI selbst. PaiBot behält Unterhaltung, Werkzeuge, Gedächtnis und Freigaben: Die CLI antwortet nur
als Modell, ihre eigenen Werkzeuge, Einstellungen und Projektdateien sind ausgeschaltet. Jeder
Modellzug setzt die gespeicherte Sitzung der CLI aus dem Zug davor fort, auch der erste Zug einer
neuen Nachricht im selben Chat, damit ihr Prompt-Cache erhalten bleibt; PaiBot entfernt jede Sitzung,
sobald sie weitergezogen ist.

Das braucht sie:

- API und Worker laufen aus einem Quellcode-Checkout auf demselben Rechner wie die CLI, unter
  demselben Betriebssystem-Nutzer. Die offiziellen Docker-Images und der lokale Stack der Desktop-App
  enthalten Claude Code nicht, und es dort nachzurüsten wird nicht unterstützt.
- Claude Code 2.1.280 oder neuer im `PATH` dieses Nutzers, einmal in einem Terminal als dieser Nutzer
  mit `claude auth login` angemeldet. Auf einem Server ohne Browser kann die CLI stattdessen das Token
  nutzen, das `claude setup-token` erzeugt: Setze es als `CLAUDE_CODE_OAUTH_TOKEN` zusammen mit
  `PAIBOT_CLAUDE_CODE_SETUP_TOKEN=1` in der Umgebung von API und Worker. In beiden Fällen gibt es in
  PaiBot keine Claude-Anmeldung. Nimm lieber das Token: Bei `claude auth login` nennt die CLI dem
  Modell die E-Mail-Adresse des angemeldeten Kontos, und Bots könnten sie wiederholen. Mit dem Token
  läuft die CLI mit einem eigenen, leeren Konfigurationsordner, und die E-Mail-Adresse bleibt draußen.
- Ein Konto auf dem Server. Eine Claude-Anmeldung gehört einer Person, deshalb lehnt PaiBot Läufe über
  Claude Code ab, solange der Server mehr als ein Konto hat (Leute, die Bots nur aus Chat-Apps
  anschreiben, zählen nicht) oder die Modellnutzung abrechnet.

```env
PI_DEFAULT_PROVIDER=claude-code
PI_DEFAULT_CREDENTIALS=host
PI_DEFAULT_MODEL=claude-sonnet-5
```

Nimm eine vollständige Modell-ID, die die CLI bei `claude --model` akzeptiert, damit PaiBot die
Kontext- und Ausgabelimits des Modells kennt. Die Nutzung zählt gegen deinen eigenen Claude-Tarif und
seine Limits, die von gewöhnlicher Nutzung durch Einzelpersonen ausgehen; PaiBot zeigt für diese Läufe
keine Kosten an, und sobald das Limit des Tarifs erreicht ist, schlagen Läufe mit einem Ratenlimit-
Fehler fehl, bis es zurückgesetzt wird. Für deine Nutzung von Claude Code gelten die Bedingungen von
Anthropic; siehe [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
(englisch).

Die CLI läuft in einem leeren, privaten temporären Ordner mit einer Umgebung, die nur freigegebene
Variablen enthält. API-Schlüssel und andere Geheimnisse des Servers, auch `ANTHROPIC_API_KEY`, werden
ihr nie übergeben, sie nutzt also immer ihre eigene Anmeldung. `PAIBOT_CLAUDE_CODE_SETUP_TOKEN=1`
fügt nur `CLAUDE_CODE_OAUTH_TOKEN` hinzu, das die CLI liest und PaiBot nicht. Nur das Modell der
Installation läuft über Claude Code; es wird unter **Einstellungen → Modelle** nicht als Verbindung
angeboten.

## OpenCode-CLI

Ein Server, den nur du nutzt, kann seine Bots über die offizielle OpenCode-CLI laufen lassen. So
funktionieren Modelle und Tarife, die OpenCode nur in seiner eigenen App anbietet, etwa seine
kostenlosen Modelle, auch für deine Bots. Für jeden Zug startet PaiBot `opencode acp` auf dem Server
und spricht mit ihm über das Agent Client Protocol, so wie ein Editor es tut. OpenCode führt den Zug
des Bots selbst aus, und PaiBot behält Chat, Gedächtnis und Freigaben: OpenCode bekommt die
Anweisungen des Bots als System-Prompt und die Werkzeuge von PaiBot über eine private Verbindung auf
diesem Rechner, und jeder Werkzeugaufruf läuft wie sonst über die Freigaben von PaiBot. Die eigenen
Werkzeuge, Plugins, MCP-Server, Skills und Anweisungsdateien von OpenCode sind ausgeschaltet, und ein
Zug, in dem OpenCode eines seiner eigenen Werkzeuge nutzen will, wird gestoppt. PaiBot liest,
speichert oder erneuert deine OpenCode-Anmeldung nie.

Das braucht es:

- API und Worker laufen aus einem Quellcode-Checkout auf deinem eigenen Computer, unter demselben
  Betriebssystem-Nutzer wie die CLI. OpenCode kann die Dateien und das Netzwerk dieses Computers
  erreichen, deshalb ist das nur für deinen eigenen Rechner: Die offiziellen Docker-Images und
  gehostete Server enthalten es nicht.
- OpenCode im `PATH` dieses Nutzers. Seine kostenlosen Modelle brauchen keine Anmeldung; für einen
  Tarif oder Anbieter melde dich einmal in einem Terminal als dieser Nutzer mit `opencode auth login`
  an.
- Ein Konto auf dem Server. Anmeldung und Tarif der CLI gehören einer Person, und die CLI läuft mit
  deren Zugriff auf den Computer. Deshalb lehnt PaiBot OpenCode-Läufe ab, solange der Server mehr als
  ein Konto hat (Leute, die Bots nur aus Chat-Apps anschreiben, zählen nicht) oder die Modellnutzung
  abrechnet.

Der Server **Dieser Computer** der Desktop-App wird noch nicht unterstützt: Er hat keine Einstellung für
ein Modell der Installation und sucht Befehle nur in einigen Standardordnern, zu denen der Ordner
nicht gehört, in den der eigene Installer von OpenCode es legt. Starte stattdessen aus einem
Quellcode-Checkout.

```env
PI_DEFAULT_PROVIDER=opencode-cli
PI_DEFAULT_CREDENTIALS=host
PI_DEFAULT_MODEL=opencode/big-pickle
```

Nimm eine Modell-ID aus `opencode models`. Jeder Chat setzt die Sitzung von OpenCode aus seinem
vorigen Zug fort, sodass OpenCode seinen Kontext und Prompt-Cache behält; nach einem Neustart beginnt
der nächste Zug eine neue Sitzung mit dem jüngsten Chat. Bots auf OpenCode können den Bildschirm ihres
Computers nutzen und die Bilder sehen, die Leute senden, mit denselben Werkzeugen und Freigaben wie
jeder Bot, wenn das Modell, das OpenCode ausführt, Bilder annimmt. PaiBot richtet sich nach seiner
eigenen Modellliste, wo es das Modell kennt, ein reines Textmodell bekommt also beides nicht. Die
Nutzung zählt gegen deinen OpenCode-Tarif oder Anbieter, und PaiBot zeigt für diese Läufe keine Kosten
an. Für deine Nutzung von OpenCode und der Modelle, die es erreicht, gelten deren eigene Bedingungen.

Die CLI läuft in einem privaten Arbeitsordner mit einer Umgebung, die nur freigegebene Variablen
enthält: API-Schlüssel und andere Geheimnisse des Servers werden ihr nie übergeben. Nur das Modell der
Installation läuft über OpenCode; es wird unter **Einstellungen → Modelle** nicht als Verbindung
angeboten.

## Antigravity-CLI

Ein Server, den nur du nutzt, kann seine Bots über die offizielle Antigravity-CLI (`agy`) von Google
laufen lassen, sodass ein Google-Tarif, der Antigravity abdeckt, für deine Bots funktioniert. Für
jeden Zug startet PaiBot `agy acp` auf dem Server und spricht mit ihm über das Agent Client Protocol,
wie bei [OpenCode](#opencode-cli) beschrieben: Die CLI führt den Zug des Bots mit den Werkzeugen und
Freigaben von PaiBot aus, und PaiBot behält Chat und Gedächtnis. Jede Sitzung schaltet alle
eingebauten Werkzeuge der CLI aus, und ein Zug, in dem sie eines nutzen will, wird gestoppt. Die CLI
fügt die Anweisungen des Bots ihrem eigenen System-Prompt hinzu, statt ihn zu ersetzen. PaiBot liest
oder erneuert deine Google-Anmeldung nie.

Das braucht es:

- API und Worker laufen aus einem Quellcode-Checkout auf deinem eigenen Computer, unter demselben
  Betriebssystem-Nutzer wie die CLI. Wie bei OpenCode ist das nur für deinen eigenen Rechner.
- Ein aktuelles `agy` im `PATH` dieses Nutzers. Seine Ausgabe von `agy acp --help` muss
  `--gemini-dir` und `--process-per-session` aufführen.
- Ein Konto auf dem Server, wie bei den anderen CLI-Wegen.

Melde dich als der Nutzer an, der PaiBot ausführt. Wenn du dich zuvor im Standardprofil von
Antigravity für PaiBot angemeldet hast, führe das einmal für das neue Profil aus. Wenn
`.paibot-antigravity` schon existiert, prüfe vor der Anmeldung, dass es ein privates Verzeichnis ist,
das diesem Nutzer gehört. Nimm unter macOS und Linux den Modus `700` und ersetze jeden Symlink durch
ein Verzeichnis. Führe unter macOS oder Linux aus:

```sh
mkdir -p -m 700 "$HOME/.paibot-antigravity"
agy acp --gemini-dir "$HOME/.paibot-antigravity" --login
```

Führe unter Windows denselben `agy`-Befehl in PowerShell aus. PaiBot startet die CLI mit diesem
Profil und lässt die CLI ihre eigene Anmeldung, Einstellungen und Sitzungen verwalten. Das Profil
hält deine alltäglichen Antigravity-Hooks, MCP-Server und Skills von den Bots getrennt.

```env
PI_DEFAULT_PROVIDER=antigravity-cli
PI_DEFAULT_CREDENTIALS=host
PI_DEFAULT_MODEL=<a model the CLI offers>
```

Ist die Modell-ID keine, die die CLI anbietet, listet der Fehler des Laufs die vorhandenen auf. Bots
auf Antigravity können den Bildschirm ihres Computers nutzen und die Bilder sehen, die Leute senden,
wie bei OpenCode. Die Nutzung zählt gegen deinen Google-Tarif, und PaiBot zeigt für diese Läufe keine
Kosten an. Für deine Nutzung gelten die [Antigravity-Bedingungen von Google](https://antigravity.google/terms)
(englisch).

## Ollama Cloud

Wähle unter **Einstellungen → Modelle** **Ollama Cloud**, füge einen API-Schlüssel von ollama.com ein
und wähle ein Modell aus der Liste, die sich lädt. Das nutzt eine OpenAI-kompatible Verbindung ohne
Konfiguration in der Umgebung und bleibt verfügbar, wenn `PAIBOT_OPENAI_COMPAT_ALLOW_PUBLIC=0`
gesetzt ist. Ist `PAIBOT_MODEL_PROVIDER_ALLOWLIST` ohne `ollama-cloud` gesetzt, entfällt die
Voreinstellung, und mit `PAIBOT_OPENAI_COMPAT_ALLOW_PUBLIC=0` auch ihre Ausnahme für den Host; siehe
[Modell-Anbieter einschränken](#modell-anbieter-einschränken).

## OpenAI-kompatible Verbindungen

Jede Person kann auch ihren eigenen OpenAI-kompatiblen Endpunkt verbinden: über **Modell verbinden**
oder **Einstellungen → Modelle** im Web und auf dem Handy. Wähle **OpenAI-compatible**
(OpenAI-kompatibel), gib die Basis-URL des Servers ein (zum Beispiel `http://127.0.0.1:8000/v1`), die
genaue Modell-ID und optional einen API-Schlüssel. Optionale Anfrage-Header fügst du unter
**Erweitert** hinzu; ihre Werte werden verschlüsselt gespeichert, danach werden nur ihre Namen
angezeigt.
Öffentliche Hosts und gewöhnliche Hostnamen brauchen HTTPS, wenn sie einen API-Schlüssel oder eigene
Header erhalten, und müssen sich nur zu öffentlichen Adressen auflösen. Setze
`PAIBOT_OPENAI_COMPAT_ALLOW_PUBLIC=0` auf API und Worker, um sie zu blockieren.
Für wörtliche private IP-Adressen, Loopback, mDNS-Namen auf `.local` und Ziele `host.docker.internal`
gilt das nicht, aber sie werden abgelehnt, solange `MCP_ALLOW_PRIVATE_ENDPOINT=true` nicht auf API und
Worker gesetzt ist; das erlaubt sie für alle Nutzer. Das wird beim Speichern, bei der Modellsuche und
bei jedem Lauf geprüft.
Mit den Docker-Images und der Desktop-App erreicht eine Verbindung auf `localhost` oder `127.0.0.1`
den Computer, auf dem Docker läuft (über `host.docker.internal`). Unter Linux muss der Modellserver
auf einer Adresse lauschen, die die Docker-Bridge erreichen kann, nicht nur auf `127.0.0.1`.
Für einen selbst betriebenen Endpunkt, dessen Hostname sich zu privaten IP-Adressen auflöst, setze
`PAIBOT_OPENAI_COMPAT_PRIVATE_HOSTS=models.example.test,other.example.test` in der Umgebung der
Installation für API und Worker und erstelle diese Container dann neu. Die Einträge sind genaue
Hostnamen (ohne Beachtung der Groß- und Kleinschreibung, mit optionalem Punkt am Ende), keine URLs,
Endungen oder Platzhalter. mDNS-Namen auf `.local` bezeichnen per Konvention einen Host im LAN und
brauchen deshalb keinen Eintrag. mDNS wird dort aufgelöst, wo API und Worker laufen: Es funktioniert
bei nativen Installationen und auf Hosts mit mDNS-Unterstützung, meist aber nicht im DNS der
Container-Bridge. Diese Hosts ignorieren `PAIBOT_OPENAI_COMPAT_ALLOW_PUBLIC`; jede DNS-Antwort muss
privat sein, und Metadaten- und Link-Local-Ziele bleiben blockiert. Das gilt für die Modellsuche und
für Modellanfragen.
HTTPS prüft weiterhin das Zertifikat des Hostnamens. Wie private IP-Endpunkte erlauben auch
vertrauenswürdige Hostnamen HTTP mit API-Schlüsseln; nutze HTTPS, solange du dem Netzwerk nicht
vertraust. Erlaube nur Hosts, die du kontrollierst. Private Endpunkte brauchen
`MCP_ALLOW_PRIVATE_ENDPOINT=true` für die Installation; kein App-Konto umgeht diese Regel.
Wenn das Modell dieses Endpunkts Bilder annimmt, schalte beim Verbinden unter **Erweitert**
**Unterstützt Bilder** ein, damit Anhänge und die Computer-Werkzeuge mit Bildschirmfotos verfügbar
bleiben. Bestehende Verbindungen sind standardmäßig ausgeschaltet. Für zentral verwaltete Endpunkte
bleibt die Rückfalleinstellung für die ganze Installation
`PAIBOT_OPENAI_COMPATIBLE_VISION_MODELS=gpt4o-vision,llava`.

## Modell-Anbieter einschränken

Setze `PAIBOT_MODEL_PROVIDER_ALLOWLIST=provider1,provider2` in der Umgebung der Installation für API
und Worker und erstelle diese Container neu, um zu begrenzen, welche Modell-Anbieter Nutzer verbinden
können. Die Einträge sind die Anbieter-IDs der Modell-Registry (zum Beispiel `openrouter`,
`anthropic` und `openai-compatible` für OpenAI-kompatible Endpunkte). Die Liste gilt für den
Modellkatalog: Ein Anbieter, der nicht darauf steht, wird nicht angeboten, ein Schlüssel dafür wird
beim Speichern und beim Import abgelehnt, ein Bot lässt sich nicht auf ihn umstellen, und seine Läufe
schlagen mit einer klaren Fehlermeldung fehl. Eine nicht gesetzte oder leere Liste heißt: jeder
Anbieter, genau wie ohne sie.

Gehostete OpenAI-kompatible Voreinstellungen sind unter anderem Ollama Cloud (`ollama-cloud`),
Concentrate AI (`concentrate`) und DeepInfra (`deepinfra`). Wähle eine unter
**Einstellungen → Modelle**, gib ihren API-Schlüssel ein und wähle ein Modell. PaiBot lädt die Liste
automatisch. Ihre HTTPS-Hosts bleiben mit `PAIBOT_OPENAI_COMPAT_ALLOW_PUBLIC=0` verfügbar. Wenn du eine
Anbieter-Liste setzt, nimm `openai-compatible` und die IDs der Voreinstellungen auf, die du behalten
willst. Lässt du die ID einer Voreinstellung weg, wird sie ausgeblendet und ihre Ausnahme für den Host
entfällt.

### Anbieter nur für den Betreiber

Eine Installation, die Guthaben verkauft, kann einen Anbieter allein für ihre Guthaben-Angebote
behalten. Setze `PAIBOT_OPERATOR_ONLY_PROVIDERS=provider1,provider2` für API und Worker und erstelle
diese Container neu. Die Einträge sind dieselben Anbieter-IDs wie oben, zum Beispiel `cortecs`. Für
jeden Anbieter auf der Liste gilt:

- Mitglieder können keine eigene Verbindung anlegen, ändern, testen oder abfragen. Der Server lehnt
  mit „This model provider is available on this server only through its credits, not with your own
  key.“ ab. Das gilt auch für Verbindungen einer Organisation und für eine OpenAI-kompatible
  Verbindung, deren Server-Adresse auf den Host des Anbieters oder eine Subdomain davon zeigt (bei
  Cortecs `api.cortecs.ai`); eine früher gespeicherte solche Verbindung läuft ebenfalls nicht.
- Der Anbieter fehlt in der Liste der Anbieter zum Verbinden unter **Einstellungen → Modelle** und
  beim Einrichten. Seine Guthaben-Angebote stehen weiter unter **PaiBot-Guthaben**.
- Eine Verbindung, die ein Mitglied früher gespeichert hat, wird nicht mehr genutzt: Sie hat keinen
  Vorrang vor dem Guthaben, und ihr Schlüssel wird nie gesendet. Sie bleibt in der Liste, damit das
  Mitglied sie entfernen kann.
- Die Guthaben-Angebote aus `MODEL_CREDIT_OFFERINGS` laufen unverändert.

Wer den Anbieter weiter verbinden darf: Server-Admins (`PAIBOT_ADMIN_EMAILS`, bestätigte E-Mail) und
der Eigentümer einer Verbindung, auf die die `connectionId` eines Angebots zeigt. Als Admin meldest
du dich an, legst den Anbieter unter **Einstellungen → Modelle** an, trägst die Kennung der
Verbindung als `connectionId` im Angebot ein und startest API und Worker neu. Danach laufen nur die
Verbindungen, die die Angebote nennen, mit eigenem Schlüssel. Eine nicht gesetzte oder leere Liste
heißt: kein Anbieter ist vorbehalten, genau wie ohne sie. `PAIBOT_MODEL_PROVIDER_ALLOWLIST` gilt
zusätzlich: Ein Anbieter, den sie weglässt, ist für alle gesperrt, auch fürs Guthaben.

Damit Mitglieder für einen solchen Anbieter deinen eigenen Namen sehen, setze
`MODEL_CREDIT_PROVIDER_LABEL` für API und Worker, zum Beispiel
`MODEL_CREDIT_PROVIDER_LABEL="PaiBot Router"`. Mitglieder sehen dann diesen Namen statt des
Anbieternamens in den Modell-Einstellungen, in der Modellauswahl und in der Nutzung; wer den
Anbieter weiter verbinden darf (siehe oben), sieht den echten. Die Einwilligung zur Datenweitergabe
nennt weiter den echten Empfänger. Nicht gesetzt: Anbietername wie bisher.

## Denkmodus

Für Server, die das Standardfeld `reasoning_effort` annehmen, schalte beim Verbinden unter
**Erweitert** **Supports thinking** ein. Die Einstellung wird an der Verbindung
gespeichert (keine Umgebungsvariable, kein Neustart). Bestehende Verbindungen sind standardmäßig
ausgeschaltet. Lokale Modelle der Installation schalten es über `PAIBOT_LOCAL_REASONING_MODELS` ein;
verbinde sie nur dann neu über **Einstellungen → Modelle**, wenn du zu einer persönlichen Verbindung
wechseln willst.

Eingeschaltete Verbindungen nutzen standardmäßig mittleres Denken. Web und Desktop zeigen
**Denkmodus** in den erweiterten Einstellungen eines Bots; das Handy übernimmt dieselbe Regel vom
Backend. PaiBot sendet das Standardfeld `reasoning_effort` (`minimal`, `low`, `medium`, `high` oder
`none`, wenn es aus ist); die modellspezifische Umsetzung liegt beim Server. Lass **Supports thinking**
aus, wenn der Server keine Standardstufe unterstützt. Bestehende Token-Limits gelten weiter; die Stufe
ist kein eigenes Budget für Denk-Tokens.

## Fähigkeiten des Prompt-Caches

Die API für Modellverbindungen nimmt `cacheCapabilities` an, darunter `scope`, `retentionMs`,
`minimumTokens` und `retentionMode`. Gib ein positives `retentionMs` nur an, wenn der Endpunkt die
Wiederverwendung des Präfixes für dieses Zeitfenster unterstützt. Bei solchen Verbindungen mit
brauchbaren Werkzeugen zum Abrufen des Verlaufs nutzt die Laufzeit automatisch einen cachebewussten
Kontext: Der jüngste Verlauf bleibt bei einer kalten Anfrage begrenzt, und folgende Anfragen behalten
dieses gewählte Präfix, solange es wahrscheinlich warm ist und in das Kontextbudget passt.
Verbindungen mit unbekannter Haltedauer oder `retentionMode: "none"` behalten die Standardregel für
den Abruf, bei der der behaltene Verlauf für mehrere Austausche hintereinander an derselben Nachricht
beginnt, statt mit jedem mitzuwandern, damit das gecachte Präfix hält. Eine ausdrückliche
Kontextstrategie des Executors hat weiterhin Vorrang.
Aufrufer ohne brauchbare Werkzeuge zum Abrufen des Verlaufs passen weiter den ursprünglichen Verlauf
in das Kontextbudget des Modells ein, statt ihn durch Schnappschüsse zu ersetzen.

Die Wärme des Caches ist nur ein Hinweis. Geänderte Anweisungen oder Werkzeuge, Kontextdruck, das
Verdrängen eines Workers oder ein Neustart des Prozesses können eine neue Verarbeitung des Prompts
nötig machen. Diese Einstellungen erzeugen keine KV-Schnappschüsse im Backend und halten kein Modell
geladen; für Aufbewahrung und Wechsel zwischen Unterhaltungen ist der Inferenzserver zuständig.

## Kostenpflichtige Datendienste

Bots können kostenpflichtige Daten (Orte auf Karten, Suchergebnisse, geschäftliche E-Mail-Adressen,
Profile von Personen und Firmen, Social-Media-Beiträge, SEO-Daten) über ein Konto der Installation
abfragen. Das ist standardmäßig aus. Richte den Worker ein (und die API für die Ausführung im
selben Prozess):

```dotenv
PAID_SERVICES_PROVIDER=treg
PAID_SERVICES_API_KEY=replace-with-org-scoped-token
```

`PAID_SERVICES_PROVIDER` akzeptiert `disabled` (Standard), `treg` oder `fake` (nur für Offline-Tests).
`PAID_SERVICES_BASE_URL` zeigt auf ein selbst gehostetes Treg statt auf `https://treg.to`. Nimm ein
Token, das auf die Organisation beschränkt ist, und halte das Konto aufgeladen oder auf automatischem
Aufladen: Bei leerem Guthaben schlägt jeder Aufruf fehl.

Bots finden kostenpflichtige Dienste mit `find_tool` und führen sie mit `service_call` aus. Aufrufe
folgen dem Freigabemodus des Bots wie andere Aktionen. Angeboten werden nur lesende Abfragen:
Aktionen auf Konten, Erzeugungsaufgaben und Dienste, die die eigenen Verbindungen des Kontos brauchen,
sind ausgenommen.
Jeder Aufruf hat eine Kostenobergrenze, die der Bot festlegt und die Freigabekarte anzeigt (höchstens
2 $), und die der Anbieter durchsetzt, bevor er abbucht. Jeder Aufruf erscheint unter **Nutzung** beim Anbieter `services`.

## Bild- und Videoerzeugung

Die Medien-Werkzeuge der Bots sind standardmäßig ausgeschaltet. Richte den Worker ein (und die API für
die Ausführung im selben Prozess) mit einem Anbieter und seiner allgemeinen HTTP-Verbindung:

```dotenv
MEDIA_GENERATION_PROVIDER=fal
MEDIA_GENERATION_BASE_URL=https://queue.fal.run
MEDIA_GENERATION_API_KEY=replace-with-media-api-key
MEDIA_GENERATION_IMAGE_MODEL=fal-ai/flux/schnell
MEDIA_GENERATION_VIDEO_MODEL=fal-ai/wan/v2.2-a14b/text-to-video
```

Nur für Bilder nutzt `openai` stattdessen die Images-API (`POST /images/generations`):

```dotenv
MEDIA_GENERATION_PROVIDER=openai
MEDIA_GENERATION_BASE_URL=https://api.openai.com/v1
MEDIA_GENERATION_API_KEY=replace-with-media-api-key
MEDIA_GENERATION_IMAGE_MODEL=gpt-image-1
```

`openrouter` erzeugt Bilder über die Images-API von OpenRouter (`POST /images`) und vier Sekunden lange
Videos über deren Video-Jobs-API (`POST /videos`); setze eines der Modelle oder beide:

```dotenv
MEDIA_GENERATION_PROVIDER=openrouter
MEDIA_GENERATION_BASE_URL=https://openrouter.ai/api/v1
MEDIA_GENERATION_API_KEY=replace-with-media-api-key
MEDIA_GENERATION_IMAGE_MODEL=openai/gpt-image-1-mini
MEDIA_GENERATION_VIDEO_MODEL=google/veo-3.1-fast
```

Das Videomodell muss eine Dauer von vier Sekunden akzeptieren.

`MEDIA_GENERATION_PROVIDER` akzeptiert `disabled` (Standard), `fal`, `openai`, `openrouter` oder
`fake` (nur für Offline-Tests). Die Basis-URL ist optional und hat die oben genannte URL des Anbieters
als Standard. Setze die Felder für Bild- und Videomodell nur für Fähigkeiten, die du einschalten
willst; `openai` nimmt nur ein Bildmodell. Kompatible Server können dieselben Verbindungsfelder
nutzen; die Modelle müssen die passende Warteschlangen-API von fal und die Ein- und Ausgabeformen von
Flux/Wan unterstützen, oder die Images-API mit Base64-Bilddaten (`b64_json`) in der Antwort. Die
Zugangsdaten bleiben auf dem Server. Setze sie in der geheimen Konfiguration deiner Installation;
committe nie echte Zugangsdaten.

Bots nutzen `generate_image`, um ein Bild (PNG, JPEG oder WebP) anzuhängen, oder `generate_video`, um
ein vier Sekunden langes MP4 einzureichen. Das Video-Werkzeug gibt eine Job-ID und den Status
„queued/running“ (wartet/läuft) zurück. Der Worker prüft den Job im Hintergrund weiter, auch nach einem
Neustart, und postet das fertige Video einmal in den Chat, der es angefragt hat; danach kommt der Bot
zum Zug und kann nachfassen. Ein Video, das fehlschlägt oder nach einer Stunde noch nicht fertig ist,
wird als fehlgeschlagen markiert, und der Bot kommt zum Zug, um das zu sagen. Der Bot kann das
Werkzeug auch mit `jobId` erneut aufrufen, um den Fortschritt zu prüfen. Nutze die bestehenden
Werkzeug-Schalter je Bot und die Freigaberegeln für Aktionen, um den Zugriff zu steuern. Beide
Werkzeuge brauchen standardmäßig eine Freigabe. Läufe des Ticket-Boards lassen diese reinen
Chat-Medienwerkzeuge unverfügbar, damit die Ticket-Arbeit auf dem Board bleibt.

Jeder Lauf erlaubt höchstens zwei Einreichungen (Fehlschläge eingeschlossen). Einreichungen werden nie
automatisch wiederholt: Eine verlorene Antwort kann heißen, dass der Anbieter die Anfrage angenommen
und berechnet hat. Fehler des Anbieters lassen die Antworttexte der Gegenseite weg. Richte Budgets
und Ratenbegrenzungen für das Konto bei deinem Anbieter ein; die Obergrenze je Lauf ist kein
Währungsbudget. Antworten des Anbieters mit 429 werden ohne automatische Wiederholung zurückgegeben.
Ausgaben müssen sowohl in die Grenze von 10 MiB für Medien als auch in das eingestellte Limit für
Anhänge passen; größere werden abgelehnt.

Bilder nutzen die vorhandene Darstellung im Chat. MP4-Dateien lassen sich im Web und in Electron mit
den eingebauten Video-Bedienelementen ansehen und werden auf dem Handy über den vorhandenen nativen
Dateiablauf geöffnet oder heruntergeladen. Ein neuer Player fürs Handy oder ein neuer
Einstellungsbildschirm ist nicht nötig.

## Stimme

### macOS-Stimmen

Läuft die API unter macOS, bietet die Stimme-Einstellung auch **macOS** an, das keinen Schlüssel
braucht. Die API macht aus jeder Antwort mit dem eingebauten `/usr/bin/say` einen Audioclip, der auf
dem Gerät der zuhörenden Person abgespielt wird und sich wie jede andere Stimme stoppen lässt. Docker-
und Linux-Hosts führen es nicht auf.

### Gesprochene Zusammenfassungen

Standardmäßig aus. Setze `VOICE_SUMMARY_MIN_CHARS` (zum Beispiel `600`), damit eine Stimme eine
Bot-Antwort, die länger als so viele Zeichen ist, als kurze Zusammenfassung vorliest, die das eigene
Modell des Bots schreibt. Jede Zusammenfassung ist ein zusätzlicher Modellaufruf, der dem Bot
berechnet wird. Der Chat behält die ganze Antwort, und schlägt der Aufruf der Zusammenfassung fehl,
wird die ganze Antwort vorgelesen.

### Fish Audio

`FISH_TTS_MODEL` legt das Sprachmodell von Fish Audio für Verbindungen fest, die keines wählen
(Standard `s2.1-pro`), und `FISH_ASR_MODEL` das Transkriptionsmodell (Standard `transcribe-1-pro`).
Setze sie auf API und Worker.

### Anrufe

Bots können eine Person in der App anrufen, und Nutzer können zum Sprechen halten, wenn
`PHONE_CALLS_ENABLED=true` auf API und Worker gesetzt ist. `PHONE_CALL_COOLDOWN_MINUTES` (Standard
`2`) ist die Mindestzeit zwischen den Anrufen eines Bots an dieselbe Person, und
`PHONE_CALL_RING_SECONDS` (Standard `45`), wie lange ein unbeantworteter Anruf klingelt.

Zum nativen Klingeln auf dem Handy und zur optionalen APNs-VoIP-Konfiguration siehe
[Eingehende Anrufe auf dem Handy](./self-host-clients.md#eingehende-anrufe-auf-dem-handy).
