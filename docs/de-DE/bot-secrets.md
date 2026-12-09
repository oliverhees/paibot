<!-- Übersetzt aus docs/bot-secrets.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Wiederverwendbare Zugangsdaten

[English](../bot-secrets.md)

Bitte einen Bot, eine API mit einem Schlüssel oder Passwort zu verbinden. Er ruft `request_secret` mit einem Referenznamen und einem HTTPS-Ursprung des Dienstes auf. Die geschützte Karte zeigt diesen Ursprung, bevor du speicherst. Web, Electron und Handy nutzen dasselbe Backend. Der Wert wird aus dem Eingabefeld gelöscht, sobald das Absenden beginnt. In Nachrichten, Ereignissen und der Eingabe an das Modell taucht er nicht auf.

Der Bot kann zum Beispiel Folgendes anfordern:

```json
{
  "label": "API key",
  "purpose": "api_key",
  "credential": {
    "name": "example_api",
    "origin": "https://api.example.test",
    "auth": { "type": "bearer" }
  }
}
```

Der Wert liegt verschlüsselt in der Postgres-Tabelle `vault_credentials`. Sobald `content-encryption migrate` seinem Tresor einen Schlüssel gegeben hat, steht er unter den Schlüsseln der [Inhaltsverschlüsselung](./content-encryption.md#so-funktioniert-es) (AES-256-GCM, gebunden an den Eintrag, seinen Besitzer und seinen Tresor). `migrate` überträgt vorhandene Einträge, und spätere Speicherungen nutzen den Schlüssel, solange die Inhaltsverschlüsselung an ist. Speicherungen, bevor der Tresor einen Schlüssel hat, oder bei ausgeschalteter Inhaltsverschlüsselung nutzen den `ENCRYPTION_KEY` der Installation (AES-256-GCM mit an den Datensatz gebundener Authentifizierung). Mit Infisical gehen neue Speicherungen an Infisical.

Nur die Person, der der Lauf gehört, kann wiederverwendbare Zugangsdaten eingeben. Sie gehören dieser Person und bleiben für spätere Läufe erhalten. Standardmäßig liegen sie im Kontotresor der Person, den jeder Space nutzt. Ein Space, in dem die Person eigene Zugangsdaten führt, hat einen eigenen Tresor. Er ist anfangs leer, die Zugangsdaten müssen dort also neu gespeichert werden, und kein anderer Space kann ihn lesen. Die Zugangsdaten werden gelöscht, wenn ihr Besitzer gelöscht wird. Der eigene Tresor eines Spaces wird mit seinem Space gelöscht. Namen, Ziele und die Konfiguration der Authentifizierung sind Metadaten. `list_secrets` gibt diese Felder ohne Werte zurück. Ein gehosteter Dienst für Zugangsdaten oder ein fertiger Connector ist nicht nötig.

Der Bot nutzt `secret_request`, damit das Backend die Zugangsdaten entschlüsselt und einsetzt:

```json
{
  "name": "example_api",
  "url": "https://api.example.test/v1/items",
  "method": "GET"
}
```

Als Authentifizierung gibt es Bearer-Tokens, einen benannten Header (`{"type":"header","name":"X-Api-Key"}`) und Basic-Authentifizierung (`{"type":"basic","username":"api-user"}`). Bei Basic ist der geschützte Wert das Passwort. Anfragen können JSON, Formulardaten oder reinen Text senden. Der gespeicherte Ursprung muss genau passen, auch beim Port. Weiterleitungen und unsichere Netzwerkziele lehnt die gemeinsame Regel für entfernte Anfragen ab. Anfragen folgen den bestehenden Freigaberegeln für Aktionen. Sie haben eine Frist von 30 Sekunden und eine Grenze von 1 MB für die Antwort. Zurück kommen höchstens 20.000 Zeichen bereinigter Antwortinhalt, ohne Antwort-Header.

Selbst gehostete Installationen können `PAIBOT_SECRETS_ALLOW_PRIVATE_HTTP=1` setzen. Dann sind auch einfache `http://`-Ursprünge auf privaten oder Loopback-Adressen erlaubt (zum Beispiel `http://nas.local:8123` oder `http://localhost:3000`). Ab Werk ist das aus. Zugangsdaten gehen auf diesem Weg unverschlüsselt über die Leitung: Alles in diesem Netz und jeder lokale Dienst auf diesem Port kann sie lesen. Schalte es nur in einem Netz ein, dem du vertraust. Link-lokale Adressen und Cloud-Metadaten-Adressen bleiben gesperrt, und öffentliche Ursprünge brauchen weiter HTTPS.

Ein `https://`-Ursprung, dessen Name auf eine private Adresse zeigt, etwa ein Dienst im eigenen Netz hinter deinem eigenen DNS, braucht diese Einstellung nicht. Er wird abgelehnt, solange API und Worker nicht `MCP_ALLOW_PRIVATE_ENDPOINT=true` setzen. Das ist die Einstellung für die ganze Installation, die auch MCP-Servern und Connectors den Zugriff auf private Hosts erlaubt. Link-lokale Adressen und Cloud-Metadaten-Adressen bleiben auch damit gesperrt, ebenso ein Name, der zugleich auf öffentliche und private Adressen zeigt.

Ruft der Bot `request_secret` erneut mit demselben Namen und derselben Konfiguration auf, bekommt er die gespeicherte Referenz zurück. Mit `"replace": true` erscheint eine neue geschützte Karte, und der Wert wird ersetzt. `forget_secret` mit `{"name":"example_api"}` entfernt den gespeicherten Wert und verhindert jede weitere Nutzung. Eine schon begonnene Anfrage kann noch zu Ende laufen. Entferne Zugangsdaten, bevor du ihren Ursprung oder ihre Authentifizierung änderst. Ein Tresor fasst bis zu 1.000 Einträge, jeder Wert höchstens 16.384 Zeichen.

Das Modell hat kein Werkzeug, um diese Werte zu lesen. Das Backend entfernt direkte und gängige kodierte Wiederholungen aus API-Antworten. Der freigegebene Dienst bekommt die Zugangsdaten trotzdem. Gegen einen bösartigen Dienst, der sie absichtlich umformt, hilft das Bereinigen nicht. Wähle einen Dienst, dem du vertraust, und nutze Zugangsdaten mit passend engen Rechten.

Diese Grenze gilt für authentifizierte HTTP-Anfragen. Würde man Zugangsdaten einer Website in einen von der KI gesteuerten Shell-Befehl, eine Datei oder eine beliebige Umgebungsvariable einsetzen, könnten diese Befehle sie lesen. Deshalb gibt es diese Wege nicht. Einen Wert, den du bewusst in der Shell des Bots haben willst, speicherst du als Befehlsvariable (siehe unten). APIs, die signierte Anfragen, OAuth-Erneuerung, mehrere Zugangsdaten oder eigene Protokolle brauchen, sollten einen Connector-Adapter nutzen. Bestehende `request_secret`-Aufrufe mit einer `connectionId` behalten ihren Ablauf mit einem einmal gültigen Connector-Code.

## Befehlsvariablen

Gehört ein Wert in die Shell des Bots und nicht in einen HTTP-Header, speichere ihn als Befehls-Zugangsdaten. Der Bot ruft `request_secret` mit `"auth": {"type":"command"}` und ohne Ursprung auf:

```json
{
  "label": "NetBird setup key",
  "purpose": "api_key",
  "credential": {
    "name": "netbird-setup-key",
    "auth": { "type": "command" }
  }
}
```

Der Name wird für die Shell-Befehle dieses Bots als Umgebungsvariable exportiert: in Großbuchstaben, Bindestriche werden zu Unterstrichen. Aus `netbird-setup-key` wird also `$NETBIRD_SETUP_KEY`. Die Umgebung wird vor jedem Befehl neu geladen. Eine Variable, die mitten im Lauf hinzukommt, ersetzt oder entfernt wird, gilt also ab dem nächsten Befehl.

Eine Befehlsvariable überschreibt eine Space-Variable mit demselben Namen. Das ist gewollt und liegt in der Hand des Besitzers: Du entscheidest, in welcher Umgebung die Befehle eines Bots laufen. Ein Wert pro Bot ist die engere Wahl und gewinnt deshalb gegen den Wert für den ganzen Space, den er verdeckt. Willst du den Wert des Spaces, entferne die Space-Variable oder benenne die Befehlsvariable um.

Lässt sich eine gespeicherte Befehlsvariable eines Bots nicht laden, ist diese Variable für den Befehl nicht gesetzt, auch wenn es eine Space-Variable mit demselben Namen gibt. Andere Variablen bleiben verfügbar. Weder ein Wert noch ein Ladefehler wird sichtbar.

Eine Befehlsvariable wird in der Befehlsausgabe unkenntlich gemacht, als Klartext, in Base64 und URL-kodiert. Sie lässt sich nicht mit `secret_request` und nicht zum Ausfüllen einer Anmeldung mit `browser_act` nutzen. Reserviert sind Namen, die ändern, wie eine Shell oder eine gängige Laufzeit startet, welchen TLS-Zertifikaten vertraut wird oder welche Hilfsprogramme git oder ssh ausführen. Ebenso reserviert sind Namen, die mit `LD_`, `DYLD_`, `PAIBOT_`, `GIT_CONFIG_` oder `NPM_CONFIG_` beginnen. Die Liste ist nicht vollständig, sie deckt die bekannten Variablen ab. Wer einen reservierten Namen speichern will, bekommt eine Ablehnung mit Grund.

**Die Shell des Bots liest diesen Wert.** Eine Befehlsvariable ist eine Hilfe für den Bot, keine Grenze gegen ihn. Der Shell-Befehl, den der Bot ausführt, und der Code, den dieser Befehl startet, können den Wert ausgeben, kodieren oder verschicken. Das Unkenntlichmachen verhindert nur, dass er in einem Ergebnis steht, das das Modell liest. Es hält einen berechtigten Bot oder etwas, das der Bot ausführt, nicht davon ab, ihn zu nutzen. Vor dem Bot, dem du die Zugangsdaten gegeben hast, bleibt nichts geheim. Behandle eine Befehlsvariable also als mit diesem Bot geteilt. Speichere nur Werte, die er auch unbeaufsichtigt nutzen dürfte, mit genau den Rechten, die er braucht.

Befehlsvariablen verwaltest du im selben Tresor wie andere wiederverwendbare Zugangsdaten. Öffne die gespeicherte Variable im Tresor, um den genauen Namen ihrer Umgebungsvariable zu sehen.

Jede Variable, mit der ein Befehl gesendet wird, zählt als Nutzung (`credential.used` im [Audit-Log](./self-host-audit-log.md)) und steht in der Aktivität ihres Eintrags. Das passiert einmal pro Variable, wenn ein Lauf startet oder fortgesetzt wird, egal wie viele Befehle der Lauf danach ausführt. Dazu kommt einmal pro Variable für jede Prüfung einer [Routine](./routines.md#wenn-sich-etwas-ändert), die einen Befehl beobachtet. Der Eintrag enthält nie den Wert und keine Website, denn eine Shell ist keine. Ein abgelehnter Befehl oder einer, der den Computer nie erreicht, ist keine Nutzung. Auch nicht, wenn ein Lauf beim Start die Variablen liest, um sie in seiner Ausgabe zu verbergen. Eine Variable, die ein Bot nicht nutzen darf (siehe „Den Tresor verwalten“), wird weder an seine Befehle exportiert noch erfasst.

## Gespeicherte Website-Anmeldungen

Soll sich ein Bot selbst auf einer Website anmelden, bitte ihn, die Anmeldung zu speichern. Er ruft `request_secret` mit `"auth": {"type": "login"}` auf, mit dem Ursprung der Anmeldeseite und den Bezeichnungen der Werte, mit denen sich die Website anmeldet:

```json
{
  "label": "Example sign-in",
  "purpose": "password",
  "credential": {
    "name": "example_login",
    "origin": "https://login.example.test",
    "auth": { "type": "login" }
  },
  "fields": ["ID number", "Phone number"]
}
```

Ohne `fields` fragt die Karte wie bei jeder Anmeldung nach einem Benutzernamen, der sichtbar beginnt, und einem Passwort, das verborgen beginnt. Eine Anmeldung hat 1 bis 8 Felder, jedes mit eigener Bezeichnung. Die Karte fragt pro Feld nach einem Wert. Ein Feld, das der Bot benennt, beginnt nur dann sichtbar, wenn jedes Wort seiner Bezeichnung ein Kennungswort (ID, phone, email, account, username) oder ein einfaches Füllwort (number, name, address, last, digits) ist, auf Englisch oder Hebräisch, etwa „ID number“ oder „Phone number“. Jedes andere Wort, etwa ein Passwort, eine PIN oder ein Code, oder ein Tippfehler, lässt es verborgen. Das gilt auch für jede Bezeichnung, die nicht erkannt wird. Vor dem Speichern kannst du jedes Feld zwischen verborgen und sichtbar umschalten, und was du speicherst, gilt. Der Bot benennt die Felder, kann aber keine Sichtbarkeit mitschicken. Er beeinflusst also nur die Bezeichnung, und der Server nimmt nur eine Antwort mit genau den Feldern an, nach denen die Karte gefragt hat. Alle Werte werden so verschlüsselt gespeichert wie andere wiederverwendbare Zugangsdaten.

Die Karte hat außerdem einen Schalter **Im Tresor speichern**. Er ist standardmäßig an, und nur du kannst ihn ausschalten. Ist er aus, bleibt die Anmeldung verschlüsselt nur für den Lauf erhalten, der danach gefragt hat, und kommt nie in einen Tresor. Nur dieser Lauf kann sie ausfüllen, auf der HTTPS-Website der Karte. Sie wird wie eine gespeicherte Anmeldung in der Werkzeugausgabe verborgen. Sie wird gelöscht, wenn der Lauf endet, egal wie. Ein späterer Lauf muss also neu fragen. Die Cookies der Website bleiben, der Bot ist also vielleicht noch angemeldet.

Zum Anmelden füllt der Bot Felder aus, die er mit `browser_snapshot` gefunden hat, und benennt jedes mit seiner Bezeichnung:

```json
{
  "actions": [
    { "kind": "fill_secret", "ref": "e3", "secret": "example_login", "field": "ID number" },
    { "kind": "fill_secret", "ref": "e4", "secret": "example_login", "field": "Phone number" },
    { "kind": "click", "ref": "e5" }
  ]
}
```

`"username"` und `"password"` benennen außerdem das erste sichtbare und das erste verborgene Feld einer Anmeldung. So kann ein Bot eine in den Einstellungen gespeicherte Anmeldung ausfüllen, ohne ihre Bezeichnungen zu kennen.

Das Backend entschlüsselt den Wert. Der Seitenbrowser tippt ihn nur, wenn die Seite in diesem Moment noch auf dem Ursprung ist, für den das Ausfüllen gesendet wurde. Das ist der gespeicherte Ursprung oder eine der weiteren Websites, die der Besitzer hinzugefügt hat (siehe unten). Eine Anmeldung lässt sich also nicht in eine andere Website oder eine weitergeleitete Seite tippen. Der Ursprung muss HTTPS sein: `PAIBOT_SECRETS_ALLOW_PRIVATE_HTTP` gilt nicht für Website-Anmeldungen. Ein verborgenes Feld geht nur in ein Passwortfeld, ein sichtbares Feld nur in ein Text-, E-Mail- oder Telefonfeld. Ein sichtbares Feld kann auf der Seite und in Screenshots erscheinen. Die Schaltfläche „Passwort anzeigen“ einer Website funktioniert normal. Wird ein verborgener Wert damit aufgedeckt, kann er in Screenshots sichtbar werden. Die Werte gehen über stdin an den Computer, nicht über Befehlszeilenargumente. Snapshots melden nie den Wert eines Feldes, das eine gespeicherte Anmeldung enthält.

In jedem Lauf, nicht nur in dem, der ausgefüllt hat, werden Werkzeugergebnisse wie Seitenergebnisse, Befehlsausgaben und gelesene Dateien bereinigt. Entfernt werden die verborgenen Felder jeder gespeicherten Anmeldung als Klartext, URL-kodiert, formularkodiert und in Base64. Verborgene Werte unter 6 Zeichen werden nur in dem Lauf entfernt, der sie ausfüllt. In dem Lauf, der eine Anmeldung ausfüllt, werden aus Seitenergebnissen auch ihre sichtbaren Felder ab 6 Zeichen entfernt. Das deckt Websites ab, die sie im Seitentext wiederholen. Kürzere sichtbare Werte werden nicht entfernt, weil das Bereinigen jedes Vorkommen ersetzt. Spätere Läufe lassen sichtbare Felder lesbar, denn eines ist oft die eigene E-Mail-Adresse der Person.

Gespeicherte Anmeldungen gehören dir, nicht einem einzelnen Bot. In einem Space, den nur du nutzt, bereinigt deshalb jeder Lauf auf seinem Team-Computer jede Anmeldung im Tresor dieses Spaces, egal welcher Bot sie ausgefüllt hat und welche Bots sie nutzen dürfen. In einem [geteilten Space](./spaces.md#einen-space-teilen) bereinigen die Läufe anderer Mitglieder nur ihre eigenen Anmeldungen. Melde dich dort also von einem privaten Computer aus an. Jeder Lauf liest den Tresor beim Start. Ein schon laufender Lauf eines anderen Bots bereinigt also keine Anmeldung, die nach seinem Start gespeichert oder geändert wurde. Eine Anmeldung, die ohne Speichern behalten wird, wird nur in ihrem eigenen Lauf bereinigt. Auf jedem Computer bereinigen spätere Läufe die alten Werte einer Anmeldung nicht mehr, sobald sie geändert oder entfernt wurde. Dasselbe gilt für die Anmeldungen in einem Tresor, den der Space nicht mehr nutzt.

Das Bereinigen verbirgt Text, keine Sitzungen. Die anderen Bots auf einem Team-Computer können die Websites nutzen, bei denen ein Bot angemeldet ist. Nimm deshalb einen privaten Computer für einen Bot, dessen Anmeldungen die anderen nicht nutzen dürfen. Eine Anmeldung lässt sich nicht mit `secret_request` nutzen. Steht die Anmeldung nicht auf **Erst fragen** (siehe „Den Tresor verwalten“), braucht das Ausfüllen keine Freigabe. Das Speichern der Anmeldung ist die Freigabe, und sie ist an ihre Website gebunden und an die weiteren Websites, die ihr Besitzer für sie hinzufügt. Mit `forget_secret` entfernst du sie.

<!-- nicht geprüft: Bild fehlt (bot-secrets-login-also-on), braucht einen gespeicherten Website-Login -->

Eine Anmeldung kann auch auf bis zu 10 weiteren genauen HTTPS-Ursprüngen ausgefüllt werden, etwa `https://www.example.test` für eine Anmeldung, die auf `https://login.example.test` gespeichert ist. Nur der Besitzer legt sie fest, unter **Auch auf** beim Bearbeiten der Anmeldung in den Einstellungen. Ein Bot kann keinen hinzufügen, und ein Platzhalter wie `https://*.example.test` wird abgelehnt. Das Backend schickt dem Seitenbrowser den einen Ursprung, aus dem eigenen und den weiteren der Anmeldung, auf dem die Seite zuletzt gemeldet wurde. So bleibt die Prüfung des Seitenbrowsers gleich, und ein älteres Computer-Image braucht keine Änderung. Eine Seite, die auf einen anderen Ursprung, einen ähnlich aussehenden Host oder einfaches HTTP gewechselt ist, wird abgelehnt.

`request_secret` findet eine Anmeldung für jeden ihrer Ursprünge, nach Name oder nach Website, und lässt sie auf ihrer eigenen Website gespeichert. Nach Website nimmt es die eine Anmeldung, die auf dieser Website gespeichert ist. Gibt es keine, nimmt es die eine Anmeldung, die auch auf dieser Website gilt. Ist die Seite auf eine andere Website der Anmeldung gewechselt, ohne dass der Lauf es gesehen hat, wird das Ausfüllen abgelehnt. Der Bot erfährt dann, dass er die gespeicherte Website öffnen und neu ausfüllen soll. Das Ausfüllen richtet sich nach der Seite, die der Lauf zuletzt gesehen hat. Nach einem Snapshot füllt er also auf der aktuellen Website der Seite aus.

Weitere Websites gelten für die Seite selbst, nicht für Frames. Ein Anmeldeformular in einem Frame wird nur ausgefüllt, wenn der Frame auf der eigenen Website der Anmeldung ist und die umgebende Seite keine ihrer weiteren Websites ist. Speichere die Anmeldung für einen Anmelde-Frame also für die Website des Frames und füge die umgebende Seite nicht hinzu.

Ein Bot kann nur darum bitten, eine Anmeldung auf eine andere Website zu verschieben, solange sie keinen Authenticator-Schlüssel und keine weiteren Websites hat. Nur ihr Besitzer legt diese fest, für die Website, die sie hat, und eine Anmeldekarte zeigt keins von beiden. Für eine solche Anmeldung wird `request_secret` mit `replace` deshalb abgelehnt, und der Bot erfährt, dass er dich bitten soll, ihre Website im Tresor zu ändern. Fügst du einen Schlüssel oder eine Website hinzu, während eine solche Karte wartet, verschiebt die Antwort auf die Karte die Anmeldung ohne sie. Ein Abgleich über die ganze Domain wird nicht unterstützt.

Eine Anmeldung kann auch einen **Authenticator-Schlüssel** behalten. Das ist ein Base32-Geheimnis oder ein `otpauth://totp`-Link (SHA-1, SHA-256 oder SHA-512, 6 oder 8 Ziffern, 30 oder 60 Sekunden). Der Besitzer fügt ihn beim Bearbeiten in den Einstellungen hinzu. Leerzeichen, Bindestriche und Groß- und Kleinschreibung spielen keine Rolle, und das Auffüllen kann fehlen. Ein Geheimnis, dessen Länge keine ganzen Bytes ergeben kann, oder dessen Auffüllung seine letzte Gruppe nicht füllt, wird als wahrscheinlicher Tippfehler abgelehnt. Der Schlüssel liegt verschlüsselt im Wert der Anmeldung. Eine Speicherung ohne ihn, etwa eine beantwortete Anmeldekarte oder eine ältere App, lässt ihn, wie er ist, ob Schlüssel oder keiner. Ein entfernter Schlüssel bleibt entfernt, bis du wieder einen eintippst. Leerst du das Feld, wird er entfernt.

Ein Bot tippt den aktuellen Code der Anmeldung mit `browser_act` `fill_code` und `secret`, dem Namen der Anmeldung. Das Backend berechnet den Code nach RFC 6238 in diesem Moment und schickt ihn über dasselbe Code-Ausfüllen wie einen Code, den die Person eingegeben hat. Er wird also nur auf einer der Websites der Anmeldung getippt (ihrer eigenen oder einer, auf der sie auch gilt), nur in ein Codefeld, und bei den getippten Codes des Laufs behalten. Jeder Code wird pro Lauf einmal getippt und in jedem Versuch des Laufs in der Werkzeugausgabe verborgen, auch nach einem Neustart.

Das Backend sieht nicht, ob eine Website einen Code angenommen hat. Fragt die Website erneut, wertet es das als Ablehnung: Ein Code, der innerhalb von 5 Minuten nach dem letzten für dieselbe Anmeldung in diesem Lauf getippten angefordert wird, ist eine Wiederholung. Drei hintereinander, jeder innerhalb von 5 Minuten nach dem vorigen, stoppen die Codes der Anmeldung für jeden Lauf, sobald der dritte getippt wird. Eine vierte Anfrage ist dafür nicht nötig. Der Bot erfährt dann, dass er die Person nach dem Code fragen soll, denn eine Website, die zweimal mehr gefragt hat, hat wahrscheinlich einen anderen Schlüssel. Kein Lauf tippt die Codes dieser Anmeldung wieder, bis ihr Besitzer die Anmeldung im Tresor speichert. Der Zeitpunkt ihrer Speicherung bleibt dabei, wie er war. Nur die Codes des Wertes, wie er gespeichert ist, zählen zusammen. Nach dem nächsten Speichern beginnt die Zählung also neu.

Ein Stopp endet nur durch eine Speicherung des Besitzers selbst im Tresor. Beantwortest du eine Anmeldekarte, um die ein Bot gebeten hat, bleibt der gespeicherte Schlüssel, und damit bleibt der Stopp bestehen. Umbenennen oder Neusetzen des Eintrags ändert keins von beiden. Ein Code, den die Seite eindeutig nie getippt hat, etwa weil er abgelehnt wurde, da die Seite auf einer anderen Website ist, gibt seinen Platz zurück. Damit endet auch der Stopp, es sei denn, drei andere Codes stehen noch. Ein Ausfüllen, das die Seite vielleicht angenommen hat, behält beides, ob die Website den Code akzeptiert hat oder nicht. Codes, die weiter auseinanderliegen, zählen nie. Eine Anmeldung, deren Codes funktionieren, wird also so oft genutzt, wie ein langer Lauf oder mehrere Läufe es brauchen.

Der Bot sieht weder den Schlüssel noch den Code. Der Schlüssel wird wie ein gespeichertes Passwort in jedem Lauf in der Werkzeugausgabe verborgen, in den Formen, in denen eine Seite ihn zeigt: wie gespeichert, in Groß- oder Kleinschreibung, in Vierergruppen mit Leerzeichen oder Bindestrichen oder in seinem Einrichtungslink. Wie bei einem Passwort verbirgt ein Lauf die Schlüssel, die bei seinem Start gespeichert waren. Einen später hinzugefügten oder geänderten Schlüssel verbirgt er ab dem ersten Ausfüllen dieser Anmeldung. `list_secrets` sagt dem Bot, welche Anmeldungen einen Code tippen können (`authenticatorCode`) und welche weiteren Websites sie haben (`alsoOn`). Eine blockierte Anmeldung liefert keinen Code, und jede Nutzung wird als `credential.used` erfasst. Eine Anmeldung, die die Person nur für einen Lauf eingegeben und nicht gespeichert hat, hat keinen Schlüssel. Der Bot fragt dann nach einem Code.

Jeder Lauf, der die Anmeldung nutzen darf, kann ihren Code tippen, auch Läufe in Gruppen und Kanälen, ohne Karte, es sei denn, die Anmeldung steht auf **Erst fragen**. Eine solche Anmeldung fragt auch beim Code und sagt das auf ihrer Karte. Liegt der Schlüssel neben dem Passwort, werden beide für jeden, der den Tresor nutzen kann, zu einem einzigen Faktor. Füge also nur dort einen hinzu, wo sich der Bot selbst anmelden muss.

Anmeldungen, die gespeichert wurden, bevor es Felder gab, gelten als sichtbarer Benutzername und verborgenes Passwort und werden genau wie vorher ausgefüllt.

## Zahlungskarten

Ein Bot fragt mit `request_secret` und der Authentifizierung `{ "type": "card" }` nach einer Karte, ohne Ursprung. Die Karte fragt nach Nummer, Ablaufdatum, Prüfnummer, Namen auf der Karte und optional nach einem gespeicherten Kontakt, dessen Adresse die Rechnungsadresse ist. Die ganze Karte wird wie jeder andere Wert verschlüsselt. `list_secrets` zeigt dem Bot nur Marke, die letzten vier Ziffern, Ablaufdatum, Namen und Rechnungskontakt, nie die Nummer oder die Prüfnummer.

Der Bot tippt eine gespeicherte Karte mit `browser_act` `fill_card` und übergibt `card` und `site`, den HTTPS-Ursprung der Bezahlseite:

```json
{
  "actions": [
    {
      "kind": "fill_card",
      "card": "visa-4242",
      "site": "https://shop.example.test",
      "field": "number"
    },
    {
      "kind": "fill_card",
      "card": "visa-4242",
      "site": "https://shop.example.test",
      "field": "expiry"
    },
    {
      "kind": "fill_card",
      "card": "visa-4242",
      "site": "https://shop.example.test",
      "field": "cvc"
    }
  ]
}
```

Jeder Aufruf, der eine gespeicherte Karte tippt, fragt zuerst die Person und nennt Karte und Website ("Pay with Visa ·· 4242 on shop.example.test?"). **Einmal erlauben** ist die einzige Art, das freizugeben. Die Karte eines Webhook-Laufs läuft nach 30 Minuten ab, wenn niemand antwortet, und mit **Nie fragen** wird ohne Nachfrage getippt. Ein Aufruf tippt eine Karte auf einer Website. Der Seitenbrowser tippt sie nur, solange die Seite noch auf diesem Ursprung ist, auch in einem Zahlungs-Frame darin. `postal_code` kommt aus dem Rechnungskontakt. Die Freigabe der Karte nennt keinen Betrag. Der Klick, der die Bestellung abschickt, fragt deshalb weiterhin nach, mit dem Gesamtbetrag, den die Seite zeigt. Ein Aufruf, der die Karte tippt und diesen Klick ausführt, fragt einmal und zeigt beides. Dieser Klick zählt gegen dein [Ausgabenlimit](./approvals.md#ausgabenlimit), falls du eines gesetzt hast. Jeder Lauf des Bots verbirgt jede gespeicherte Kartennummer in der Werkzeugausgabe, als Klartext, nur Ziffern, mit Leerzeichen und mit Bindestrichen. Die Prüfnummer wird wie bei einer Wallet-Karte nicht verborgen: Mit 3 oder 4 Ziffern würde das Verbergen jeden Gesamtbetrag und jede Bestellnummer schwärzen, die sie enthalten.

## Kontakte

Ein Kontakt ist ein Name, eine Adresse, eine Telefonnummer oder eine E-Mail, deine eigene oder die einer anderen Person, etwa `home`, `mom` oder `office`. Ein Bot fragt mit `request_secret` und der Authentifizierung `{ "type": "contact" }` danach, ohne Ursprung. Ein Kontakt ist vor dem Bot nicht geheim: `list_secrets` gibt seine Felder zurück, und der Bot tippt sie wie jeden anderen Text. Ein Kontakt hat deshalb keine Nutzungen, die erfasst oder aufgelistet werden. Gespeichert ist er trotzdem verschlüsselt.

## Den Tresor verwalten

![Einstellungen, Tresor, mit geöffnetem Menü für einen neuen Eintrag](../assets/screenshots/de/bot-secrets-vault-list.webp)

Besitzer können Gespeichertes verwalten, ohne den Bot zu fragen. Öffne **Einstellungen → Tresor** im Web, in der Desktop-App oder auf dem Handy. Dort steht jeder Eintrag mit seinem Titel, den der Besitzer ändern kann. Eine Karte ohne Titel erscheint als „Visa ·· 4242“, eine Anmeldung als ihre Website. Dazu kommt eine Zeile aus dem Eintrag: der Benutzername einer Anmeldung, das Ablaufdatum einer Karte, Name und Ort eines Kontakts. Unter **Neu** fügst du eine Anmeldung, eine Karte, einen Kontakt, einen API-Schlüssel oder eine Variable hinzu. Öffnest du einen Eintrag, siehst du seine Felder. Geschützte Werte erscheinen erst, nachdem du bestätigt hast, dass du es bist. Dort kannst du einen Eintrag bearbeiten, eine Notiz hinzufügen, wann der Bot ihn nutzen soll (`list_secrets` zeigt sie dem Bot), oder ihn nach einer Bestätigung entfernen. **Entfernen** löscht den gespeicherten Wert sofort. Bittest du den Bot, einen Namen mit `forget_secret` zu vergessen, entfernt er ihn nur. Auflisten oder ersetzen kann er damit nicht.

Ein Space mit eigenem Tresor wird in den Einstellungen dieses Spaces unter **Tresor** verwaltet, nicht unter **Einstellungen → Tresor** im Konto. Das Konto weist darauf hin. Einträge, die seine Bots mit `request_secret` speichern, erscheinen nur dort.

Die Einstellung **Bots** jedes Eintrags legt fest, welche Bots ihn nutzen dürfen. Standardmäßig darf es jeder Bot. **Blockieren** hält jeden Bot davon fern (ein Kontakt lässt sich nicht blockieren). Wählst du Bots aus, ist er auf diese Bots beschränkt. Ist keiner ausgewählt, nutzt ihn kein Bot. In einem geteilten Space kannst du jeden seiner Bots wählen. Deine Wahl gilt nur für deine Läufe mit ihnen, denn die Läufe jeder Person nutzen ihren eigenen Tresor.

Eine Anmeldung kann außerdem auf **Erst fragen** stehen. Dann zeigt jeder `browser_act`-Aufruf, der sich damit anmeldet, der Person eine Karte, etwa "Sign in to example.com with Work login?" (mit ihrem Titel, nie mit einem Benutzernamen). Die Karte nennt die eine Website, auf der ausgefüllt wird (die der Seite, wenn das eine der weiteren Websites ist). Tippt der Aufruf den Authenticator-Code der Anmeldung, sagt die Karte das unter der Frage: "This types the login's authenticator code." Die Karte erscheint bei jedem solchen Aufruf, auch bei **Nie fragen** und trotz einer Regel **Immer erlauben**. Ihre einzigen Antworten sind **Einmal erlauben** und **Ablehnen**, und nur die Person, der der Lauf gehört, kann antworten.

Das Erlauben deckt diesen einen Aufruf und das, was die Karte gesagt hat: die Felder der Anmeldung, die der Aufruf ausfüllt, ihren Code nur, wenn die Karte das gesagt hat, auf der Website, die die Karte genannt hat, für die Anmeldung, wie sie beim Anzeigen der Karte gespeichert war. Die anderen Schritte des Aufrufs, etwa der Klick, der das Formular abschickt, laufen mit. Ein Aufruf, der außerdem bezahlen oder eine gespeicherte Karte tippen würde, wird stattdessen abgelehnt. Eine Freigabe für ein Passwort gilt nie für einen Code. Ein später angefragter Code zeigt also seine eigene Karte. Jeder spätere Aufruf fragt erneut. Das gilt auch für einen Aufruf, der erlaubt wurde, bevor die Anmeldung neu gespeichert wurde, etwa weil ein Schlüssel oder eine Website hinzukam, während die Karte wartete. Ablehnen tippt nichts, und ein Webhook-Lauf kann die Anmeldung nicht nutzen, wie bei gespeicherten Karten.

Eine Anmeldung, die `generate_secret` mit `command: true` gespeichert hat, hat zusätzlich eine Kopie ihres Passworts als Befehlsvariable, `<name>-password`. Diese Kopie ist ein eigener Eintrag mit eigener Einstellung **Bots**. **Erst fragen**, **Blockieren** oder ausgewählte Bots bei der Anmeldung gelten also nicht für sie. Stelle sie dort auch ein. Bots werden in dem Space gewählt, in dem sie sind. Beschränkst du einen Kontoeintrag in einem Space, bleiben die Bots deiner anderen Spaces, wie sie waren. Ein Space mit eigenem Tresor nutzt nie Kontoeinträge. Ein Bot behandelt einen Eintrag, den er nicht nutzen darf, als nicht vorhanden. Ein Wert, den er vorher gesehen hat, bleibt in seinen Läufen verborgen.

Die Migration richtet strenge Zeilenrichtlinien (Row Security) ein, die beschränkte Tresoreinträge vor Verbindungen der vorigen Version verbergen, auch vor Systemverbindungen. Unbeschränkte Einträge bleiben les- und schreibbar. Jede Bot-Beschränkung pro Space verbirgt diesen Kontoeintrag in jedem Space vor alten Verbindungen, denn ein alter Schreiber könnte ihn überschreiben. Anmeldungen, Codes und Geheimnisse nur für einen Lauf sind für alte Verbindungen nicht verfügbar, wenn der Besitzer einen beschränkten Eintrag im Konto oder im Tresor des aktuellen Spaces hat. Diese vorübergehenden Zeilen lassen sich nicht zuverlässig einem Eintrag zuordnen. Sie zu erlauben, könnte die Beschränkung umgehen. Andere Besitzer und Spaces arbeiten weiter. Aktuelle Verbindungen melden neben ihren Mandanteneinstellungen, dass sie Richtlinien für Einträge unterstützen. Dafür braucht es die beschränkte Datenbankrolle zur Laufzeit, die unterstützte Installationen nutzen. Ein Superuser oder eine Rolle, die Row Security umgeht, kann diese Grenze nicht durchsetzen. Eine Aktion, die vor der Migration oder Richtlinienänderung schon einen Wert bekommen hat, kann noch zu Ende laufen. Datenbankrichtlinien können schon ausgegebene Werte nicht zurückholen.

<!-- nicht geprüft: Bild fehlt (bot-secrets-import-csv), braucht einen Passwort-Export als CSV -->

**CSV importieren** im Menü **Neu** liest den CSV-Export eines Passwortmanagers auf deinem Gerät. Die Datei wird nie hochgeladen. Der Import erkennt gängige Spaltennamen für Name, Website, Benutzername oder E-Mail und Passwort. Listet eine Zelle mehrere Websites, nimmt er die erste HTTPS-Website. Eine Website ohne `https://`, etwa `example.com`, zählt als HTTPS, `http://` nicht. Er liest Dateien bis 5 MB und zeigt vor dem Speichern, wie viele Anmeldungen er hinzufügen wird. Eine Zeile sagt dazu, dass Bots jede davon nutzen können, bis du ihre Einstellung **Bots** änderst.

Ein Tresor fasst 1.000 Einträge. Hat eine Datei mehr neue Anmeldungen, als Platz ist, zählt die Übersicht den Rest als **Tresor voll**. Der Import schickt sie trotzdem, so viele, wie ein Tresor fasst, in Anfragen zu je 100, und der Server entscheidet, welche passen. Sein Ergebnis nennt die, für die kein Platz war. Sobald der Tresor voll ist, wird der Rest nicht mehr geschickt. Bricht ein Import mittendrin ab, sagt er, dass einige Anmeldungen vielleicht gespeichert wurden. Ein erneuter Import der Datei überspringt sie.

Er lässt diese Zeilen weg: Zeilen, deren Website kein HTTPS ist oder für die keine Anmeldung gespeichert werden darf, Zeilen ohne Passwort, Zeilen mit einem Wert, der zu lang zum Speichern ist, Zeilen mit mehr Zellen als die Kopfzeile, und Anmeldungen, die für dieselbe Website und denselben Benutzernamen schon gespeichert sind. Die ersten dieser Zeilen listet er mit der Dateizeile, in der sie beginnen, und mit Name oder Website, nie mit Benutzername oder Passwort. Eine Zeile, die in der Datei doppelt vorkommt, steht als wiederholt in der Liste, bis der Import ihre erste Fassung gespeichert oder abgelehnt hat. Danach steht sie als schon gespeichert oder als auf dieselbe Weise abgelehnt dort. Ein langer Name wird passend gekürzt. Notizen werden nicht importiert, denn Bots sehen die Notiz eines Eintrags, und die Notizen eines Exports können private Daten wie Sicherheitsantworten enthalten. Füge eine Notiz von Hand hinzu, wo sie dem Bot hilft. Lässt sich eine gespeicherte Anmeldung gerade nicht lesen, stoppt der Import dort. Ein späterer neuer Import zählt das Gespeicherte als schon gespeichert.

Jede Anmeldung, die der Import hinzufügt, ist ein neuer Eintrag, den Bots nutzen dürfen, wie einer, den du selbst hinzufügst. Sie wird als `credential.created` im Audit-Log erfasst. Wie bei jedem Tresor-Ereignis nennt die Organisation eines geteilten Spaces die Anmeldung nur, wenn du volles Mitglied bist. Der vollständige Eintrag eines Gastes zu einem Eintrag in seinem Kontotresor geht an die Organisation, die ihm gehört. Einer im Tresor des Spaces wird nur im Space erfasst (siehe das [Audit-Log](./self-host-audit-log.md)). Die Aktivität eines Eintrags listet seine 20 letzten Nutzungen so, wie das Audit-Log sie erfasst. Das ist eine je Eintrag und Website, wenn ein Lauf startet oder fortgesetzt wird, und eine für jede Prüfung einer Routine, nicht eine pro getipptem Feld. Erfasst werden eine Anmeldung, eine Karte oder ein Code, den eine Seite vielleicht getippt hat, ein API-Schlüssel, den eine Anfrage vielleicht mitgeschickt hat, und eine Befehlsvariable, mit der ein Shell-Befehl gesendet wurde. Ein Gast sieht eine Nutzung in einem geteilten Space ohne Website, wo es nur den Eintrag ohne Namen gibt: bei einer Nutzung eines Eintrags im Tresor des Spaces, oder bei jeder Nutzung, wenn ihm keine Organisation gehört. Die Nutzung einer Befehlsvariable hat nie eine Website.

Authenticator-Schlüssel werden nicht importiert. Füge einen im Editor der Anmeldung hinzu, wo sich ein Bot selbst anmelden muss. Eine Datei mit kaputten Anführungszeichen wird gar nicht gelesen, damit kein Passwort anders gelesen wird, als es im Export steht. Lösche die Exportdatei danach: Sie enthält deine Passwörter unverschlüsselt.

Eine Anmeldung ohne Passwort, etwa mit Ausweisnummer und Telefonnummer, nutzt dieselbe Anmeldekarte. CAPTCHA und Passkeys nutzen weiter `request_takeover`, ebenso jede Anmeldung, die du lieber selbst machst.

### Einmalcodes

Schickt dir eine Website einen Code per SMS oder E-Mail, ruft der Bot `request_secret` mit `oneTimeCode: { "origin": "https://www.example.com" }` auf und zeigt eine Karte für den Code mit dem Titel "Code for" und dem Host der Website. Nur die Person, der der Lauf gehört, kann sie beantworten. Der Code hat 4 bis 12 Zeichen: Buchstaben und Ziffern in Gruppen, die durch einzelne Bindestriche verbunden sind. Leerzeichen fallen weg, alles andere wird abgelehnt. Er bleibt verschlüsselt nur für diesen Lauf erhalten, kommt nie in den Tresor, und der Bot sieht ihn nie. Er tippt ihn mit `browser_act` `fill_code` in ein Feld auf der Seite.

Wie beim Ausfüllen einer Anmeldung tippt der Seitenbrowser ihn nur, solange die Seite auf genau diesem HTTPS-Ursprung ist. Und nur in ein Text-, E-Mail- oder Telefonfeld, das wie ein Codefeld aussieht: Es sagt das, nimmt Ziffern an, ist wie ein Code benannt oder beschriftet oder fasst 4 bis 12 Zeichen. Das Feld wird als Punkte dargestellt, ebenso das Ziffernfeld-Element drumherum, das die Ziffern zeigt, und sein Wert bleibt aus Snapshots heraus. Felder, die mehr als 50 ms zu spät, mehr als drei Ebenen höher oder nach einem Neuaufbau durch die Seite gezeichnet werden, können in einem späteren Screenshot noch sichtbar sein. Die Maskierung kann auch einen Container abdecken, der dieselben Zeichen anderswo zeigt. Bei einem Zahlenfeld fallen Bindestriche weg.

Ein Code wird einmal genutzt. Er wird kurz vor der Anfrage an die Seite beansprucht, zwei Ausfüllvorgänge bekommen ihn also nie beide. Ein Ausfüllen, das die Seite abgelehnt hat, gibt ihn zurück. Hat die Seite ihn angenommen, bleibt der Code nur erhalten, damit der Lauf ihn weiter verbirgt, in den Formen, in denen eine Seite ihn zeigen könnte (eine Ziffer pro Zeile, mit Leerzeichen oder mit Bindestrichen). Er wird gelöscht, wenn der Lauf endet. Ein falscher oder abgelaufener Code braucht eine neue Anfrage, die eine neue Karte zeigt. Ein Codefeld, das das Ausfüllen ablehnt, etwa ein Feld pro Ziffer, ein Passwort- oder Zahlenfeld oder ein Feld in einem Frame von einer anderen Website, fällt auf `request_takeover` zurück. Die Prüfung auf Codefelder ist absichtlich weit gefasst: Auch ein anderes Feld auf derselben Website, das wie ein Code heißt, etwa ein Gutschein- oder Postleitzahlfeld, zählt dazu. Das braucht ein Computer-Image, das das Code-Ausfüllen enthält. Ein älteres Image liest das Ausfüllen als Passwort und tippt nur in Passwortfelder auf diesem Ursprung. Bei einem Codefeld fällt es also auf `request_takeover` zurück.

Der Wert wird in einen echten Browser auf dem Computer des Bots getippt. Alles, was diesen Browser lesen kann, auch die eigenen Shell-Befehle des Bots über die Seite oder ihren Debugging-Port, könnte ein ausgefülltes Feld lesen. Den Wert aus der Eingabe an das Modell herauszuhalten, verhindert versehentliches Preisgeben, aber keinen Bot, der ihn gezielt herausholen will. Speichere Anmeldungen nur für Konten, die der Bot auch unbeaufsichtigt nutzen dürfte.
