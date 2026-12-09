<!-- Übersetzt aus docs/external-credentials.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Externe Zugangsdatenanbieter

[English](../external-credentials.md)

Eine Installation kann Website-Logins aus einem Passwortmanager ausfüllen lassen, den die Leute selbst
betreiben. Die Passwörter werden dabei nicht in PaiBot gespeichert. Ein kleines Gateway neben dem
Passwortmanager (der _Anbieter_) beantwortet signierte Anfragen über eine private Adresse. Der Tresor
hält nur einen _Verweis_ auf einen Eintrag des Anbieters. Beim Ausfüllen holt PaiBot die Felder des
Eintrags für genau einen `browser_act`-Aufruf. Vom Wert wird nichts gespeichert, auch nicht für den
Rest des Laufs. Ein Anbieter kann auch die Codes des Authenticators für den Eintrag erzeugen. Den
Schlüssel dafür behält er, er verlässt ihn nie.

Das Modell nutzt denselben Eintrag `list_secrets` und dieselben Schritte `fill_secret` und
`fill_code` wie für jeden gespeicherten Login. `list_secrets` zeigt `source: "provider"`, die
Feldbezeichnungen und `authenticatorCode: true`, wenn der Anbieter die Codes des Logins erzeugt.

## Einschalten

Setze `PAIBOT_CREDENTIAL_PROVIDER_ORIGINS` auf API und Worker. Einträge trennst du mit Kommas oder
Leerzeichen. Jeder Eintrag ist ein Origin (`http://` oder `https://`, ohne Pfad). Mit
`@userId+userId` bindest du ihn optional an bestimmte Personen:

```
PAIBOT_CREDENTIAL_PROVIDER_ORIGINS=http://host.docker.internal:8080@user-id-1
```

Ist die Variable nicht gesetzt oder leer, ist die Funktion verborgen. Personen sehen sie nur, wenn ein
Eintrag sie nennt (oder niemanden nennt). Entfernst du einen Eintrag, hört jedes Ausfüllen darüber
sofort auf.

Lass `MCP_STDIO_ENABLED` auf einer Installation mit Anbieter aus. stdio-MCP-Server laufen neben dem
Worker, und der hält die Kopplungsschlüssel.

Zum Ausprobieren ohne Passwortmanager startest du den Beispiel-Anbieter in
[`examples/credential-provider-gateway`](../../examples/credential-provider-gateway/README.md). Er
liefert Übungs-Logins aus einer Datei.

## Einstellungen

- **Zugangsdatenanbieter → Verbinden**: eine Bezeichnung und einer der erlaubten Origins. Höchstens
  zwei.
- **Koppeln**: erzeugt einen neuen 32-Byte-Schlüssel und zeigt die Kopplungszeichenfolge einmal an
  (`ecp1.<connectionId>.<userId>.<key>`), für den Kopplungsbefehl des Anbieters. Dafür musst du
  kurz vorher deine Identität bestätigt haben.
- **Einträge aktualisieren** liest den Katalog des Anbieters sofort: Titel, Websites,
  Feldbezeichnungen und ob er die Codes des Eintrags erzeugt, nie Werte. Ein Eintrag, dessen
  Feldbezeichnungen sich nur in Groß- und Kleinschreibung unterscheiden, wird ausgelassen. Der Katalog
  wird auch von selbst gelesen (siehe unten).
- **Trennen** vergisst die Verbindung und ihren Katalog. Die Logins, die aus ihrem Katalog entstanden
  sind, verschwinden aus den Tresoren der Person. Führe auch den Entkopplungsbefehl des Anbieters aus.
- **Tresor → Neu → Login aus _Anbieter_**: ein Eintrag aus dem Katalog und eine seiner
  HTTPS-Websites. Daraus entsteht ein Login unter einem Namen deiner Wahl oder für eine andere Website
  des Eintrags. Seine Felder sind die des Eintrags. Sichtbare Felder sind als für den Bot sichtbar
  markiert.
- **Bot settings** **→ Zum Login-Bot machen** (siehe unten).

Diese Änderungen werden als Sicherheitsereignisse aufgezeichnet.

## Logins aus dem Katalog des Anbieters

