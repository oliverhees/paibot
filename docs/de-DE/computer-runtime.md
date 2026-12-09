<!-- Übersetzt aus docs/computer-runtime.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Computer-Laufzeit

[English](../computer-runtime.md)

PaiBot hält die Agent-Laufzeit und die Computer-Laufzeit getrennt:

```text
chat/API -> one Pi agent session -> PaiBot computer tools -> SandboxProvider -> E2B / Daytona / Boat
                                                   |-> Docker
                                                   |-> desktop/fake

SandboxProvider workspace <-> AgentHomeStore <-> PaiBot-owned DATA_DIR
```

Pi läuft im API- oder Worker-Prozess von PaiBot. Es ist nicht in E2B installiert und wird nicht von E2B ausgeführt. Die eingebauten Werkzeuge sind gewöhnliche Pi-Werkzeuge, keine Claude- oder MCP-eigenen Werkzeuge. Deshalb kann jedes Modell, das Pi anbietet, sie aufrufen. Für die Bedienung des Bildschirms braucht es trotzdem ein Modell, das Bilder als Werkzeugergebnis annimmt und Bildschirmfotos auswerten kann.

## Modell für Computernutzung

Unter **Einstellungen** → **Modelle** gibt es neben Hauptmodell und Freigabemodell eine Liste **Modell für Computernutzung**.
Das ist eine weitere Modellrolle. Sie gilt für das ganze Konto, außer ein Space legt eigene Modelle fest. Beim Start eines Laufs
wird die erste Wahl genommen, die laufen kann. Fällt der Anbieter während der Arbeit am Bildschirm aus, wechselt PaiBot
nicht zur nächsten Wahl. Bleibt die Liste leer, bedient das Hauptmodell den Bildschirm selbst, wie bisher. Die Rolle ist für ein
Hauptmodell gedacht, das nicht sehen kann, etwa ein reines Textmodell oder ein selbst gehostetes Modell.

Ist die Rolle gesetzt, bekommt das Hauptmodell `enter_computer_mode` statt der grafischen Werkzeuge.
Ein Aufruf übergibt ein konkretes Ziel an das Modell für Computernutzung im selben Lauf. Dieses bekommt die
Bildschirm-Werkzeuge. `leave_computer_mode` gibt eine Zusammenfassung an das Hauptmodell zurück (mit dessen aktiver
Ausweichwahl und Denkstufe). Jedes Modell nutzt seine eigene Verbindung und seine eigenen Kontextgrenzen. Eine Wahl, die
nicht verfügbar ist oder keine Bilder sehen kann, wird übersprungen und die nächste genommen. Funktioniert keine, behält das Hauptmodell
den Bildschirm. Die Rolle wird übersprungen, wenn sie das Hauptmodell selbst nennt. Sie wird auch übersprungen für ein
Hauptmodell, das ohne eigene Verbindung des Mitglieds läuft, denn ein pausierter Zug legt beide Modelle über ihre Verbindung fest.

Freigabe- und Übernahme-Haltepunkte legen beide Modelle und ihre Anmeldearten fest. Beim Fortsetzen
werden genau diese genutzt, auch wenn sich die Einstellungen inzwischen geändert haben. Ein pausierter Zug, dessen Modell oder
Konto nicht mehr da ist, schlägt fehl, statt es erneut zu versuchen. Die Anbieter-Serialisierer von Pi übersetzen fremde
Denkschritte sowie Werkzeug- und Ergebnis-IDs. Für ein Hauptmodell, das Bildschirmfotos nicht sehen kann, ersetzen sie diese
durch einen Platzhalter.

## Computer-Vertrag

Jeder Arbeitsbereich bekommt standardmäßig einen Team-Computer. Bots teilen seine Dateien und installierten Werkzeuge. Jeder Team-Bot startet in `bots/<bot-id>/`. Absichtlich geteilte Arbeit gehört nach `shared/`. Diese Ordner ordnen die Arbeit, sind aber keine Sicherheitsgrenzen: Jeder Team-Bot kann auf den ganzen Team-Arbeitsbereich zugreifen. Ein Bot kann stattdessen einen privaten Computer nutzen. Dort ist der ganze Arbeitsbereich sein Zuhause.

Jeder aktive Team-Bot bekommt sein eigenes X-Display und seinen eigenen Chrome-Prozess, mit einem dauerhaften Chrome-Profil, das an die Identität des Bots gebunden ist. Anmeldungen, Cookies und Browserverlauf sind voneinander unabhängig. Profile werden nie von einem anderen Bot kopiert, nie zusammengeführt und nie gelöscht, wenn ein Desktop freigegeben wird. Beide Bots behalten ihre Änderungen. Öffnest du einen Bot erneut, nutzt er sein bestehendes Profil, auch wenn sich sein Display-Platz ändert. Team-Läufe nutzen abgesicherte Datenbank-Leases je Bot: Verschiedene Bots können gleichzeitig arbeiten, und ein Bot hat immer nur einen Computer-Treiber zur selben Zeit.

