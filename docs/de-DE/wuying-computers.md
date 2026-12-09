<!-- Übersetzt aus docs/wuying-computers.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Wuying-Cloud-Computer

[English](../wuying-computers.md)

Bots können einen vorhandenen Windows-Cloud-Computer von [Wuying (无影)](https://www.aliyun.com/product/ecs/gws) als
ihren Computer nutzen. Sie führen dort PowerShell-Befehle aus, lesen und schreiben Dateien, sehen den Bildschirm und
bedienen Maus und Tastatur. Du kannst den Bildschirm in PaiBot ansehen oder übernehmen.

## Wie die Teile zusammenspielen

| Teil                         | Was er tut                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| ECD-API (AccessKey)          | Liest den Zustand des Desktops, startet ihn und stellt einmalige Bildschirm-Anmeldungen aus                  |
| Das MCP-Gateway des Desktops | Führt Befehle aus, liest und schreibt Dateien, macht Bildschirmfotos, sendet Maus- und Tastatureingaben      |
| Wuying Web SDK               | Zeichnet den Live-Bildschirm im Computer-Panel, von PaiBot unter `/computer-screen/screen.html` ausgeliefert |

Das Home jedes Bot-Computers ist ein Ordner auf dem Desktop, `%USERPROFILE%\paibot\<home>`. Die eigene Festplatte des
Desktops bewahrt ihn auf. Computer teilen sich den Desktop. PaiBot schaltet ihn deshalb erst aus, wenn der letzte
Computer, der ihn nutzt, stoppt, und startet ihn wieder, wenn einer ihn braucht. Löschst du einen Computer, wird nur
sein Home-Ordner entfernt, nie der Desktop.

## Bevor du anfängst

Du brauchst:

1. **Einen Wuying-Cloud-Computer** (Windows), angelegt und **einem Endnutzer zugewiesen**, zum Beispiel einem
   Convenience-Nutzer. Bildschirm-Anmeldungen werden für diesen Nutzer ausgestellt.
2. **Den AccessKey eines RAM-Nutzers**, der `ecd:DescribeDesktops`, `ecd:StartDesktops`, `ecd:StopDesktops` und
   `appstream-center:GetAuthCode` darf. Beschränke ihn auf diese Aktionen.
3. **Die URL und das Bearer-Token des MCP-Gateways des Desktops**. Das Gateway muss die Werkzeuge von
   `wuying-system-tool` anbieten (`process_exec`, `fs_*`, `screen_capture`, `input_*`, `app_start`).
4. **Die Dateien des Web SDK**. Sie sind nicht im Repository. Hole das festgelegte Release, bevor du die Web-App baust
   oder startest. Das Skript prüft den SHA-256 jeder Datei:

   ```bash
   node scripts/wuying-web-sdk.mjs
   ```

## In den Einstellungen einrichten

Admins können neue Computer auf Wuying umstellen, ohne die Umgebung zu ändern.

1. Mach dich zum Admin: Trage die E-Mail-Adresse deines Kontos in `PAIBOT_ADMIN_EMAILS` in der `.env` ein, setze
   `COMPUTER_SETTINGS_ENABLED=true` und starte die API neu. Die E-Mail-Adresse muss bestätigt sein.
2. Öffne **Einstellungen → Computer**.
3. Wähle unter **New computers run on** **Wuying**.
4. Trage Desktop-ID, Endnutzer-ID, Region (Standard `cn-hangzhou`), AccessKey-ID und Secret, URL des MCP-Gateways und
   MCP-Token ein. Klicke dann auf **Speichern**.

Beim Speichern wird zuerst geprüft, ob der AccessKey den Desktop sieht und eine Bildschirm-Anmeldung ausstellen kann.
Läuft der Desktop, wird auch geprüft, ob das Gateway antwortet. Schlägt eine Prüfung fehl, wird nichts gespeichert.
Die Verbindung wird mit dem `ENCRYPTION_KEY` des Deployments verschlüsselt gespeichert. AccessKey-ID, AccessKey-Secret
und MCP-Token werden nie wieder angezeigt. Willst du später andere Felder ändern, lass die geheimen Felder leer. Sie
behalten dann ihre gespeicherten Werte. Eine neue URL des MCP-Gateways verlangt, dass du alle Zugangsdaten neu
eingibst. Füge URL und Token in ihre getrennten Felder ein. Das Gateway muss HTTPS und eine öffentliche Adresse nutzen.

Wählst du **Standard**, laufen neue Computer wieder auf `SANDBOX_PROVIDER`, und die gespeicherte Wuying-Verbindung wird
gelöscht. Computer, die noch auf Wuying sind, starten bei ihrer nächsten Nutzung wieder auf dem Standard.

### Der eigene Desktop jedes Kontos

Jedes Konto kann **Einstellungen → Computer** nutzen. Admins klappen unter dem Formular für das Deployment
**My computers** auf. Hier legst du fest, wo die eigenen Team-Computer dieses Kontos laufen:
**Standard** lässt sie auf den Computern des Deployments (der Wahl des Admins oben oder `SANDBOX_PROVIDER`), und
**Wuying** lässt sie auf einem Desktop laufen, den das Konto mitbringt, mit eigenem AccessKey und eigenem MCP-Gateway.
Vor dem Speichern laufen dieselben Prüfungen.

Die Verbindung wird im Konto gespeichert, nicht in einem Space, und niemand sonst kann sie lesen. Ein Team-Computer
zieht bei seinem nächsten Start um. Dateien, die er auf dem alten Desktop hatte, bleiben dort. Private Computer nutzen
immer die Computer des Deployments. Zurück auf **Standard** löscht die gespeicherte Verbindung. Konten können ihren
eigenen Desktop nur wählen, wenn das Deployment Computer hat und `SANDBOX_PROVIDER` nicht `desktop` oder `fake` ist.

## Oder mit Umgebungsvariablen einrichten

Setze `SANDBOX_PROVIDER=wuying` und diese Variablen, sowohl für die API als auch für den Worker:

| Variable                                            | Hinweise                                           |
| --------------------------------------------------- | -------------------------------------------------- |
| `WUYING_ACCESS_KEY_ID` / `WUYING_ACCESS_KEY_SECRET` | Der AccessKey des RAM-Nutzers                      |
| `WUYING_REGION_ID`                                  | Standard `cn-hangzhou`                             |
| `WUYING_DESKTOP_ID`                                 | Der Cloud-Computer                                 |
| `WUYING_END_USER_ID`                                | Der Endnutzer, dem er zugewiesen ist               |
| `WUYING_MCP_URL` / `WUYING_MCP_TOKEN`               | Das MCP-Gateway des Desktops und sein Bearer-Token |

Eine in den Einstellungen gespeicherte Verbindung hat Vorrang vor diesen Variablen, auch für vorhandene
Wuying-Computer. Die Einstellungen wirken nicht, wenn `SANDBOX_PROVIDER` `desktop` oder `fake` ist.

## Isolation des Bildschirms

Der lokale Modus des festgelegten Web SDK lädt `/computer-screen/sdk/ASP/container.html` in der Bildschirmseite. Die
Bildschirmseite läuft in einer Sandbox ohne `allow-same-origin`. Ihr undurchsichtiger Origin kann deshalb nicht zu
einer Laufzeit-Richtlinie `frame-ancestors 'self'` passen. Nur genau dieser Laufzeit-Pfad verzichtet auf
Einschränkungen der Vorfahren und auf die X-Frame-Options von Caddy. Seine CSP verbietet trotzdem Verbindungen zum
Origin der App, Formulare und Objekte, und Skripte bleiben in der Sandbox. Eine andere Website kann ihn einbetten, er
bekommt aber keine Zugangsdaten vom Server. Die angemeldete App liefert eine kurzlebige Bildschirm-Anmeldung im
Fragment der Bildschirmseite. Jeder andere Pfad unter `/computer-screen/`, auch `screen.html`, verlangt Vorfahren mit
demselben Origin und behält X-Frame-Options. Die Richtlinie erlaubt genau das MQTT-Skript des SDK und den Abruf der
eingebetteten WebAssembly-Daten. Nur die verschachtelte Laufzeit darf TLS-WebSocket-Verbindungen zu
`*.wuying.aliyuncs.com` auf jedem Port aufbauen, denn das Desktop-Ticket kann einen anderen Gateway-Port als 443
wählen. Die Ports des MCP-Gateways sind davon unabhängig.

### Vorhandene Installationen aktualisieren

Die Bildschirm-Assets liegen jetzt unter `/computer-screen/`. Führe den Download-Befehl für das SDK erneut aus, bevor
du die Web- oder Desktop-App baust. Er schreibt die festgelegten Dateien in das neue Verzeichnis. Den Quelltext des
Browser-Adapters bündelt die Composition Root des Web aus
`packages/adapters/src/providers/computer/wuying/wuying-screen/`. Bildschirm-Sitzungen der API enthalten frische
`wuying:`-Tickets, keine gespeicherten statischen Seitenpfade. Der Client baut die aktuelle URL der Bildschirmseite,
wenn er ein Ticket liest. Ein Nachtragen von URLs in der Datenbank ist nicht nötig. Lade ein schon offenes
Computer-Panel nach dem Update neu. Alte statische Links auf die Bildschirmseite sind keine dauerhaften Anmeldungen.

Ersetze bei einer vorhandenen Caddy-Installation die alte Ausnahme `/wuying/sdk/ASP/container.html` in der aktiven
Caddyfile durch `/computer-screen/sdk/ASP/container.html` und lade Caddy als Teil des Updates neu. Nimm die
mitgelieferten Konfigurationen als Vorlage, auch für eine eigene Cloudflare-Konfiguration. Der Updater erstellt
standardmäßig API, Worker und Web neu und lädt Caddy deshalb nicht automatisch neu. Nimm `caddy` in
`PAIBOT_UPDATE_SERVICES` auf oder erstelle es ausdrücklich mit der aktualisierten Konfiguration neu. Ein unveränderter
Caddy-Matcher würde der neuen Laufzeit X-Frame-Options hinzufügen und ihren undurchsichtigen Frame blockieren.

## Grenzen

- **Private Computer teilen sich den Desktop.** Wuying hat keine Maschine je Computer. Ein Privater Computer auf
  Wuying läuft also auf demselben Desktop und demselben Windows-Konto wie jeder andere damit eingerichtete Computer.
- **Ein Windows-Konto je Desktop.** Jedes Konto, das denselben Desktop nutzt, auch jedes Konto, das beim Standard des
  Deployments bleibt, teilt dessen Dateien, Bildschirm, Eingaben und Befehlsumgebung, auch gespeicherte Zugangsdaten
  für Befehle. Eine zum Zuschauen geöffnete Bildschirm-Anmeldung kann den Desktop auch außerhalb von PaiBot steuern.
  Gib jeder Person ihren eigenen Desktop oder teile einen nur mit Menschen, denen du die Arbeit der anderen anvertraust.
- **Nur ein Bildschirm-Betrachter gleichzeitig.** Wuying erlaubt eine Sitzung je Endnutzer. Öffnest du das
  Computer-Panel in einem zweiten Browser oder im Wuying-Client, wird der andere abgemeldet. PaiBot verbindet einen
  abgebrochenen Bildschirm höchstens alle 30 Sekunden neu. Danach, oder in einem Hintergrund-Tab, wartet es auf
  **Bildschirm erneut laden**.
- **Grenzen für Gateway-Aufrufe.** Jeder Aufruf ist auf eine Minute, 16 KiB Befehlsausgabe und 1.000
  Ordnereinträge begrenzt. Befehle, die länger als 50 Sekunden laufen dürfen, laufen losgelöst. Ihre Ausgabe liegt in
  `%USERPROFILE%\paibot\.runs` und wird jede Sekunde zurückgelesen, sie wird also trotzdem gestreamt.
- **Tasten.** Einzelne Tasten laufen über das Gateway. Kombinationen wie Strg+A laufen über Windows SendKeys aus einem
  fensterlosen Skript, etwa eine Sekunde je Kombination. Kombinationen mit der Windows-Taste gibt es nicht.
- **Keine Snapshots** und kein waagerechtes Scrollen.

## Fehlerbehebung

| Symptom                                                | Ursache und Lösung                                                                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Computer-Panel bleibt leer                             | Führe `node scripts/wuying-web-sdk.mjs` aus; die Seite braucht `WuyingWebSDK.js` und `sdk/ASP/container.html`                                                 |
| Bildschirm verbindet sich und bricht dann ab           | Ein anderer Betrachter hat die Sitzung übernommen; schließe das andere Panel oder den Wuying-Client                                                           |
| `Could not reach the Wuying desktop` beim Speichern    | Prüfe die Rechte des AccessKey, die Region und die Desktop-ID; das Gateway eines laufenden Desktops muss antworten                                            |
| Chinesische Ausgabe ist verstümmelt                    | Der Befehl lief nicht über PowerShell; PaiBot stellt die PowerShell-Ausgabe auf UTF-8 um, andere Shells behalten die Codepage des Systems                     |
| Einstellungen bieten keine Wahl des Computer-Anbieters | Setze `COMPUTER_SETTINGS_ENABLED=true` für die API; für das Formular des Deployments prüfe auch `PAIBOT_ADMIN_EMAILS` und ob die E-Mail-Adresse bestätigt ist |