Jeder Eintrag, den ein gekoppelter Anbieter auflistet, ist ein Login im Tresor, ohne dass ihn jemand
speichert. Was genutzt werden darf, entscheidet die Richtlinie des Anbieters. Wird ein Tresor gelesen
(**Einstellungen → Tresor**, die Einstellungen des Anbieters oder `list_secrets` eines Bots), liest
PaiBot den Katalog jedes gekoppelten Anbieters neu. Das passiert, wenn der letzte Versuch 10 Minuten
oder länger her ist, egal ob er beantwortet wurde. Das Lesen wartet höchstens 3 Sekunden. Eine spätere
Antwort wird übernommen, wenn sie ankommt. Wann und ob ein Anbieter zuletzt gefragt wurde, steht bei
seinem gespeicherten Katalog. So teilen API und Worker diese Angabe, und ein ausgefallener Anbieter
wird nicht bei jedem Lesen gefragt. Die eigene Liste eines Bots fragt einen Anbieter nur, wenn der Bot
ein strikter Login-Bot ist, denn nur auf so einem werden seine Logins ausgefüllt. Der Katalog wird nie
nach Zeitplan gelesen.

Ein Eintrag, auf den kein Login zeigt, bekommt einen Login. Dieser heißt wie der Titel des Eintrags
und füllt auf dessen erster HTTPS-Website aus. Er verschwindet, wenn sein Eintrag oder seine
Verbindung verschwindet. Ein Login, den die Person gespeichert, umbenannt oder mit einer Notiz versehen
hat, behält Namen, Website und Notiz. Er bleibt auch, wenn sein Eintrag verschwindet. Dann schlägt
das Ausfüllen sicher fehl. Felder und Code jedes Logins folgen dem Katalog. Bei einer Änderung bekommen
die offenen Tresor-Ansichten der Person ein Signal ohne Inhalt und lesen den Tresor neu.

