<!-- Übersetzt aus docs/self-host-integrations.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Tools und Integrationen

[English](../self-host-integrations.md)

Richte die Dienste ein, die Bots über das Modell hinaus erreichen: Websuche, Erinnerungen, MCP-Server, Apps, Messaging, Cloud-Coding-Agenten und Zahlungen.

## Websuche und Seiten lesen

Die eingebauten Tools `web_search` und `web_fetch` nutzen standardmäßig die HTML-Suche von DuckDuckGo und lokale Extraktion mit Readability. Willst du einen anderen Anbieter nutzen, richte API und Worker ein und starte beide neu.

| `WEB_PROVIDER` | Einrichtung der Suche                                                                                                                                                                                    | Seiten lesen        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `keyless-http` | Standard. Kein Schlüssel nötig.                                                                                                                                                                          | Lokales Readability |
| `parallel`     | [Parallel MCP](https://docs.parallel.ai/integrations/mcp/quickstart) im Fast-Modus. Setze `PARALLEL_API_KEY` für die Ratenlimits und Abrechnung deines Kontos. Anonyme Anfragen haben niedrigere Limits. | Parallel            |
| `keenable`     | [Keenable MCP](https://docs.keenable.ai). Setze `KEENABLE_API_KEY` für höhere Limits.                                                                                                                    | Keenable            |
| `brave`        | [Brave LLM Context](https://api-dashboard.search.brave.com/documentation/services/llm-context). Setze `WEB_SEARCH_API_KEY` auf einen Brave-Schlüssel.                                                    | Lokales Readability |
| `exa`          | [Exa Search](https://exa.ai/docs/reference/search). Setze `WEB_SEARCH_API_KEY` auf einen Exa-Schlüssel.                                                                                                  | Lokales Readability |
| `octen`        | [Octen Search](https://docs.octen.ai/introduction/getting-started/quickstart). Setze `WEB_SEARCH_API_KEY` auf einen Octen-Schlüssel.                                                                     | Lokales Readability |
| `searxng`      | [SearXNG](https://docs.searxng.org/dev/search_api.html). Setze `WEB_SEARCH_URL` auf die genaue `/search`-Adresse der Instanz und schalte in SearXNG das JSON-Antwortformat ein.                          | Lokales Readability |

Mit einer kommagetrennten Liste werden Ausweichanbieter der Reihe nach versucht. Setze zum Beispiel `WEB_PROVIDER=parallel,brave,keyless-http` und trage einen Brave-Schlüssel in `WEB_SEARCH_API_KEY` ein. Die Suche geht nach Ratenlimits, vorübergehenden HTTP-Fehlern oder Zeitüberschreitungen des Anbieters zum nächsten Anbieter weiter. Das Lesen von Seiten folgt den eingerichteten Lesern in derselben Reihenfolge, mit lokalem Readability als letztem Rückfall. Brave nutzt lokales Readability zum Lesen von Seiten. Jede Liste darf nur einen von Brave, Exa oder Octen enthalten, weil diese Anbieter dieselbe Schlüssel-Einstellung nutzen.

Jeder versuchte Suchdienst bekommt die Suchanfrage. Jeder versuchte entfernte Seitenleser bekommt die URL. Ein erfolgreiches leeres Ergebnis beendet die Suche, ebenso ein Abbruch und dauerhafte Fehler. Bots behalten ihre Einstellungen für ausgeschaltete Tools. Entferne `WEB_PROVIDER`, um den Standard wiederherzustellen.

Um Recherche mit Quellenangaben und andere Tools von [Parallel MCP](https://docs.parallel.ai/integrations/mcp/quickstart) auszuprobieren, füge es unter [Integrationen](./integrations.md#eigene-tools-hinzufügen) hinzu und wähle, welche Bots es nutzen dürfen. Parallel bietet getrennte, angemeldete APIs für [Shopping](https://docs.parallel.ai/shopping-search/shopping-search-quickstart) und [Flüge](https://docs.parallel.ai/flight-search/flight-search-quickstart).

## Selbst gehostete Erinnerungen

Supermemory, Honcho und Hindsight können in deinem eigenen Netzwerk laufen. Öffne unter **Einstellungen → Erinnerungen** den Bereich **Erweitert**, wähle **Selbst gehostet** und gib die Basis-URL der Instanz ein. Der Betreiber muss `MCP_ALLOW_PRIVATE_ENDPOINT=true` setzen. Danach können Workspace-Eigentümer einen lokalen Endpunkt speichern. Er muss Loopback sein oder auf private Adressen auflösen (ein Compose-Dienstname, eine RFC1918- oder Unique-Local-Adresse oder ein `.internal`-Name wie im privaten Netzwerk von Railway). PaiBot heftet die aufgelöste Adresse für jede Anfrage fest. Mitglieder des Space nutzen die gespeicherte Verbindung, ohne ihren Schlüssel zu sehen.

Ein selbst gehosteter Supermemory-Server muss v0.0.9 oder neuer sein. Führe auf älteren Servern `supermemory-server upgrade` aus.

Für [Honcho](https://github.com/plastic-labs/honcho) schalte auf dem Honcho-Server `AUTH_USE_AUTH` ein und nutze als Schlüssel ein Admin-JWT aus seinem `scripts/generate_jwt.py --admin`, damit jeder Space seinen eigenen Workspace bekommt. Ein JWT, das auf einen Workspace beschränkt ist, funktioniert, wenn du diesen Workspace angibst. Honcho braucht ein eigenes PostgreSQL mit pgvector, einen LLM-Anbieter und einen Embedding-Anbieter. Setze `EMBEDDING_VECTOR_DIMENSIONS` vor dem ersten Start. PaiBot speichert in Honcho nur ausdrücklich gespeicherte Fakten. Zusammenfassungen von Unterhaltungen bleiben in PaiBot. Ab Honcho v3.2 können Bots einen gespeicherten Fakt vergessen.

Für [Hindsight](https://github.com/vectorize-io/hindsight) 1.0 oder neuer ist der Schlüssel optional, wenn der Server keine Anmeldung hat. Hindsight braucht einen eigenen LLM-Anbieter, um Fakten herauszuziehen. PaiBot legt einen Speicher (Bank) pro Bot an und für den Bereich **Geteilt** einen pro Space. Die Namen der Speicher nutzen das reservierte Präfix `paibot-` und Hashes fester Länge der Kennungen, damit alte Kennungen nicht kollidieren können. PaiBot richtet die Speicher nicht ein. Setze Extraktionsaufträge (Missions) also in Hindsight, wenn du welche willst. PaiBot sendet jeden abgeschlossenen Zug (außer wenn **Aus Unterhaltungen lernen** aus ist) und die Fakten, die Bots speichern. Speicher unter **Aus Speichern abrufen** werden nur gelesen. Ein Speicher unter **Aus Speichern abrufen** muss auf demselben Hindsight-Server oder im selben Cloud-Konto liegen. Eine App, die Hindsight eingebettet auf ihrem eigenen Rechner betreibt, behält ihre Speicher dort. Alle Namen, die mit `paibot-` beginnen, sind reserviert und können dort nicht eingetragen werden, auch nicht Speicher, die eine andere App mit diesem Präfix angelegt hat.

## MCP-Server

Entfernte MCP-Server und installierte API- und GraphQL-Konnektoren sind standardmäßig auf öffentliches HTTPS beschränkt. Der Eigentümer des Deployments kann einen auf localhost, im selben LAN oder in einem Docker-Netzwerk anbinden. Setze `MCP_ALLOW_PRIVATE_ENDPOINT=true` auf API und Worker, um das für alle Nutzer zu erlauben. Damit dürfen Bots auch [gespeicherte Zugangsdaten](./bot-secrets.md) an HTTPS-Origins auf privaten Adressen senden. Metadaten-Adressen von Clouds bleiben gesperrt. Lass die Einstellung auf öffentlichen Installationen leer.

Entfernte MCP-Server mit OAuth registrieren PaiBot normalerweise beim ersten **OAuth verbinden** bei ihrem Anbieter. Manche Anbieter akzeptieren nur einen Client, den du in ihrer Konsole anlegst. Gib für diese beim Hinzufügen des Servers unter **Erweitert** die Client-ID (und bei einem vertraulichen Client das Secret) ein und trage die dort angezeigte **Weiterleitungs-URI** (`<your web origin>/mcp/oauth/callback`) bei den erlaubten Weiterleitungs-URIs des Clients ein. Der Client wird zusammen mit den anderen Zugangsdaten des Servers verschlüsselt gespeichert und übersteht **Trennen**. Wechselst du zu einem anderen Client, verfällt die aktuelle Freigabe. Bei der ersten Nutzung wird der Client an den Autorisierungsserver gebunden, auf den der MCP-Server verwiesen hat. Danach weigert sich PaiBot, ihn anderswohin zu senden. Ersetzt du den Client, wird die Bindung gelöscht.

Damit nicht jeder Nutzer denselben Client eingeben muss, fügt ein Admin ihn einmal unter **Admin → Server-Standards → MCP-OAuth-Clients** hinzu: die HTTPS-Issuer-URL des Autorisierungsservers, die MCP-Server, die den Client nutzen dürfen, seine Client-ID und optional sein Secret, seine Bereiche (Scopes) und zusätzliche Autorisierungsparameter. Das Secret wird wie die anderen Zugangsdaten des Deployments verschlüsselt gespeichert und nie wieder angezeigt. Registriere `<your web origin>/mcp/oauth/callback` als Weiterleitungs-URI beim Client.

Nur die eingetragenen MCP-Server (nach Origin abgeglichen, ohne Platzhalter) nutzen den Client, und nur, wenn der Autorisierungsserver, auf den sie verweisen, genau der ist, für den er gespeichert ist. Jeder kann einen MCP-Server hinzufügen. Ohne diese Liste könnte sich also ein Server, der auf denselben Autorisierungsserver verweist, mit dem Client des Betreibers anmelden. Ein Client, der am Server eingegeben wurde, hat Vorrang, ebenso ein Client, den der Autorisierungsserver schon registriert hat. Alle im Deployment können sich darüber anmelden. Lege ihn also nur mit den Rechten an, die du für alle akzeptierst. Der Client wird bei jeder Anmeldung und Erneuerung gelesen, eine Änderung gilt also ohne Neustart für alle. Stdio-Server brauchen weiterhin ihren eigenen Client.

Bevor ein Admin einen speichert, können API und Worker dieselben Clients aus `MCP_OAUTH_DEFAULT_CLIENTS` lesen, einem JSON-Objekt mit der Issuer-URL als Schlüssel. Sobald ein Client in den Einstellungen gespeichert ist, gelten die Clients aus der Umgebung nicht mehr. Entfernst du den letzten, gelten sie wieder. Ein fehlerhafter Wert verhindert den Start von API und Worker.

```bash
MCP_OAUTH_DEFAULT_CLIENTS='{"https://issuer.example.com":{"client_id":"your-client-id","client_secret":"your-client-secret","servers":["https://mcp.example.com"],"scope":"read write","authorization_params":"access_type=offline"}}'
```

Ein Server, der einen Standard-Client nutzen darf, findet seinen Autorisierungsserver direkt: PaiBot greift nicht auf Metadaten zurück, die der MCP-Server selbst ausliefert. Die Metadaten des Issuers müssen also von API und Worker aus erreichbar sein. So bleibt das Client-Secret bei dem Issuer, unter dem der Eintrag gespeichert ist.

Andere Anbieter registrieren Clients selbst, aber nur für Weiterleitungsadressen, die sie kennen, dazu die Loopback-Adressen, die Desktop-Apps nutzen. `<your web origin>/mcp/oauth/callback` lehnen sie mit `invalid_redirect_uri` ab. Verbinde diese über die Desktop-App: Sie meldet sich stattdessen über eine Loopback-Adresse an und liest das Ergebnis aus ihrem eigenen Anmeldefenster. Ein Browser und die Mobile-App können das nicht und zeigen die Ablehnung des Anbieters.

Auch Stdio-MCP-Server können OAuth nutzen. Sie autorisieren sich nicht selbst (laut MCP-Spezifikation lesen sie Zugangsdaten aus der Umgebung), also führt PaiBot den Ablauf für sie aus. Sie sind aus, außer API und Worker haben `MCP_STDIO_ENABLED=true` und der Befehl steht in `MCP_STDIO_ALLOWED_COMMANDS`. Ein Stdio-Server läuft innerhalb von API und Worker mit deren Rechten. Nur Admins (verifizierte Konten aus `PAIBOT_ADMIN_EMAILS`) können ihn deshalb hinzufügen oder bearbeiten, in den **Einstellungen** oder über einen Agenten-Import. Sind keine Admins eingetragen, kann es niemand. Bots fügen nie Stdio-Server hinzu. Entfernte Server kann weiterhin jeder hinzufügen, und ein Stdio-Server, den ein Admin hinzugefügt hat, funktioniert weiter für alle, für die er verfügbar ist. Gib beim Hinzufügen des Servers den OAuth-Client, seinen **Autorisierungsserver** (den Issuer, zum Beispiel `https://accounts.google.com`) und die **Bereiche** ein und klicke dann wie bei einem entfernten Server auf **OAuth verbinden**. Manche Anbieter geben ein Refresh-Token nur aus, wenn man über zusätzliche Parameter danach fragt: Setze für Google die **Autorisierungsparameter** auf `access_type=offline&prompt=consent`. Gib die Freigabe über die Umgebungsvariablen an den Prozess weiter:

- Ein Wert kann `{{oauth.access_token}}`, `{{oauth.refresh_token}}`, `{{oauth.client_id}}`, `{{oauth.client_secret}}`, `{{oauth.expires_at}}` (Millisekunden seit Epoch), `{{oauth.scope}}` oder `{{oauth.token_type}}` enthalten, allein oder in anderem Text.
- Eine Variable kann stattdessen eine **Datei** sein: Ihre Vorlage (oft JSON, mit denselben Verweisen) wird beim Start des Prozesses in ein privates temporäres Verzeichnis geschrieben, und die Variable bekommt den Pfad der Datei. Nutze das für Pakete, die den Pfad einer Zugangsdaten- oder Token-Datei lesen.

PaiBot erneuert die Freigabe und startet den Prozess neu, kurz bevor ein übergebenes Access-Token abläuft. Ein lange laufender Prozess behält also nie ein abgelaufenes Token. Ein Prozess, der nur das Refresh-Token bekommt, erneuert selbst. Temporäre Dateien werden entfernt, wenn der Prozess endet.

Ein Server, der als `npx [-y] <package>[@version]` (oder `npx -p <package> <bin>`) gestartet wird, wird nicht bei jedem Start heruntergeladen. PaiBot installiert das Paket einmal, ohne seine Install-Skripte auszuführen, mit `npm install` nach `MCP_PACKAGES_DIR` (Standard `DATA_DIR/mcp-packages`, von API und Worker geteilt) und führt dann sein Bin direkt aus. `npx` muss trotzdem in `MCP_STDIO_ALLOWED_COMMANDS` stehen. Die Installation hat ihr eigenes Zeitlimit, `MCP_STDIO_INSTALL_TIMEOUT_MS` (Standard 180000), getrennt vom Zeitlimit für den Handshake `MCP_STDIO_STARTUP_TIMEOUT_MS` (Standard 30000). Lege eine Version fest, damit jeder Start denselben Code ausführt. npm-Einstellungen wie `NPM_CONFIG_REGISTRY` kannst du in den Umgebungsvariablen des Servers setzen. Jede andere `npx`-Form (lokale Pfade, Git- und Tarball-URLs, unbekannte `npx`-Flags) wird abgelehnt. `npx` ist der einzige unterstützte Paket-Starter: Andere Paketmanager und Runner (`npm`, `pnpm`, `yarn`, `bun`, `bunx`, `deno`, `uv`, `uvx`, `pipx` und ähnliche) werden abgelehnt, auch wenn sie erlaubt sind. Um einen Server aus einem anderen Ökosystem zu betreiben, installiere ihn auf dem Host und erlaube sein Binary. Um einen Server auf einem anderen Rechner zu betreiben, erlaube `ssh`, das im App-Image enthalten ist, und starte den Server darüber. Ein erlaubter Interpreter oder eine erlaubte Shell (`node`, `python`, `sh`) führt jeden Code aus, der in den Argumenten übergeben wird, und `ssh` führt über Optionen wie `ProxyCommand` lokale Befehle aus. Erlaube diese also nur, wo das vertretbar ist. Jeder Server läuft in API und Worker jeweils als ein Prozess pro Nutzer, den die Bots dieses Nutzers teilen, und stoppt nach `MCP_STDIO_IDLE_MS` (Standard 900000, 15 Minuten) ohne Nutzung. Startet ein Server nicht, erscheint der Grund (einschließlich des Endes seiner stderr-Ausgabe, mit unkenntlich gemachten Zugangsdaten) am Server in den **Einstellungen**. Seinen Bots wird gesagt, dass er nicht verfügbar ist, statt dass seine Tools stillschweigend fehlen.

Die Tool-Erkennung behält höchstens `MCP_MAX_TOOLS` Tools (Standard 250) und liest höchstens `MCP_MAX_PAGES` Seiten (Standard 20) pro Server, für entfernte und für Stdio-MCP-Server. Setze in der `.env` positive sichere Ganzzahlen, zum Beispiel `MCP_MAX_TOOLS=1000` und `MCP_MAX_PAGES=100`, um sie zu ändern. Leere, fehlende oder ungültige Werte fallen auf den jeweiligen Standard zurück. Die Erkennung endet, wenn eine der Grenzen erreicht ist oder der Server keine nächste Seite hat, und unterliegt weiterhin den vorhandenen Grenzen für Antwortgröße und Zeitlimit. Docker-Deployments brauchen beide Einstellungen auf API und Worker. Erstelle diese Container nach einer Änderung neu.

Ein Lauf wartet nie lange auf einen Server. Er gibt jedem Server `MCP_DISCOVERY_TIMEOUT_MS` (Standard 20000), um seine Tools aufzulisten, und macht dann ohne ihn weiter. Ein Paket, das noch installiert wird, wird im Hintergrund fertig, und seine Tools erscheinen in einem späteren Zug. Nach einem Fehler überspringen Läufe diesen Server 30 Sekunden lang, verdoppelt bis zu 5 Minuten, solange er weiter scheitert. Ein erfolgreiches **Verbindung testen** oder eine erfolgreiche Erkennung, oder eine Änderung der Server-Einstellungen, beendet die Wartezeit sofort.

Zeigt ein Server seine Tools in den **Einstellungen**, aber ein Bot nutzt sie nie, erstelle den [Diagnosebericht](./self-host.md#ein-problem-melden). Seine Spalte **Assignment** nennt jede Abweichung bei Space oder Eigentümer, die die Tools des Servers von diesem Bot fernhält.

## Apps und Konnektoren

> **Hinweis:** PaiBot bindet Apps über MCP an. Der verwaltete Katalog von Composio ist ab Werk aus, auch als persönliche MCP-Verbindung: Ohne `COMPOSIO_API_KEY` lehnt PaiBot `connect.composio.dev` und die anderen Adressen des Dienstes ab, bevor eine Anfrage den Rechner verlässt. Das Einschalten ist optional, und es ist ein US-Dienst: Daten laufen über einen Unterauftragsverarbeiter in den USA. Schalte es also nur ein, wenn du das willst. Die Seite [Apps anbinden (PaiBot)](./paibot-apps-anbinden.md) sagt, wie, und enthält den Hinweis im Wortlaut der Oberfläche und der mitgelieferten `.env.example`.

Um in den Integrationen einen größeren verwalteten App-Katalog anzubieten, setze einen Platform-Projektschlüssel von [Composio](https://composio.dev) als `COMPOSIO_API_KEY` auf API und Worker. Pipedream ist ein weiterer Anbieter verwalteter Konnektoren. Setze `PIPEDREAM_CLIENT_ID`, `PIPEDREAM_CLIENT_SECRET`, `PIPEDREAM_PROJECT_ID` und `PIPEDREAM_ENVIRONMENT` (`development` oder `production`) auf beiden Diensten. DigitalOcean Action Gateway ist ein dritter: Setze `DIGITALOCEAN_ACTION_GATEWAY_TOKEN` auf beiden Diensten auf ein DigitalOcean-API-Token mit den Action-Gateway-Berechtigungen. Apps, die deine eigene OAuth-App brauchen, erscheinen, sobald du eine für sie im Action Gateway registrierst. Erstelle die Dienste mit der geänderten Umgebung neu. Die einzelnen Apps autorisiert jede Person selbst in den Integrationen.

Personen können auch ein persönliches Tool-Gateway als MCP-Verbindung mitbringen. Die eingebaute Option **Executor** nutzt die Anmeldung im Browser und stellt die Apps bereit, die die Person in ihrer Executor-Organisation eingerichtet hat. [Composio Connect](https://docs.composio.dev/docs/composio-connect) bietet eine eigene persönliche MCP-Verbindung unter `https://connect.composio.dev/mcp`. Sie unterstützt die Anmeldung im Browser für passende MCP-Clients und einen Verbraucher-Schlüssel für Clients, die mit Headern arbeiten.

Das Durchsuchen und Importieren von Plugins liest öffentliche Repositorys über die GitHub-API. Diese gibt anonymen Aufrufern nur ein kleines stündliches Kontingent pro Adresse. Scheitern Plugin-Vorschauen, setze `PLUGIN_GITHUB_TOKEN` auf der API. Das Token wird nur an `api.github.com` gesendet. Jeder, der Plugins durchsuchen oder importieren kann, löst Anfragen mit diesem Token aus. Nutze also nur ein klassisches Token ohne Berechtigungen (Scopes), damit es keinen Zugriff auf private Repositorys oder anderes gewährt.

Ein Aufruf auf ein geteiltes Postfach wird abgelehnt, wenn die Outlook-Anmeldung die passende `.Shared`-Berechtigung nicht anfordert. Bei Verbindungen über die Standard-Outlook-Einrichtung von Composio fehlte sie schon. Damit ein Bot aus einem geteilten Postfach lesen oder senden kann, lege im Composio-Dashboard eine Outlook-Auth-Konfiguration an, die die Standardberechtigungen plus die nötigen `.Shared`-Varianten enthält (`Mail.Read.Shared`, `Mail.ReadWrite.Shared`, `Mail.Send.Shared`), und mache sie zur Konfiguration für neue Outlook-Verbindungen. Das Konto der Person braucht außerdem Vollzugriff auf das Postfach in Exchange, und ein Tenant-Admin muss den `.Shared`-Berechtigungen eventuell zustimmen. Eine neue Konfiguration gilt nur für neue Verbindungen. Wer vor der Änderung verbunden war, muss Outlook trennen und neu verbinden.

`INTEGRATIONS_CATALOG_URL` richtet die Konnektor-Suche der API auf einen Katalog, der mit [integrations.sh](https://integrations.sh/) kompatibel ist, etwa einen Spiegel, den du selbst betreibst. Gib die Basis-URL an. PaiBot hängt `api/search` an. Ist die Einstellung leer, kann **Öffentliches MCP-Verzeichnis durchsuchen** trotzdem bei Bedarf das öffentliche Verzeichnis durchsuchen. Jeder Dienst kümmert sich selbst um seine Autorisierung.

## Messaging-Apps

Messaging-Adapter sind optional. Richte Zugangsdaten für die Plattformen ein, die du brauchst. Nutzer verknüpfen ihre eigenen Bots unter **Einstellungen → Messaging**. Die unterstützten Abläufe für Direktnachrichten und Gruppen stehen unter [Chat-Apps](./messaging-apps.md). Teams, WhatsApp, Feishu/Lark und Photon können nur Direktnachrichten. Slack-Kanäle nutzen Workspace-Installationen. Telegram und iMessage über Sendblue nutzen persönliche Gruppenverknüpfung.

Jede Plattform schaltet sich ein, sobald ihr vollständiger Satz Zugangsdaten auf API und Worker vorhanden ist. Webhooks kommen unter `/api/v1/messaging/webhook/<provider>` an.

| Plattform                   | Einstellungen                                                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iMessage und SMS (Sendblue) | `SENDBLUE_API_KEY_ID`, `SENDBLUE_API_SECRET`, `SENDBLUE_SIGNING_SECRET`, `SENDBLUE_PHONE_NUMBER`                                                                                                              |
| WhatsApp Business Cloud     | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`; optional `WHATSAPP_API_URL`, `WHATSAPP_BOT_USERNAME`                                                     |
| Telegram                    | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET_TOKEN`; `TELEGRAM_GROUPS=off` nur für Direktchats                                                                                                              |
| iMessage (Photon)           | `PHOTON_PROJECT_ID`, `PHOTON_PROJECT_SECRET`; `PHOTON_WEBHOOK_SECRET`, um per Webhook statt über den Stream zu empfangen; weitere Projekte als `PHOTON_PROJECT_ID_<NAME>` plus `PHOTON_PROJECT_SECRET_<NAME>` |
| Feishu/Lark                 | `LARK_APP_ID`, `LARK_APP_SECRET`, `LARK_VERIFICATION_TOKEN`; `LARK_ENCRYPT_KEY`, wenn die Verschlüsselung der Ereignisse an ist; `LARK_DOMAIN` (`feishu`, der Standard, oder `lark`)                          |
| Microsoft Teams             | `TEAMS_APP_ID`, `TEAMS_APP_PASSWORD`, `TEAMS_APP_TENANT_ID` (Single-Tenant, nur Direktnachrichten)                                                                                                            |
| Slack                       | Siehe unten                                                                                                                                                                                                   |

### WhatsApp Business Cloud

Nutze eine Geschäftsnummer, die dir gehört, und den direkten Adapter. Zugangsdaten allein begründen noch keine Berechtigung. Proaktive Erinnerungen über Vorlagen sind nicht umgesetzt.

### Telegram

Telegram sendet sein Webhook-Secret in `X-Telegram-Bot-Api-Secret-Token`. Die empfangende API wählt den Transport automatisch und kann abfragen (pollen), wenn kein Webhook registriert ist. Worker fragen nie ab. Registriere den Webhook, bevor du mehrere API-Instanzen startest. Ziele für die Verknüpfung kommen aus der angemeldeten Bot-Identität, nie aus einem eingestellten Benutzernamen. Ein zusätzlicher Bot mit dem Namen `<NAME>` (Buchstaben und Ziffern) nutzt den Anbieter `telegram-<name>` und den Webhook `/api/v1/messaging/webhook/telegram-<name>`. Siehe [Einstellungen mit frei gewählten Namen](./self-host-configuration.md#einstellungen-mit-frei-gewählten-namen). Telegram-Gruppen nutzen persönliche Gruppenverknüpfung, wie iMessage: Jedes verknüpfte Mitglied genehmigt seinen eigenen Bot, und die Mithör-Einstellungen pro Raum gehören nur zu Slack-Team-Unterhaltungen. Führe in BotFather `/setprivacy` für den Bot aus und wähle **Disable** (oder mache ihn zum Gruppen-Admin). Sonst bekommt der Bot nur Gruppennachrichten, die ihn erwähnen. Beiträge in Broadcast-Kanälen starten nie Läufe. Mehrere Bots können nebeneinander laufen, sodass eine Person über jeden einen anderen PaiBot-Bot verknüpfen kann.

### iMessage über Photon

Diese Verbindung nutzt die stabile Spectrum-API, keine Zugangsdaten für Photon 2.0 Beta.

Photon empfängt Nachrichten über einen ausgehenden Stream von der API und funktioniert deshalb ohne öffentliche URL. Willst du stattdessen Webhooks nutzen, setze `PHOTON_WEBHOOK_SECRET`. Jedes weitere Projekt nutzt `PHOTON_PROJECT_ID_<NAME>` und `PHOTON_PROJECT_SECRET_<NAME>` (plus `PHOTON_WEBHOOK_SECRET_<NAME>` für Webhooks) und erscheint als `photon-<name>`. Auf geteilten Leitungen muss die Person zuerst schreiben. Gruppenchats werden nicht unterstützt.

### Feishu/Lark

Erstelle eine eigene App mit der Bot-Fähigkeit und abonniere `im.message.receive_v1`. Richte das Ereignis-Abo auf `/api/v1/messaging/webhook/lark`. Nutze Zustellung per Webhook/HTTP, keine dauerhafte Verbindung. Setze `LARK_DOMAIN=lark` für Lark oder lass den Standard `feishu` für Feishu. Setze `LARK_ENCRYPT_KEY`, wenn die Verschlüsselung der Ereignisse eingeschaltet ist. Adapter und SDK werden nur geladen, wenn sie eingerichtet sind.

### Verknüpfen und Registrierung

Personen verknüpfen eine Chat-App in den **Messaging**-Einstellungen mit ihrem Konto. `MESSAGING_OPEN_SIGNUP=true` gibt unbekannten Absendern stattdessen eigene Konten nur für den Chat, deren Läufe das Modell des Deployments nutzen.

In Räumen entscheidet ein Bot mit seinem eigenen Modell, ob er auf Nachrichten antwortet, die ihn nicht direkt ansprechen. Willst du für diese Entscheidung ein eigenes Modell nutzen, setze `TEAM_CHAT_JUDGE_PROVIDER` und `TEAM_CHAT_JUDGE_MODEL`.

### Microsoft Teams

Diese Anleitung beschreibt die Installation in dem Microsoft-Tenant, dem die Bot-Registrierung gehört. Die Verteilung an andere Firmen wurde für diese Einrichtung nicht geprüft.

1. Registriere eine App in Microsoft Entra ID und erstelle ein Client-Secret. Erstelle einen Azure Bot mit der **Single Tenant**-Identität dieser App und schalte seinen Microsoft-Teams-Kanal ein.
2. Setze `TEAMS_APP_ID`, `TEAMS_APP_PASSWORD` (den **Wert** des Client-Secrets) und `TEAMS_APP_TENANT_ID` auf API und Worker. Die Tenant-ID ist der Tenant, dem die Bot-Registrierung gehört.
3. Setze den Messaging-Endpunkt des Bots auf `https://your-domain.example/api/v1/messaging/webhook/teams`. Er muss öffentlich über HTTPS erreichbar sein. Die JWT-Prüfung von Microsoft bleibt eingeschaltet.
4. Erstelle im Developer Portal für Teams eine Teams-App mit der App-ID des vorhandenen Bots und dem Bereich `personal`. Füge die Icons, die Website, die Datenschutzerklärung und die Nutzungsbedingungen der App hinzu, prüfe das App-Paket und lade es herunter.
5. Lass einen Microsoft-365-Administrator das Paket in den Teams-App-Katalog der Organisation hochladen und die App für die vorgesehenen Nutzer freigeben. Installiere diese Katalog-App in Teams und öffne ihren persönlichen Chat.
6. Wähle in PaiBot unter **Einstellungen → Messaging** einen Bot, wähle `teams` und sende den Code innerhalb von 10 Minuten als Direktnachricht an die Teams-App.

Eine Server-Registrierung bedient einzeln verknüpfte Nutzer. Sie bindet das Deployment nicht an ein PaiBot-Konto, einen Space oder einen Bot. Antworten nutzen die verknüpfte Unterhaltung jedes Nutzers, auch nach einem Neustart des Servers. Teams-Kanäle, Gruppenchats und das Starten einer neuen DM über die Adresse eines Nutzers werden nicht unterstützt. Berechtigungen für den Verlauf in Microsoft Graph sind nicht nötig.

Erscheint bei der Installation **Permissions needed** (Berechtigungen nötig), prüfe im Teams Admin Center die Verfügbarkeit der App für den betroffenen Nutzer. Für eine Vorschau aus dem Developer Portal oder das Hochladen eines persönlichen Pakets prüfe außerdem **Teams apps → Setup policies → Upload custom apps** in der Richtlinie, die diesem Nutzer tatsächlich zugewiesen ist. Eine eigene Richtlinie für Testnutzer kann Vorschauen erlauben, ohne den Standard der ganzen Organisation zu ändern. Änderungen können ein paar Stunden dauern. Installiere die Version aus dem Katalog der Organisation, wenn der Administrator sie dort schon veröffentlicht hat. Eine Vorschau aus dem Developer Portal ist ein eigener Upload-Weg.

Siehe Microsofts [Anleitung zur Installation eigener Apps](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/deploy-and-publish/apps-upload) und die [Richtlinien für die App-Einrichtung](https://learn.microsoft.com/en-us/microsoftteams/teams-app-setup-policies). Bevor du die Einrichtung als fertig betrachtest, verknüpfe einen Nutzer im Tenant der Registrierung und prüfe einen Durchlauf aus Nachricht und Antwort. Wiederhole das mit einem zweiten Nutzer, der mit einem anderen PaiBot-Bot verknüpft ist, um das Routing pro Person zu prüfen. Ein geprüftes Paket oder eine erfolgreiche Installation allein belegen nicht, dass Nachrichten zugestellt werden.

### Slack

Für Slack-Workspace-Installationen setze `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` und `SLACK_SIGNING_SECRET` auf API und Worker. Registriere die OAuth-Weiterleitungsadresse `https://app.example.com/api/v1/messaging/install/slack/callback` mit deinem öffentlichen API-Origin (`API_URL`). Schalte in den Manage-Distribution-Einstellungen der Slack-App die Verteilung ein, damit andere Workspaces sie installieren können. Schalte die Zustellung über die Slack Events API an `https://app.example.com/api/v1/messaging/webhook/slack` ein, mit `app_mention`, `message.im`, `message.channels`, `message.groups`, `message.mpim` und `app_uninstalled`. Schalte den Messages-Tab der App ein. Der Installationsablauf fordert die Berechtigungen an, die er nutzt: Nachrichten und Verlauf, Kanal- und Nutzersuche, Dateien lesen und schreiben und Reaktionen schreiben. Installiere die Slack-App neu, nachdem du Berechtigungen geändert hast. Socket Mode wird nicht genutzt.

Wähle in den Messaging-Einstellungen in der Zeile von Slack **Verbinden**. Der Workspace antwortet als erster Bot in deinem Standard-Space, egal welcher Space offen ist. Jeder Slack-Workspace gehört zu einem PaiBot-Space und einem Eigentümer der Installation. Eine Installation aus einem anderen Space wird abgelehnt. Um diesem Bot eine DM zu schreiben, nutze **DMs verknüpfen** und sende den Code in einer DM an die Slack-App. Teamkollegen im selben Space können ihre eigenen Bots genauso verknüpfen. Lade die Slack-App in Kanäle ein und erwähne sie, um dort Antworten zu bekommen. Die externen Unterhaltungen des Bots bieten **Nur Erwähnungen**, **Listen** (Mithören) und Hinweise für den Raum. Einrichtung des Workspace und persönliche Verknüpfung gibt es im Web, auf dem Desktop und auf dem Handy. Die Mobile-App öffnet die Slack-Autorisierung im Systembrowser. Kehre zur App zurück, wenn sie fertig ist. Die Mithör-Einstellungen für Kanäle gibt es derzeit nur in der Web- und Desktop-Oberfläche.

Tokens werden mit dem eingerichteten Geheimnis-Speicher verschlüsselt. Worker lösen die Installation bei jedem ausgehenden Vorgang auf, auch bei Antworten aus der Warteschlange. Trennst du eine Installation, endet die weitere Zustellung, und ihre persönlichen DMs werden entknüpft. Auch das signierte Ereignis `app_uninstalled` von Slack entfernt die Installation. Trennen entfernt PaiBots lokale Zugangsdaten. Entferne die App in Slack, um Slacks Installation selbst zu widerrufen. Der Eigentümer der Installation muss Mitglied des Space bleiben und einen aktiven Bot behalten. Workspace-Installationen brauchen ein Bot-Token auf Workspace-Ebene ohne Token-Rotation von Slack. Organisationsweite Installationen in Enterprise Grid und rotierende Tokens werden ausdrücklich abgelehnt.

Die ältere Einrichtung mit `SLACK_BOT_TOKEN` plus `SLACK_SIGNING_SECRET` unterstützt weiterhin einen einzelnen Workspace. Ist OAuth eingerichtet, hat es Vorrang. Vorhandene statische Slack-Identitäten und -Unterhaltungen müssen neu verknüpft werden, bevor du Workspace-Installationen nutzt. `TEAM_CHAT_BOT_ID` wählt nur einen Kanal-Bot für die statische Einrichtung. Es überschreibt weder Workspace-Installationen noch persönliche DMs. Slack-Tools, die in den Integrationen autorisiert werden, sind eine eigene Verbindung, getrennt von diesem Messaging-Weg.

## Cloud-Coding-Agenten

Cloud-Agenten geben eine Aufgabe in einem Repository an einen gehosteten Coding-Agenten ab und verfolgen das Ergebnis im Chat des Bots. Sie sind vom Computer des Bots und seinen Subagenten im Zug getrennt. Web, Electron und Mobile zeigen denselben Status und denselben Link zum Pull-Request.

Der Standard ist `CLOUD_AGENT_PROVIDER=none`. Die Kernabläufe brauchen weder Cursor noch einen anderen gehosteten Coding-Anbieter.

### Cursor einschalten

Richte API und Worker mit denselben Werten ein:

```dotenv
CLOUD_AGENT_PROVIDER=cursor
CLOUD_AGENT_SPACE_ID=example-space-id
CURSOR_API_KEY=replace-with-your-key
```

Schlüssel und ausdrückliche Space-ID sind beide Pflicht. Nutze Zugangsdaten, deren verbundene Repositorys die Mitglieder dieses Space nutzen dürfen. Jeder erstellte Agent ist zusätzlich an den Nutzer gebunden, der ihn gestartet hat. Ein anderer Nutzer kann ihn nicht ansehen, ihm antworten oder ihn abbrechen, indem er eine Agenten-ID angibt. Der Schlüssel des Deployments ist nie ein Argument eines Modell-Tools.

### T3 Code verbinden

T3 Code führt Agenten auf einem Rechner aus, den du kontrollierst. Jeder Nutzer verbindet seine eigene T3-Code-Umgebung. Sie braucht keine Einstellung im Deployment, egal was `CLOUD_AGENT_PROVIDER` sagt, und folgt dem üblichen Zugriff des MCP-Servers: den PaiBot-Agenten, denen sie zugeordnet ist, in den Spaces, in denen sie verfügbar ist. Cloud-Agenten, die diese PaiBot-Agenten starten, laufen dann auf T3 Code statt beim Anbieter des Deployments. Agenten, die schon beim Anbieter des Deployments laufen, bleiben erreichbar.

1. Kopiere in T3 Code die Adresse aus **Use T3 Code in another app (MCP)**. Sie endet auf `/mcp`.
2. Füge sie in PaiBot unter **MCP-Server** als entfernten Server hinzu und klicke auf **OAuth verbinden**.
3. Setze auf der T3-Code-Seite, die sich öffnet, die Zugriffsstufe auf **Auto** (ohne Anmeldecode beginnt sie bei **Read only**) und bestätige.

PaiBot erkennt eine passende Verbindung an ihren Orchestrator-Tools und Eingabeschemas, einer ausdrücklichen Freigabe zum Bedienen und passenden Origins für OAuth-Ressource und Autorisierung, nicht an einem Anzeigenamen.

Mit **Read only** (nur lesen) wird der Server nicht für neue Agenten genutzt. Mit **Supervised** (beaufsichtigt) wartet jeder Lauf, der Dateien bearbeitet, auf eine Freigabe in T3 Code, und seine Karte zeigt ihn bis dahin als laufend. Um die Stufe zu ändern, trenne den Server und verbinde ihn neu. Das Trennen beendet seine laufenden Agenten als abgelaufen. T3 Code lehnt außerdem Folgeaufträge und Abbrüche bei Threads ab, die über der gewählten Stufe laufen, etwa Threads mit vollem Zugriff, die in seiner eigenen Oberfläche gestartet wurden.

Die Freigabe von T3 Code gilt 30 Tage und lässt sich nicht verlängern. Läuft sie ab oder wird sie widerrufen, nutzen neue Agenten den Server nicht mehr, die Karten seiner laufenden Agenten enden als abgelaufen, und der Server zeigt **OAuth erneut verbinden**. Entfernst, deaktivierst oder trennst du den Server oder machst ihn im Space nicht verfügbar, enden seine Agenten genauso. Neue Cloud-Agenten laufen in der Zwischenzeit beim Anbieter des Deployments, wenn es einen gibt.

Die Adresse aus Schritt 1 läuft über T3 Connect und ist öffentliches HTTPS. Eine direkte private Adresse, etwa eine von Tailscale, braucht `MCP_ALLOW_PRIVATE_ENDPOINT=true` auf API und Worker. Diese Einstellung gilt für das ganze Deployment: Sie erlaubt den MCP-Servern aller Nutzer, private Adressen zu erreichen.

Ein Start mit Repository läuft in einem neuen Worktree des nicht archivierten T3-Code-Projekts, dessen Git-Remote dazu passt, abgezweigt vom aktuellen Checkout dieses Projekts. Ein Repository ohne passendes Projekt wird abgelehnt. Ein Start ohne Repository nutzt einen Arbeitsordner zum Wegwerfen. Agenten nutzen das Standardmodell von T3 Code oder, wenn keines gesetzt ist, das erste Modell eines Anbieters, der laufen kann. Bilder werden nicht unterstützt. PaiBot sendet einen Folgeauftrag erst, wenn der Lauf des Agenten endet. Er wartet hinter einem Zug, der in T3 Code selbst gestartet wurde. Abbrechen stoppt nur den aktuellen Lauf des Agenten oder entfernt einen Folgeauftrag, der noch nicht begonnen hat. Startet direkt nach dem Lauf des Agenten ein weiterer Lauf im Thread, etwa wenn T3 Code von selbst weitermacht, folgt die Karte diesem Lauf. Ein Folgeauftrag, den T3 Code zurückhält statt ihn zu starten, etwa nach einer gestoppten oder gescheiterten Worktree-Einrichtung, einem Fehler des Anbieters oder **Stop** in T3 Code, beendet die Karte nach etwa einer Minute als gescheitert und wird aus der Warteschlange von T3 Code entfernt, wo der Zugriff der Verbindung das erlaubt. Eine T3-Code-Version ohne die Tools, die PaiBot nutzt, lässt die Karte scheitern.

Die Tools sind `cloud_agent_launch`, `cloud_agent_status`, `cloud_agent_reply` und `cloud_agent_cancel`. Alle drei verändernden Tools unterliegen den vorhandenen Freigaberegeln für Aktionen und der Richtlinie für die automatische Prüfung. Wie bei anderen folgenreichen Tools erlauben eine leere Regelmenge und eine ausgeschaltete automatische Prüfung die Ausführung standardmäßig.

Ein Start nimmt einen Prompt, ein optionales Repository, Bilder und `openPr`. Rohe Umgebungsvariablen werden absichtlich nicht unterstützt: Geheimnisse in Tool-Argumenten, die das Modell erzeugt, würden im normalen Verlauf gespeichert. Richte Geheimnisse für die entfernte Umgebung direkt beim Anbieter ein.

### Wiederherstellung

Die Datenbank speichert Eigentum und ausstehende Vorgänge unabhängig von den Chat-Karten. Worker und Abgleich stellen Fehler der Warteschlange und unterbrochene Starts wieder her. Cursor-Erstellungen nutzen eine stabile Client-Agenten-ID, ein erneuter Versuch einer angenommenen Erstellung legt also keinen weiteren entfernten Agenten an. T3-Code-Starts nutzen genauso einen stabilen Anfrage-Schlüssel, außer der Server wird neu verbunden, während einer läuft.

Jeder Folgeauftrag verfolgt seinen eigenen entfernten Lauf. Geht die Antwort auf einen Folgeauftrag verloren, beobachtet der Worker den neuesten Lauf, statt den Prompt erneut zu senden. Bis er den neuen Lauf erkennen kann, bleibt der Status ausstehend. Er behauptet nicht, der ältere Lauf habe den Folgeauftrag erledigt. Ein Abbruch bleibt ebenso ausstehend, bis der entfernte Zustand ihn bestätigt. Bleibt das Ergebnis einer Anfrage dauerhaft unbekannt, sieh dir den Agenten auf der Website des Anbieters an.

Leerst du einen Chat, löschst oder archivierst seinen Bot oder entfernst die Mitgliedschaft des Eigentümers im Space, wird ausstehende entfernte Arbeit beim nächsten Abgleich abgebrochen. Das Leeren eines Chats löscht weder das Eigentum noch legt es die entfernte Karte neu an. Abschlussbenachrichtigungen werden im dauerhaften Datensatz entdoppelt.

Die gespeicherte Bindung der Zugangsdaten schließt sicher, wenn sich Schlüssel oder Anbieter ändern. Brich aktive Agenten ab oder lass sie fertig werden, bevor du Zugangsdaten austauschst, den berechtigten Space änderst oder den Anbieter ausschaltest. Hast du zu früh geändert, stelle die vorherige Einrichtung wieder her, um diese Agenten abzugleichen, oder stoppe sie direkt beim Anbieter. Kein vorhandener Agent wird stillschweigend über Ersatz-Zugangsdaten geleitet.

### Offline-Prüfung

`CLOUD_AGENT_PROVIDER=emulator` lässt den echten Cursor-Adapter gegen einen Cursor-HTTP-Emulator im selben Prozess laufen, für Entwicklung und Web-E2E. Er ist über getrennte Prozesse hinweg nicht dauerhaft.

Der Emulator bildet das Erstellen von Läufen, unbekannte Laufstatus, archivierte oder abgelaufene Agenten, entfernte Agenten und Läufe, abgelehnte Schlüssel und Ratenlimits ab, ohne Netzwerkaufrufe. Die Konformitätstests laufen gegen ihn, und `pnpm test:integration` prüft den Lebenszyklus in der Datenbank gegen den Cursor-Emulator: verlorene Antworten, veraltete Laufdaten, Ausfälle der Warteschlange, Eigentumsgrenzen, geleerte Chats, Neustart des Workers, überlappende Abfragen und Wettläufe beim Abbrechen.

## Zahlungen

Bots können mit der Wallet ihres Nutzers einkaufen. Jeder Nutzer verbindet seine eigene Wallet, und jeder Kauf bittet ihn um Freigabe in der App oder auf der Seite des Wallet-Anbieters, bevor eine Karte oder ein Token existiert. Kartennummern, Sicherheitscodes und Zahlungs-Tokens gehen direkt an den Händler. Sie erreichen nie das Modell, den Chatverlauf, Tool-Ergebnisse oder Logs.

Der Standard ist `PAYMENT_WALLET_PROVIDER=none`. Die Kernabläufe brauchen keine Wallet, und ist keine eingerichtet, sehen Nutzer nichts, was mit Zahlungen zu tun hat.

### Link einschalten

Richte API und Worker mit denselben Werten ein:

```dotenv
PAYMENT_WALLET_PROVIDER=link
# Optional. Defaults to Link's public sign-in client.
PAYMENT_WALLET_CLIENT_ID=
```

Nutzer sehen dann in den Einstellungen einen Knopf zum Verbinden mit Link. Das Verbinden öffnet die Anmeldeseite von Link mit einem Code zum Bestätigen. Danach bekommen Bots `request_purchase`, `purchase_status` und `paid_request`. Jede Anfrage nennt Betrag und Grund. Der Nutzer gibt sie in Link frei oder lehnt sie ab. Ein Kauf zählt außerdem gegen das [Ausgabenlimit](./approvals.md#ausgabenlimit) des Nutzers, wenn er eines gesetzt hat, bevor Link gefragt wird.

Link gibt es nur für Nutzer in den USA und in Kanada.

Unbekannte oder leere Werte fallen auf `none` zurück, statt den Start scheitern zu lassen.

### Wie ein Kauf bezahlt wird

- **Karte.** Die Freigabe stellt eine Einmalkarte aus. Der Bot tippt sie in den Checkout auf dem eigenen HTTPS-Origin des Kaufs ein, auf der Seite oder in einem Frame eines bekannten Zahlungsanbieters darauf.
- **Zahlungs-Token.** Ein Stripe-Checkout, der Link-Zahlungs-Tokens annimmt, sagt das im Schnappschuss der Seite, mit seinem Händlerkonto. Der Bot fordert den Kauf für dieses Konto an und gibt nach der Freigabe das Token an den Checkout, der dann die gespeicherte Link-Karte des Nutzers zeigt. Tokens laufen 30 Minuten nach der Freigabe ab.
- **Bezahlte HTTP-Anfragen.** `paid_request` sendet eine HTTPS-Anfrage. Antwortet der Server mit `402 Payment Required` und einer Machine-Payments-Protocol-Challenge für Stripe, kommt der Betrag aus der Challenge, und der Nutzer gibt ihn frei. Der Bot sendet die Anfrage dann erneut, und sie trägt die Zahlung. Andere Zahlungsmethoden werden nie bezahlt. Die Anfrage wird verschlüsselt gespeichert, bis sie gesendet ist. Sie darf keine Zugangsdaten oder Cookies tragen, und Weiterleitungen werden gemeldet statt verfolgt. Ein Zahlungs-Token wird einmal genutzt. Eine abgelehnte bezahlte Anfrage braucht eine neue Freigabe.

### Trennen

Trennen in den Einstellungen widerruft die Verbindung beim Anbieter. Widerruft der Anbieter sie zuerst (zum Beispiel, weil sich der Nutzer in Link von der Verbindung abmeldet), funktionieren die Kauf-Tools nicht mehr, bis der Nutzer sich wieder verbindet.

### Offline-Prüfung der Wallet

`PAYMENT_WALLET_PROVIDER=emulator` führt eine Wallet im selben Prozess aus, für Entwicklung und Tests. Die Anmeldung ist sofort fertig. Käufe werden bei der nächsten Statusabfrage freigegeben, und Beträge über 1.000,00 werden abgelehnt. Sie füllt die Testkarte `4242 4242 4242 4242` ein, stellt falsche Zahlungs-Tokens aus und bezahlt Stripe-Challenges in 402-Antworten mit einem falschen Token. Gemeinsame Konformitätstests laufen gegen den Emulator und gegen den Link-Adapter, der von einer falschen Link-API und einer falschen bezahlten API gestützt wird, ohne Netzwerkaufrufe.