Jedes Lesen des Bildschirms und jeder Aufruf eines Bildschirm-Werkzeugs prüft zuerst, ob der Chrome des Bots innerhalb von zwei Sekunden auf DevTools antwortet. Ein Chrome, der läuft, aber dreimal hintereinander nicht antwortet, gilt als hängend: Er wird beendet und mit demselben Profil neu gestartet, und `computer.browser_restarted` wird protokolliert. Das passiert höchstens einmal je Bildschirm in zehn Minuten. Hängt Chrome in diesem Zeitraum erneut, schlägt der Bildschirm fehl (`computer.screen_not_ready`), statt in einer Schleife neu zu starten. Eine Seite, die nur ihren eigenen Tab blockiert, überlässt PaiBot der Chrome-eigenen Meldung für nicht reagierende Seiten.

Docker, E2B, Daytona und Boat nutzen dieselben Lebenszyklus-Befehle für den Linux-Desktop. Entfernte Adapter teilen sich Zuteilung, Beobachtung, Aktionen und Steuerung. Der Anbieter-Code liefert die Befehlsausführung, die dauerhaften Pfade des Arbeitsbereichs und die Bildschirm-URLs. Boat stellt die gemeinsame Laufzeit über geschützte Ports aus seiner `hostPort`-API bereit, statt über seine Standard-Desktop-API. Ansehen und Steuern nutzen getrennte, widerrufbare Websocket-Berechtigungen. Beim Abbau werden Clients getrennt, bevor ein Display-Platz wieder vergeben wird. Schlägt der Abbau fehl, bleibt der Platz für einen neuen Versuch reserviert.

Desktop-Stacks starten erst, wenn ein Bot grafische Werkzeuge nutzt. Standardmäßig gibt es keine feste Obergrenze für Desktops. Ein Computer kann 100 oder mehr Bot-Profile beherbergen. Wie viele Desktops gleichzeitig laufen, begrenzen sein Arbeitsspeicher, seine CPU, seine Prozesskapazität und die freien lokalen Debugger-Ports. Docker-Betreiber können mit einem positiven `SANDBOX_TEAM_SCREEN_LIMIT` die aktiven Desktops begrenzen (`0` lässt die Grenze weg). Anfragen über einer ausdrücklich gesetzten Grenze schlagen mit der Meldung "All N Team Computer screens are in use (SANDBOX_TEAM_SCREEN_LIMIT)" fehl, wobei N die Grenze ist: Der Bildschirm-Endpunkt antwortet mit HTTP 409 (`CONFLICT`), und ein Aufruf eines Bildschirm-Werkzeugs gibt die Meldung als Fehler zurück. Shell- und Datei-Werkzeuge bleiben verfügbar. Alle Desktops teilen sich ein mit Token geschütztes Bildschirm-Gateway. Mehr Desktops brauchen also keine weiteren veröffentlichten Ports. Jede Berechtigung zum Ansehen oder Steuern zielt auf einen eigenen lokalen Unix-Socket. Wird ein Display wiederverwendet, kann eine alte Verbindung nicht auf den nächsten Bot umgeleitet werden. Inaktive Bots betreiben nicht jeder ein eigenes Chrome. Schließt du eine Ansicht, bleibt der Desktop erhalten. Auf Docker und auf den Linux-Desktops der Computer von Boat, E2B, Daytona und Railway entzieht ein erfolgreich beendeter Lauf seine Steuerung, behält aber Bildschirm und Browser dieses Bots für den nächsten Lauf. Die offene Ansicht und die angemeldeten Sitzungen bleiben so bestehen. Auf einem Docker-Team-Computer wird ein behaltener Bildschirm nach 30 Minuten ohne Nutzung geschlossen. Die Freigabe eines Laufs startet diese Zeit. Ein Bildschirm, den nur eine Vorschau geöffnet hat, gilt ab dem Öffnen als ungenutzt, und das Abgeben der Steuerung startet die Zeit neu. Ein Lauf, der den Bildschirm wieder übernimmt, bricht die Zeitgrenze ab, und ein Bildschirm, den jemand steuert, bleibt erhalten. Beim Schließen bleibt das Browserprofil erhalten: Die nächste Bildschirm-Anfrage startet Chromium neu. Das dauert einige Sekunden und stellt die letzte Sitzung wieder her. Eine noch offene Ansicht dieses Bildschirms zeigt einen Verbindungsfehler, und **Erneut versuchen** öffnet sie wieder. Ist eine gesetzte Team-Bildschirmgrenze erreicht, kann der älteste ungenutzte, nicht gesteuerte Bildschirm für einen neuen Bot abgebaut werden. Das gilt auch für einen Bildschirm, den nur eine Vorschau geöffnet hat. Fehlgeschlagene oder abgebrochene Läufe und das ausdrückliche Löschen eines Computers bauen ihre Bildschirme weiterhin ab. CreateOS-Bildschirme werden wie bisher freigegeben. Das Abschalten des ganzen Computers bei Leerlauf beendet die übrigen Prozesse und behält den Arbeitsbereich. Dauerhafte Profile belegen Speicherplatz, brauchen aber keinen laufenden Chrome-Prozess.

`SandboxProvider` ist die Grenze zum Anbieter. Ein Backend muss Folgendes umsetzen:

- Lebenszyklus: bereitstellen oder neu verbinden, stoppen und zerstören;
- Desktop: beobachten, geordnete gebündelte Aktionen, Benutzereingaben und eine Live-Bildschirmsitzung;
- Ausführung: Befehle in der Maschine;
- Dateien: auflisten, lesen und schreiben sowie vollständiger Import und Export des Arbeitsbereichs.