Ein Tresor wird nur abgeglichen, wenn seit dem letzten Abgleich ein Katalog neu gespeichert oder eine
Verbindung hinzugefügt oder entfernt wurde. Ein Lesen, das ihn auf dem gleichen Stand findet, öffnet
keinen seiner Logins. Woraus jeder Tresor zuletzt abgeglichen wurde, steht in einer weiteren
verschlüsselten Zeile auf Kontoebene neben den Katalogen (siehe [Speicherung](#speicherung)). Dafür
braucht es keine eigene Spalte.

## Wann ein Login des Anbieters ausgefüllt wird

Vor der Prüfung des Aufrufs und noch einmal beim Ausfüllen muss alles hier gelten:

1. Die Verbindung des Logins gehört der Person des Laufs, ist gekoppelt und für sie noch erlaubt.
2. Die Person hat den Lauf selbst gestartet, so wie Freigaben das zählen: ihre Nachricht, ihre
   Nachfrage, das Ende ihres Anrufs oder ein Lauf einer ihrer gespeicherten Routinen. Wie beim
   persönlichen Kalender zählt ein Routinenlauf nur zusammen mit der gespeicherten Routine, für die
   er lief. Läufe aus Kanälen, Team-Chat, E-Mail, anderen Bots, Webhooks, Helfern und Gruppenchats
   füllen nie aus.
3. Der Space wird nicht mit anderen Personen geteilt.
4. Der Bot ist jetzt ein strikter Login-Bot, und dieser Lauf bietet keines der Werkzeuge an, die ein
   Login-Bot ausgeschaltet hat.
5. Nichts von außerhalb der eigenen Websites des Logins ist in den Lauf gelangt. Dazu zählen:
   - keine Nachricht von jemand anderem;
   - keine Änderung, die der Auslöser einer Routine gelesen hat (ein MCP-Ereignis, eine geänderte
     Seite);
   - kein Werkzeugergebnis aus einem früheren Zug, das der Lauf aus seinem Thread wieder abspielt.
     Die Regel startet so einen Lauf als einen, der fremde Inhalte gelesen hat. Wieder abgespielte
     Ergebnisse sagen nicht, von welcher Website sie kamen. Deshalb zählt jedes davon, auch die Seiten
     einer Anmeldung selbst;
   - keine Seite, die die Seiten-Werkzeuge auf einer anderen Website gelesen haben oder auf einer, die
     der Lauf nie gesehen hat (ein fehlgeschlagener Schritt kann einen Dialog der offen gebliebenen
     Seite zeigen);
   - kein Ergebnis eines Werkzeugs, das fremden Text liest (ein Lesen über einen Connector oder MCP,
     etwa Chatverlauf, eine abgerufene oder gesuchte Seite, E-Mail, Dateien, der Bildschirm, ein
     anderer Bot);
   - kein Lesen früherer Nachrichten mit `read_history` oder `search_history`. Diese liefern, was ein
     Wiederabspielen liefern würde, und reichen über ein geleertes Gespräch hinaus;
   - nichts, was ein Werkzeug selbst als fremden Inhalt markiert, etwa abgerufene Erinnerungen, eine
     Reflexion oder Quelle und Titel einer gespeicherten Seite. Diese kann ein früherer Lauf von einer
     anderen Website befüllt haben.

   Seiten, die die Seiten-Werkzeuge auf der Website des Logins oder einer seiner anderen Websites
   gelesen haben, zählen nicht. Jede Anmeldung liest ja die Website, bei der sie sich anmeldet. Auch
   ein `find_tool`-Aufruf zählt nicht, der nur eingebaute Werkzeuge gefunden hat, genau so, wie der
   Lauf sie anbietet. Einer, der etwas anderes gefunden hat (ein Werkzeug eines Connectors oder
   MCP-Servers, einen bezahlten Dienst, eine App zum Verbinden), zählt. Von welchen Websites jedes
   Lesen einer Seite kam, welche `find_tool`-Aufrufe nur eingebaute Werkzeuge gefunden haben und ob
   ein Werkzeug fremden Inhalt markiert hat, wird beim pausierten Zug des Laufs gespeichert. So weiß
   es auch ein freigegebener Aufruf, der später weiterläuft. Ein Aufruf mit unbekannten Ergebnissen
   zählt als fremder Inhalt. Ein Aufruf, der vor dem Ausführen abgelehnt wurde, hat nichts gelesen.
   Ist einmal fremder Inhalt in den Lauf gelangt, wird jedes Ausfüllen abgelehnt. Der Bot soll die
   Person dann bitten, sich mit `request_takeover` selbst anzumelden, oder das Gespräch zu leeren und
   die Anfrage neu zu senden. Ein neuer Lauf im selben Thread würde das Gelesene wieder abspielen. Ein
   Bot, der kein strikter Login-Bot ist, bekommt stattdessen genau das gesagt, denn Leeren würde ihm
   nicht helfen.
6. Der gespeicherte Zustand des Bots hat in diesem Lauf das Modell nicht erreicht: sein dauerhaftes
   Gedächtnis, sein Notizblock, abgerufene Erinnerungen, seine Aufgabentafel, gespeicherte Skills
   oder eine verdichtete Zusammenfassung des früheren Verlaufs. Das gilt, egal ob sie mit dem Lauf
   geladen oder mit `scratchpad_list`, `skill_read` oder `task_catalog` gelesen wurden. Frühere Läufe
   können sie aus fremden Inhalten geschrieben haben, und das sieht man ihnen nicht mehr an. Ein
   Login-Bot, der Logins eines Anbieters ausfüllt, behält nichts davon.

Ein Login des Anbieters verlangt keine eigene Freigabe. Der Aufruf wird wie jeder andere
`browser_act`-Aufruf geprüft. Ein Aufruf füllt einen Login des Anbieters aus. Ein Aufruf, der sich
anmeldet und zugleich einen Kauf abschließt oder eine gespeicherte Karte eintippt, wird abgelehnt.

`fill_code` mit einem Login des Anbieters fragt den Anbieter unter denselben Prüfungen nach dem
aktuellen Code. Ein Login, dessen Anbieter keine Codes erzeugt, wird vor der Prüfung abgelehnt. Ein
Code nach seinem `validUntil` wird nicht eingetippt. Fragt eine Website immer wieder nach Codes, hören
die Codes auf, wie bei einem gespeicherten Schlüssel.

Die Werte eines Logins des Anbieters sind nur in dem Lauf vor dem Modell verborgen, der sie
ausgefüllt hat. PaiBot behält keine Kopie, ein späterer Lauf kann sie also nicht erkennen. Fülle nur
Felder aus, die eine Website nach der Anmeldung nicht wieder anzeigt.

Bei jedem Fehler wird nichts eingetippt. Der Aufruf meldet „This login could not be loaded from its
provider“, und der Bot soll die Person bitten, sich mit `request_takeover` selbst anzumelden. Die
Felder des Anbieters müssen genau die gespeicherten Bezeichnungen tragen (mit Groß- und
Kleinschreibung) und dieselben Verborgen-Markierungen.

Jedes Ausfüllen ist ein Sicherheitsereignis `credential.revealed` mit
`kind: credential_provider_fill` (oder `credential_provider_code`), dem Lauf, Bot, der Verbindung und
Website und dem Ergebnis `provided`. Der Wert ging also an den Seiten-Browser, der ihn nur auf der
Seite der gespeicherten Website eintippt. Jede Ablehnung, vor der Prüfung oder beim Ausfüllen, ist im
Prüfprotokoll ein abgelehnter `browser_act`-Aufruf. Dabei stehen die Stufe, die Verbindung, die
Website und ein Grund wie `credential_provider_not_owner_started`, `_shared_space`,
`_outside_content`, `_not_strict`, `_not_connected`, `_with_purchase`, `_no_code` oder die Ablehnung
des Anbieters. Nie ein Wert.

## Strikte Login-Bots

Der Wert wird in den Browser auf dem Computer des Bots eingetippt. Dieser Browser, die Shell-Befehle
des Bots (auch Hintergrundprozesse und Dateien früherer Läufe), andere Bots auf demselben
Team-Computer und der Shell-Tab des Computers laufen alle als derselbe Linux-Nutzer. Sie können das
ausgefüllte Feld oder das gesendete Formular über den Debugging-Port des Browsers, den Bildschirm oder
die Dateien des Browsers lesen. Was ein Zugangsdatenanbieter ausfüllt, ist darum nicht geheim vor
einem Bot, der auf seinem Computer Code ausführen kann.

**Zum Login-Bot machen** grenzt das in einem Schritt ein. Dafür braucht es den eigenen privaten
Computer des Bots, den dieser Server selbst betreibt (andere Computer-Anbieter folgen, sobald belegt
ist, dass das Löschen eines Home-Verzeichnisses dort nichts zurücklässt), und einen Space, den sonst
niemand nutzt. Außerdem muss der Bot untätig sein. Die Einstiegsfrage eines neuen Bots darf noch auf
ihre Antwort warten: Ihr werden nur `ask_user` und `update_bot` angeboten, und die Antwort startet sie
mit den Bot-Einstellungen von diesem Zeitpunkt neu. Der Schritt schaltet jedes Werkzeug aus, das Code
ausführt, Dateien schreibt oder einen Bildschirm zeigt (`shell`, `write_file`, `render_plot`,
`computer_act`, `computer_observe`, `launch_app`, `open_path`, `user_computer_*`, `skill_create`,
`skill_update`, `add_mcp_server`, `run_subagent`, `generate_image`, `generate_video`). Er zerstört
den Computer, löscht sein Home-Verzeichnis, startet ihn mit leerem Home neu und hält fest, welcher
Computer und welches Home es war. Startet der Computer danach nicht wieder, sind seine Dateien schon
gelöscht und seine Werkzeuge aus. Er ist dann aber kein Login-Bot, bis du es erneut versuchst. Ein
Ausfüllen wird abgelehnt, sobald der Bot auf einem anderen Computer ist, andere Werkzeuge
ausgeschaltet sind, eines dieser Werkzeuge seitdem auf ihm lief oder sein Home eines ist, das vor dem
Login-Bot gespeichert wurde (vor dem Löschen des Home). Mach ihn erneut zum Login-Bot, um
weiterzumachen.

Schaltest du ein Werkzeug wieder ein und wieder aus, ohne es zu nutzen, bleibt der Bot ein Login-Bot.
Die ausgeschalteten Werkzeuge sind dieselben, und keines lief. Ein Lauf, der damit Code ausgeführt
oder Dateien geschrieben hat, während es an war, beendet den Login-Bot. Das gilt auch für den Lauf
eines Helfers, denn die Läufe eines Helfers sind die des Bots. Ein Blick auf den Bildschirm mit
`computer_observe` hinterlässt nichts auf dem Computer und beendet ihn deshalb nicht.

Stoppen, Schlafen und Neustarten des Computers lassen ihn einen Login-Bot bleiben. Das gilt auch für
Zurücksetzen, Wiederherstellen und ein Image-Update. Jedes davon behält oder stellt nur das Home
wieder her, das seit dem Leeren gespeichert wurde. Darin hat nichts geschrieben, was Code ausführt.

Ein Login-Bot ändert nicht, wer die angemeldete Sitzung des Browsers danach nutzen kann. Die eigene,
direkte Nutzung des Computers durch die Person (den Bildschirm übernehmen, der Shell-Tab, Dateien
hochladen) wird nicht verhindert. Sie hinterlässt auch keinen bleibenden Eintrag, den ein Ausfüllen
prüfen könnte. In einem Space, den sonst niemand nutzt, ist diese Person die Eigentümerin des Logins.

## Protokoll (`ecp1`)

Beide Seiten teilen einen 32-Byte-Schlüssel `K`. HKDF-SHA256 leitet daraus `Kreq` (info `ecp1 req`)
und `Kres` (`ecp1 res`) mit leerem Salt ab, dazu je Anfrage ein `Kenc` (`ecp1 enc`). Dessen Salt
sind die 16 Rohbytes der Nonce der Anfrage.

Anfragen tragen `X-Ecp-Connection`, `X-Ecp-Ts` (Unix-Millisekunden), `X-Ecp-Nonce` (16 zufällige
Bytes, base64url ohne Auffüllung) und
`X-Ecp-Sig = hex(HMAC-SHA256(Kreq, "req\n" METHOD "\n" PATH "\n" TS "\n" NONCE "\n" hex(SHA-256(body))))`.

Eine Antwort `200` wird nur angenommen, wenn
`X-Ecp-Sig = hex(HMAC-SHA256(Kres, "res\n" NONCE "\n" STATUS "\n" hex(SHA-256(body))))` stimmt und
ihr JSON `v: 1`, die Verbindung, die Person, die Nonce und `status: "ok"` wiederholt. Ihr `payload`
ist `base64url(IV ‖ AES-256-GCM(Kenc, JSON) ‖ tag)` mit einem zufälligen 12-Byte-IV und
`AAD = kind "\n" connectionId "\n" itemId "\n" origin "\n" nonce`. Dabei ist `kind` gleich `catalog`
(mit leerem Eintrag und Origin), `fill` oder `code`. Alles andere ist ein Fehler, auch jede Antwort
außer 200. Der Client folgt keinen Weiterleitungen, liest höchstens 64 KB und wartet höchstens 10
Sekunden.

- `GET /v1/catalog`: Payload
  `{"items":[{"id","title","urls","fields":[{"label","hidden"}],"revision","code"?}]}`, mit
  `code: true`, wenn der Anbieter die Authenticator-Codes des Eintrags erzeugt. Höchstens 500
  Einträge, und die Antwort muss in die 64 KB passen. Ein Anbieter mit mehr Einträgen listet nur die,
  die hineinpassen. Eine Eintrags-ID ist für den Client undurchsichtig: 1 bis 128 Buchstaben, Ziffern,
  `_` oder `-`, in der Form des Anbieters.
- `POST /v1/fill` mit `{"requestId","userId","botId","runId","itemId","origin"}`: Payload
  `{"fields":[{"label","value","hidden"}],"itemId","origin","requestId"}`. Der Client tippt nichts
  ein, außer Eintrag, Website und Anfrage stimmen überein und Bezeichnungen und Verborgen-Markierungen
  sind genau die des gespeicherten Logins.
- `POST /v1/code` mit demselben Body: Payload `{"code","validUntil","itemId","origin","requestId"}`,
  ein Code mit 6 bis 8 Ziffern und die Unix-Zeit in Millisekunden, ab der er nicht mehr gilt. Der
  Client tippt nichts ein, außer Eintrag, Website und Anfrage stimmen überein und der Code gilt noch.

Testvektoren: `packages/adapters/src/credential-providers/ecp1-vectors.json`.

## Speicherung

Es gibt keine eigene Tabelle. Verbindungen (`credential-provider:<id>`, mit dem Schlüssel), Kataloge
(die Einträge, die der Anbieter zuletzt gelistet hat, wann er zuletzt geantwortet hat und wann er
zuletzt gefragt wurde), Einträge zu strikten Login-Bots und woraus jeder Tresor zuletzt abgeglichen
wurde, sind verschlüsselte Zeilen auf Kontoebene in `secrets`. Ein Login des Anbieters ist ein Login
in `vault_credentials`, dessen verschlüsselter Wert `{"external":{...}}` ist: die Verbindung, die
Eintrags-ID, die Feldbezeichnungen, ob der Anbieter seine Codes erzeugt und ob er aus dem Katalog
entstand. Beim Anzeigen zeigt er keine Felder, und der Tresor-Editor kann ihn nicht durch eingetippte
Werte ersetzen.