Auf unterstützten grafischen Computern bekommt das Modell `browser_navigate`, `browser_snapshot` und `browser_act` für Seitentext und Element-Verweise. Der Standard-Browseranbieter `computer` steuert den sichtbaren Chromium-Tab über den optionalen `pageBrowser`-Vertrag der Sandbox. Docker setzt diesen Vertrag mit denselben Prüfungen für verwaltete Bildschirme und Leases um wie die Desktop-Steuerung. Aktualisiere das Computer-Image, damit das Hilfsprogramm installiert wird. Boat setzt ihn auf dem eigenen Bildschirm des Bots um: Sein gespeicherter Basis-Snapshot enthält agent-browser, und jeder Start schreibt das Hilfsprogramm aus der Kopie der API. So läuft auf einem Computer immer das Hilfsprogramm, mit dem seine API veröffentlicht wurde. instabox-Computer installieren agent-browser und das Hilfsprogramm bei jedem Start auf dieselbe Weise. Andere Anbieter behalten ihre bisherigen Desktop-Werkzeuge, bis sie den Vertrag umsetzen. Ein gehosteter Browserdienst oder API-Schlüssel ist nicht nötig.

Der Computer-Container ist die Sicherheitsgrenze. Team-Bots teilen sich den Betriebssystem-Benutzer, den Arbeitsbereich, die Browserprofile sowie Shell- und X11-Zugriff. Bildschirm-Leases stimmen Werkzeugaufrufe ab, schützen aber nicht vor Prozessen in diesem Computer, die einander nicht vertrauen. CDP bindet nur an die Loopback-Schnittstelle des Containers und wird nicht als Host-Port veröffentlicht. Nutze getrennte Computer, wenn Aufgaben voneinander isoliert sein müssen.

Das Hilfsprogramm steuert dieses Chromium über [agent-browser](https://github.com/vercel-labs/agent-browser). Die Version ist im Image festgelegt und per sha256 geprüft (`infra/sandboxes/computer/install-agent-browser.sh`), mit eigener Konfiguration, ohne automatisches Bestätigen von Dialogen und ohne Domain-Positivliste (agent-browser hat über CDP keine; die Regeln für die Navigation bleiben im Hilfsprogramm). Das Hilfsprogramm prüft jeden Verweis direkt vor der Aktion gegen einen frischen Snapshot. Sonst würde agent-browser auf ein Ersatz-Element mit derselben Rolle und demselben Namen wirken, sogar auf einer anderen Seite. Gespeicherte Anmeldungen, Karten und Zahlungs-Token laufen nie durch agent-browser: `page_secrets.py` tippt sie über CDP ein. Vorher prüft es in einer isolierten Umgebung des eigenen Frames des Felds, dass der Frame auf der richtigen Website ist. Snapshots enthalten begrenzten Seitentext und bis zu 80 bedienbare Elemente und verdecken Passwörter, gespeicherte Anmeldungen und Karten. `browser_navigate` gibt die Seite so zurück wie `browser_snapshot`. Frames werden unter ihrer Website aufgelistet und per Verweis bedient. Frames von Zahlungsanbietern bleiben außen vor und nehmen Karten nur über `fill_card` an. Eine fehlgeschlagene Aktion meldet den bestätigten Fortschritt und ob ihr Ergebnis unsicher ist: Prüfe den aktuellen Zustand, bevor du weitermachst, und wiederhole abgeschlossene oder unsichere Aktionen nie automatisch. Für Modelle ohne Bildverständnis fordere eine Übernahme an, wenn die Seiten-Werkzeuge nicht weiterkommen.

Fake-Computer und ein ausdrückliches `BROWSER_PROVIDER=fake|emulator` nutzen für Tests eine Sitzung im selben Prozess. Diese Sitzungen sind nicht der echte angemeldete Browser. Änderungen im Browser durchlaufen den bestehenden Lern-Schutz und den Ablauf für Haltepunkte des Arbeitsbereichs. `computer_observe`, gebündeltes `computer_act`, `open_path`, `launch_app`, `shell` und die Datei-Werkzeuge bleiben je nach Fähigkeiten von Computer und Modell verfügbar. Gleiche aufeinanderfolgende Desktop-Bilder behalten ihre Metadaten, aber doppelte Bilddaten fallen aus dem Modellkontext weg. Das Werkzeugergebnis sagt dann, dass das vorige Bildschirmfoto weiter gilt. Lassen wiederholte gleiche visuelle Aktionen das Bild unverändert, verweigert computer_act eine weitere Kopie dieser Aktion und verweist den Agenten auf die Seitentext-Werkzeuge.

Eingaben von Menschen und vom Agenten können auf verschiedenen Team-Bildschirmen gleichzeitig laufen. **Kontrolle übernehmen** gibt dir eine exklusive Steuerungs-Lease für den Bildschirm dieses Bots, sodass die eingebettete Ansicht Eingaben annimmt. Bei einem Team-Bot wird die Übernahme mit HTTP 409 ("Stop the bot first") abgelehnt, solange dieser Bot eine aktive Ausführungs-Lease für den Computer oder einen aktiven Lauf hat. Ausnahme: Der Lauf steht auf `waiting_takeover` (der Bot hat um eine geschützte Eingabe gebeten). Stoppe zuerst den Bot und übernimm dann die Kontrolle. Nach der Rückgabe kann der Agent weitermachen. Ein Lauf in einem PaiBot-Chat kann `attach_file` mit `screenshot: true` aufrufen, um ein frisches Bild seines eigenen grafischen Displays zu teilen. Das Bild nutzt den normalen Ablauf für Anhänge, mit den bestehenden Regeln für Freigabe, Zugriff und Größe. Die Aufnahme zeigt den Bildschirm so, wie er in diesem Moment aussieht. `request_takeover` bleibt verfügbar, wenn du eine geschützte Eingabe machen, menschlich urteilen oder den Bildschirm bedienen musst. Bei Anbietern, die während der Laufzeit nichts berechnen, hält eine wartende Übernahme den Computer nach der Anfrage 30 Minuten wach. So ist die Seite für Anmeldung, 2FA oder CAPTCHA noch offen, wenn du kommst. Danach geht der Computer in den Ruhezustand, während der Lauf weiter wartet. Anbieter mit Abrechnung folgen dem normalen Leerlauf-Timer, den die Anfrage neu startet.

## Terminal und Dateien

Die Computer-Ansicht in Web und Desktop öffnet über ein Dock auf dem Bildschirm ein Terminal und einen Dateibrowser. Die Browser-Schaltfläche des Docks blendet diese Fenster aus, behält aber ihre Sitzungen, sodass wieder der ganze Bildschirm zu sehen ist.

**Terminal**

- Die Ansicht **Aktivität** zeigt immer, was der Bot auf seinem Computer getan hat, live und aus dem Verlauf. Jede Aktion wird als `computer.command`-Ereignis aufgezeichnet:
  - `shell`-Befehle, mit dem geschwärzten Befehl und dem Ende ihrer Ausgabe;
  - `write_file`, `attach_file`, `open_path` und `launch_app` als je eine Zeile, mit der Größe bei Schreibvorgängen und dem Fehler, falls sie fehlschlagen.

  Nur lesende Werkzeuge (`read_file`, `list_files`) fehlen. Der Bot kann weiter Befehle ausführen, während du die Kontrolle hast. Die Liste verschwindet deshalb nie.
- Ohne Kontrolle (zum Beispiel nachdem sie abgegeben wurde oder abgelaufen ist) übernimmt die Schaltfläche **Open shell** die Kontrolle wieder und wechselt zur Shell.
- Wer die Kontrolle hat, bekommt außerdem einen Tab **Shell** mit einer interaktiven Shell. Sie startet bei der ersten Nutzung, bleibt beim Wechsel der Tabs verbunden und verbindet sich mit einer frischen Shell, wenn die Verbindung abbricht. `computer.terminalUrl` startet einen kleinen PTY-Server im Computer neben dem Bildschirm-Gateway.
  - Er ist an das Steuerungs-Token des Displays gebunden und über dieselbe versiegelte Berechtigung und dasselbe Gateway erreichbar wie der Steuerungs-Bildschirm. Spätere Sitzungen unter derselben Lease (ein anderer Tab, ein wieder geöffnetes Fenster) treten diesem Server mit ihrer eigenen Shell bei. Offene Shells laufen also weiter.
  - Er läuft als Arbeitsbereich-Benutzer des Computers (nie als root), mit derselben Umgebung wie das `shell`-Werkzeug des Bots. Docker-Execs erben den Nicht-root-Benutzer des Containers. E2B, Daytona und Boat nutzen denselben Befehlsausführer wie `shell`. Läuft der Computer als Host-UID ohne passwd-Eintrag (Docker auf macOS), benennt das Terminal ihn für seine eigene Sitzung über nss_wrapper als `paibot`. So funktionieren Eingabeaufforderung und `whoami`. `/etc/passwd` bleibt unverändert.
  - Das Abgeben der Kontrolle, ihr Ablauf oder der Abbau des Bildschirms stoppt ihn, trennt jede Shell und entfernt seine Sitzungsdateien.
- Anbieter schalten das über `SandboxProvider.connectTerminal` ein. Docker, E2B, Daytona und Boat unterstützen es. Host-Computer (`desktop`) bieten nie eine Shell im Browser an. Andere Computer ohne diese Funktion zeigen nur **Aktivität**.
- Der Fake-Anbieter liefert eine nachgebildete Shell über ein Loopback-Websocket-Gateway, das dasselbe Frame-Protokoll spricht. Tests können so das Browser-Terminal über die versiegelte Berechtigung und den Web-Proxy steuern, ohne eine Shell des Hosts freizugeben.

**Dateien**

- Durchsuchen und Textvorschau funktionieren auch bei gestoppten Computern, über den gespeicherten Arbeitsbereich.
- Solange das Dateifenster sichtbar ist, wird der offene Ordner alle paar Sekunden und nach jedem Befehl des Bots aktualisiert. Änderungen aus einer Shell oder vom Bot erscheinen also, ohne dass du neu öffnen musst.
- Herunterladen braucht einen laufenden Computer.
- Hochladen braucht außerdem die Kontrolle. Hochgeladene Dateien landen im Arbeitsbereich-Pfad des Bots und sind auf die Größengrenze für Anhänge begrenzt.

## Diagnose der Bildschirmverbindung

Der Web-Dienst protokolliert `screen.proxy.target_rejected`, `screen.proxy.http_failed`, `screen.proxy.http_upstream_response`, `screen.proxy.websocket_handshake_failed`, `screen.proxy.websocket_error`, `screen.proxy.websocket_upgraded`, `screen.proxy.websocket_closed` und Widerrufs-Ereignisse. Jedes Ereignis enthält eine zufällige `screen.connection_id` und eine Regel für Ansehen oder Steuern. WebSocket-Schließ-Ereignisse enthalten, ob der Handshake zum Upstream abgeschlossen wurde, seine Dauer und die Seite, die die Verbindung geschlossen hat (`client`, `upstream` oder `revoked`). Die Logs enthalten keine Berechtigungs-URLs, Socket-Token, Hostnamen von Anbietern, Cookies und Request-Header.

Der Bildschirm-Frame in Web und Electron ist in einer Sandbox. Die App kann also nicht hineinsehen. Bevor die App eine Seite über den Proxy einbettet, ruft sie diese einmal ab. Lehnt der Proxy ab, zeigt sie anstelle des Bildschirms einen festen, übersetzten Grund (zum Beispiel "Der Bildschirm hat nicht geantwortet."). Der Proxy schreibt jede noVNC-Seite um und fügt einen kleinen Melder ein. Dieser sendet `loading`, sobald die Seite läuft, und danach `connecting`, `connected`, `failed` (dessen Statustext nie angezeigt wird) oder `disconnected` an die App. PaiBots eigene `embed.html` setzt dieselben noVNC-Klassen, damit auch Docker-Computer melden. Ein `failed`-Bericht oder nichts nach `loading` innerhalb von 15 Sekunden zeigt den Fehler und **Erneut versuchen** statt eines leeren Frames. Die mobile App folgt denselben Bildschirm-Berichten und bietet bei einem Verbindungsfehler **Erneut versuchen** an. Bleibt ein Frame stumm, wurde das Dokument in diesem Browser nie ausgeführt. Bleibt er bei `loading` stehen, sind die noVNC-Module nie fertig geladen worden. Ein `failed`-Bericht heißt, die Seite lief, aber noVNC konnte keine Verbindung aufbauen.

Der Shim entfernt außerdem `VideoDecoder` aus der Seite. noVNC-Versionen vor 1.7 prüfen die H.264-Unterstützung von WebCodecs mit einem `await` auf oberster Ebene. Auf manchen Android-Geräten kehrt `VideoDecoder.flush()` nie zurück. Die Seite bleibt dann ohne Fehler auf `noVNC_loading` stehen. Bildschirme nutzen nie H.264. Jede Bildschirm-Antwort über den Proxy wird mit `Cache-Control: no-transform` gesendet. So fügt ein CDN vor dem Web-Dienst keine Skripte in die Seite ein und verkleinert sie nicht.

Zeigt der Bildschirm einen Verbindungsfehler, prüfe in den API-Logs, ob `computer.screenUrl` erfolgreich war. Sieh dir dann die `screen.proxy.*`-Ereignisse des Web-Dienstes um denselben Zeitpunkt an. Bei `screen.proxy.target_rejected` lies `reason`: `invalid_path` ist kein Sitzungspfad (die API wurde nicht gefragt); `authority_rejected` ist eine API-Antwort, die nicht OK ist (abgelaufen, widerrufen oder ein API-Fehler); `invalid_authority_response` ist eine OK-Antwort mit ungültigem oder fehlerhaftem Ziel-Inhalt; `authority_unavailable` ist ein Fehler bei Anfrage, Verbindung oder Zeitgrenze. Ein Upstream-Fehler oder ein Handshake ohne 101 weist auf das Bildschirm-Gateway des Anbieters hin. Eine aufgebaute Verbindung, die schnell wieder schließt, weist auf einen Abbruch des Transports nach dem Handshake hin. Hat die API eine URL ausgegeben, aber es erscheint kein Ereignis im Web-Dienst, sieh dir im Browser den Netzwerk-Bereich und seine WebSocket-Anfrage an. Füge die vollständige Berechtigungs-URL nie in ein Issue oder Log ein.

## E2B-Backend

Der E2B-Adapter nutzt `@e2b/desktop` und der Novita-Adapter `novita-sandbox` für Lebenszyklus der Maschine, Shell-Befehle, Dateien und Port-URLs. Jeder Bot-Desktop nutzt die gemeinsame Linux-Laufzeit, auch der des ersten Bots. Sein X-Display, seine Bildschirmfotos, Eingaben und Transporte für Ansehen und Steuern folgen demselben Lebenszyklus wie bei den anderen verwalteten Anbietern.

## Daytona-Backend

Der Daytona-Adapter nutzt `@daytona/sdk` für Lebenszyklus, Befehle und Dateien. Er erstellt Sandboxen aus `DAYTONA_SNAPSHOT`, wenn gesetzt, und schaltet das automatische Stoppen und Löschen von Daytona aus. So entscheidet der Leerlauf-Timer von PaiBot, wann ein Computer stoppt, und eine vergessene Sandbox kostet so lange, bis sie entfernt wird. Weckt PaiBot eine Sandbox, die Daytona archiviert hat, wird zuerst ihre Festplatte zurückkopiert. Der Start darf deshalb bis zu 10 Minuten dauern. Bot-Befehle laufen über die Prozess-API von Daytona und geben ihre Ausgabe erst am Ende zurück, statt sie zu streamen. Die gemeinsame Linux-Laufzeit installiert den Desktop, wenn er im Snapshot fehlt. Das macht den ersten Start langsamer. Den Bildschirm jedes Bots liefert sie über eine signierte Daytona-Vorschau-URL, die nach einer Stunde abläuft und beim Stoppen widerrufen wird.

## DigitalOcean-Backend

Der DigitalOcean-Adapter ruft die Harness-Runtime-REST-API direkt auf. Es gibt kein SDK. Jeder Computer ist eine Sandbox auf dem Standard-Ubuntu-Image von DigitalOcean, erstellt aus einer Umgebungskonfiguration je Größe. Die Leerlauf-Pause von DigitalOcean ist aus, damit der Leerlauf-Timer von PaiBot entscheidet, wann sie pausiert. Befehle und Dateiübertragungen laufen gestreamt über den Befehls-Endpunkt der Sandbox und dauern höchstens 15 Minuten. DigitalOcean gibt den Ports einer Sandbox keine öffentliche Adresse. Deshalb versiegelt jede Bildschirm-Berechtigung einen `wss:`-Port-Tunnel und sein Token, und der Bildschirm-Proxy des Webservers führt den Bildschirm durch diesen Tunnel, statt den Computer direkt anzuwählen.

## Boat-Backend

Der Boat-Adapter nutzt das offizielle TypeScript-SDK von Boat für Lebenszyklus, Befehle und Dateien. Er erstellt Sandboxen mit `noEnv: true` und setzt sie damit fort. Das ist nötig, wenn ein Dritter den API-Schlüssel liefert. Solange der Computer aktiv ist, frischt er eine Lebensdauer (TTL) von zwei Stunden auf. Die gemeinsame Laufzeit erstellt das Display und die noVNC-Transporte jedes Bots, bereitgestellt über das geschützte Port-Hosting von Boat. Der verschlüsselte Berechtigungs-Proxy für Bildschirme von PaiBot bindet die Regel für Ansehen oder Steuern und hält die Zugangsdaten des Anbieters aus URLs heraus, die der Browser sieht. Beobachtungen und Aktionen zielen auf das zugewiesene Display des Bots.

Stoppen archiviert bei Boat die Maschine, und Fortsetzen verbindet sich wieder mit derselben undurchsichtigen Sandbox-ID. Das Chrome-Profil jedes Bots liegt im übertragbaren Arbeitsbereich und ist in Haltepunkt und Export enthalten. Boat-Zustände, aus denen die API nicht zurückkommt (gelöscht, abgebrochen, Snapshot-Daten abgelaufen oder ein `error`, den Wiederherstellen nicht beheben kann), werden als verschwunden gemeldet. Der Computer wird dann ersetzt und aus seinem letzten Haltepunkt wiederhergestellt.

## Dauerhafte Speicherung

Die Datenbank speichert die Art des Anbieters und eine undurchsichtige `providerRef`. Diese Referenz ist eine Abkürzung, keine dauerhaften Daten. Sie wird nur an dieselbe Anbieterart zurückgegeben. Fehlt eine Maschine oder ändert sich die Anbieterart, wird ein Ersatz erstellt und sein Arbeitsbereich über den anbieterneutralen Vertrag wiederhergestellt.

Der übertragbare Arbeitsbereich des Computers ist die dauerhafte Grenze. E2B nutzt `/home/user/paibot-home`. Docker und lokale Anbieter stellen das entsprechende Zuhause bereit. Auf E2B liegen Browserprofile unter `.browser-profiles` in diesem Arbeitsbereich. PaiBot sichert übertragene Arbeitsbereiche in `AgentHomeStore`: am Ende eines Laufs oder bei seinem Fehlschlag, vor einem ausdrücklichen Stopp und vor dem Ruhezustand bei Leerlauf. Docker bindet das Zuhause, das PaiBot gehört, direkt ein und erhöht nur an diesen Grenzen seine Revisionsmarke. Neue Maschinen oder Ersatzmaschinen importieren vor der Nutzung den zuletzt gespeicherten Arbeitsbereich.

`LocalAgentHomeStore` hält den neuesten Arbeitsbereich unter `DATA_DIR/homes/<computer-home-key>` und die Haltepunkt-Metadaten getrennt unter `DATA_DIR/home-revisions`. Ersatzstände werden vorbereitet, bevor die aktuelle Kopie getauscht wird, und Haltepunkte laufen je Computer nacheinander. Diese Umsetzung speichert nur den neuesten Stand und ist kein unveränderliches Revisionsarchiv. Installationen, die sie nutzen, müssen `DATA_DIR` auf ein dauerhaftes Volume legen, das PaiBot gehört, dieses Volume im Ruhezustand verschlüsseln und es in Sicherungen außerhalb des Hosts aufnehmen.

Mit gesetztem `OBJECT_STORAGE_BUCKET` macht `ObjectAgentHomeStore` einen S3-kompatiblen Bucket oder einen Azure-Blob-Container zur maßgeblichen Quelle und `DATA_DIR/homes` zu einem Zwischenspeicher. Agent-Werkzeuge und Sandbox-Anbieter ändern sich dabei nicht. Jeder Haltepunkt packt das Zuhause in ein Archiv aus Ordnern und normalen Dateien und versiegelt es mit dem Datenschlüssel des Zuhauses (AES-256-GCM-Segmente zu 64 KiB, gebunden an die Speicher-ID und Revision des Zuhauses). Dann lädt er es als `homes/<storage id>/<revision>` hoch, erhöht die Revision in der Zeile des Computers und löscht das vorige Objekt. Lesen, Wiederherstellen und Docker-Starts bringen zuerst den Zwischenspeicher auf die gespeicherte Revision. Der Datenschlüssel ist mit dem Inhaltsschlüssel des Space verpackt und in der Zeile des Computers gespeichert. Löschst du den Computer, sind seine Objekte also nicht mehr lesbar. Der Abgleich im Worker löscht danach Objekte, die keinem Computer gehören. Wiederherstellungen nehmen nur relative Pfade ohne `.`- oder `..`-Segmente an, erstellen nur Ordner und normale Dateien und setzen Grenzen für Größe und Anzahl der Einträge durch. Siehe [Selbst hosten](./self-host-storage.md#home-verzeichnisse-der-bots-im-objektspeicher).

Bevor ein entfernter Arbeitsbereich exportiert wird, beruhigen entfernte Backends die Desktop-Browser. So werden Profil-Datenbanken und Anmeldestatus stimmig kopiert. Haltepunkte von Läufen warten, solange ein anderer Bot eine Ausführungs- oder Steuerungs-Lease hält. Der zuletzt endende Lauf oder der Leerlauf-Job speichert den gemeinsamen Arbeitsbereich. Das Abschalten bei Leerlauf beansprucht den Computer vor dem Export. So kann während des Snapshots kein neuer Bot starten. Alle Sicherungen und Wiederherstellungen des Zuhauses lassen weg: neu erzeugbare Zwischenspeicher (`.cache`, `.npm`, `.pnpm-store`, `.yarn/cache`), Abhängigkeiten (`node_modules`, `.venv`), Python-Bytecode (`__pycache__`), Build-Ausgaben (`.next`, `.turbo`), `*.log`-Dateien und normale Dateien namens `core` oder `core.<digits>` in jeder Tiefe. Ein Ordner wie `packages/core` bleibt. Auch die bestehenden flüchtigen Browser-Zwischenspeicher, Komponenten und Sperren in `.browser-profiles` fallen weg. Der Anmeldestatus bleibt. Weggelassene Ordner werden vor dem Durchlaufen übersprungen und zählen nicht gegen die Speichergrenzen. Beim Speichern werden sie nie von einem laufenden Computer entfernt. Ein Zuhause über der Speichergrenze (standardmäßig 5 GiB; `WORKSPACE_SAVE_MAX_GB`) oder mit einer Million Dateien läuft ungesichert weiter, mit einem Systemhinweis in den Threads der Bots.

Das wegwerfbare Betriebssystem-Image ist kein übertragbarer Festplatten-Snapshot. Systempakete, die außerhalb des Arbeitsbereichs installiert sind, gehen beim Wechsel zu einem anderen Anbieter verloren. Dauerhafte Anpassungen der Maschine sollten als reproduzierbares Image oder Einrichtungsrezept vorliegen. Das macht einen späteren Wechsel des Backends praktikabel, statt anbieterspezifische VM-Snapshots übersetzen zu müssen.

Docker-Computer enthalten `uv` für Python-Kommandozeilenprogramme ohne root. Führe `uv tool install <package>` aus. Die Werkzeug-Umgebungen, Befehls-Shims, verwalteten Python-Versionen und der Zwischenspeicher bleiben im dauerhaften Zuhause. Damit installierst du Python-Kommandozeilenprogramme, keine Systempakete wie `apt`-Abhängigkeiten. Das Image enthält außerdem die `gh`-CLI von GitHub. Bots melden die CLI über den Device Flow an, und gh speichert diese Zugangsdaten im dauerhaften Zuhause. `pdftotext`, `pandoc` und `openpyxl` stehen bereit, um Text aus PDFs, Dokumenten und Tabellen zu ziehen.

## Prüfung

Die [Anleitung zur Agent-Prüfung](./agent-verification.md) beschreibt außerdem einen deterministischen
Nachlauf eines Kontakt-Exports durch das echte Pi, entweder mit einem zustandsbehafteten Fake-Computer oder
mit echtem Docker-Chromium. Er braucht keine Inferenz und ergänzt den Abnahmetest mit Bildverständnis
weiter unten.

Offline-Tests decken ab: Bilder als Werkzeugergebnis, das Auswerten von Aktionen, die Konformität der Anbieter (einschließlich des Page-Browser-Adapters und des Rückfalls auf computer_act), Haltepunkt und Wiederherstellung des Arbeitsbereichs, die Übersetzung der Anbieter-SDKs, die Integration des Lebenszyklus und den echten Boat-Adapter gegen eine Boat-API im Speicher. Sie rufen nie ein Modell oder eine echte Sandbox auf.

Der ausdrückliche Abnahmetest braucht Docker (für ein temporäres Postgres), `E2B_API_KEY`, `OPENROUTER_API_KEY` und die ID eines OpenRouter-Modells mit Bildverständnis:

```bash
COMPUTER_E2E_MODEL=<vision-capable-openrouter-model-id> pnpm test:computer --sandbox e2b
```

Er startet die vollständige API, stellt einen echten E2B-Desktop bereit, liefert eine deterministische Seite in der Sandbox aus und bittet ein echtes Modell, eine Schaltfläche zu beobachten und anzuklicken. Die Schaltfläche erzeugt eine Markierung auf dem Server. Danach muss das Modell Terminal- und Datei-Werkzeuge nutzen, und der Test prüft sowohl die Markierung als auch die aufgezeichneten Werkzeugaufrufe. Zum Schluss zerstört er die Maschine beim Anbieter, startet einen Ersatz über die veraltete Anbieter-Referenz und prüft, dass der externe Haltepunkt die vom Modell erstellte Datei wiederhergestellt hat. Der Befehl ist freiwillig und läuft weder in `pnpm test` noch in der CI, außer du rufst ihn ausdrücklich auf.

### Regressionstest für den Lebenszyklus des Docker-Desktops

Baue das Computer-Image und führe dann `VERIFY_DOCKER_TEAM_SCREENS=1 pnpm exec vitest run infra/sandboxes/supervisor/src/team-desktops.docker.test.ts` aus. Setze `PAIBOT_COMPUTER_IMAGE`, um ein fertig gebautes Image zu wählen. Der Test nutzt einen isolierten Docker-Container ohne Netzwerk und mit falschem Browserzustand. Er prüft parallele Chrome-Desktops, die lokale Test-Websites besuchen, unabhängige Cookies, das Fortbestehen von Profilen nach der Freigabe, den Abbau der Transporte und das Ablehnen alter Token für Ansehen und Steuern nach der Wiederverwendung eines Platzes. Er prüft sowohl die Docker-Überwachung als auch den Befehlsweg, den entfernte Anbieter nutzen. Die normalen Unit-Tests prüfen das Fortbestehen von Profilen, die Zuteilung und die Absicherung der Leases offline ohne Docker.

## Wartung des Computers

Aktualisieren und Wiederherstellen laufen als dauerhafte Hintergrund-Jobs. Eine Reservierung für den
ganzen Computer schließt neue Ausführungs-Leases, Stoppen, Übernahme, Ruhezustand bei Leerlauf und
Änderungen des Computer-Modus aus, während der Vorgang den Arbeitsbereich speichert und ersetzt. Der
Fortschritt wird getrennt von der Bereitstellungs-Absicherung des Computers gespeichert. Web und Electron zeigen
einen Dialog oder eine kompakte Hintergrund-Pille. Mobil gibt es ein natives Sheet. Öffnest du die App erneut,
stellt sie laufende Vorgänge und Fehler aus der API wieder her.

**Aktualisieren** baut ausdrücklich mit dem eingestellten Anbieter und Image neu. `canUpdate` heißt,
dass der Computer diese Aktion unterstützt, nicht dass ein neueres Image gefunden wurde. Der Wechsel des Anbieters
und das Erkennen von Image-Versionen gehören nicht zu dieser Oberfläche. Aktualisierungen sichern
laufende Arbeit vor dem Abbau. Schlägt eine Aktualisierung vor dem Abbau fehl, läuft ein laufender
Computer weiter, sodass **Recover** diese Arbeit noch zuerst sichern kann. **Recover**
stoppt, statt neu zu bauen, wenn es die Arbeit exportiert hat, sie aber nicht speichern oder erfassen kann.
Die Wiederherstellung kann auf den zuletzt gespeicherten Arbeitsbereich zurückfallen. Ihre Fehler-Aktion
warnt deshalb, dass ungespeicherte Arbeit verloren gehen kann.

Der Abgleich veröffentlicht Vorgänge in der Warteschlange erneut, wenn ein Einreihen verpasst wurde. Bereits
beanspruchte Jobs werden nie zerstörend wiederholt. Ein Worker, der zehn Minuten lang keinen Herzschlag mehr sendet,
wird als unterbrochen markiert und bleibt reserviert, weil seine Aufrufe beim Anbieter noch laufen könnten.
Schließt dieser Worker ab, erfasst er das Ergebnis wie gewohnt. Hat er eine Stunde nach der Markierung als
unterbrochen noch nicht abgeschlossen, erfasst der Abgleich den Vorgang als fehlgeschlagen und gibt den Computer frei.
Er nimmt an, dass die Aufrufe beim Anbieter bis dahin beendet sind. Der Abgleich kann nicht wissen, von welchem
Zustand ein unfertiges Speichern oder ein unfertiger Abbau ausging. Ein Computer, dessen Maschine noch angehängt ist,
wird deshalb unter Quarantäne gestellt, wie nach einem Stopp, den der Anbieter nicht bestätigen konnte. Bots können
ihn nicht nutzen, bis **Recover**, **Aktualisieren** oder **Zurücksetzen** ihn ersetzt. Jeder andere Computer, der
mitten im Speichern, Abbauen oder Starten stehen geblieben ist, bekommt einen Fehler. Dann ist **Recover** verfügbar.
Der Fortschritt meldet die tatsächlichen Schritte des Lebenszyklus statt geschätzter Prozentwerte. Dateien im
Arbeitsbereich und Browserprofile sind übertragbar, Systempakete außerhalb des Arbeitsbereichs nicht.
