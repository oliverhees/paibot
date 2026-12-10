# Was ist neu

Hier steht, was sich für dich in PaiBot ändert. Die neueste Änderung steht oben.

## Update vom 10.12.2026

- **Mehrere Konten gleichzeitig.** Bleib in bis zu zehn Konten angemeldet und wechsle im Kontomenü zwischen Konten und gespeicherten Servern, auf dem Handy über das Menü im Posteingang. [Konto](./account.md)
- **Private Chats je Mitglied.** Ein Bot in einem geteilten Space kann für jedes Mitglied einen eigenen Chat mit eigenem Gedächtnis und eigenem Computer führen. [Spaces](./spaces.md)
- **Space-Regeln.** Space-Besitzer legen ein Modell für alle Bots fest, verbieten neue Bots und begrenzen Apps, MCP-Server und Fähigkeiten. [Spaces](./spaces.md)
- **Freigaberegeln aus dem Chat.** Ein Bot schlägt eine Regel auf einer Karte vor, und erst **Jetzt anwenden** ändert etwas. Im Modus **Auto** werden Abrufe aus dem Netz geprüft statt bei jeder neuen Seite zu fragen. [Freigaben](./approvals.md)
- **Abo-Kontingente im Blick.** Unter **Einstellungen → Nutzung** siehst du, wie viel deiner verbundenen ChatGPT- und Claude-Abos übrig ist und wann es zurückgesetzt wird. [Konto](./account.md)
- **Seiten mit Live-Daten.** Eine Seite, die ein Bot baut, kann Daten aus deinen verbundenen Apps zeigen, etwa Mails oder Termine, und aktualisiert sich selbst. [Seiten](./pages.md)
- **Mehrere Konten je MCP-Server.** Über **Konto hinzufügen** verbindest du zum Beispiel ein privates und ein berufliches Konto. [Integrationen](./integrations.md)
- **Neue Labs-Funktionen.** Unter **Einstellungen → Labs**: CRM (Listen, die du und deine Bots pflegen), Kalender und Mail für die E-Mails deiner Bots.
- **Neue Sprachen:** Arabisch und Indonesisch.
- **Für Betreiber:** etwa 60 bekannte MCP-Server lassen sich in einem Schritt verbinden; Passwort zurücksetzen ohne E-Mail-Versand mit `node dist/cli/admin.js account password-reset`; Zugangsdaten-Proxy für die Shell der Bots; PaiBot als getrennte Dienste betreiben. [Selbst hosten](./self-host.md)
- **Sicherheit:** Web-Framework und Anmelde-Bibliothek auf korrigierte Fassungen gehoben; Speicher-Werkzeuge verbergen geschützte Werte; Ergebnisse von MCP-Werkzeugen können sich nicht mehr als eigene PaiBot-Ergebnisse ausgeben.

## Erste öffentliche Version (Dezember 2026)

- **Desktop: erster Start auf Mac und Windows.** Die Downloads für Mac und Windows sind nicht code-signiert. Eine neue Seite zeigt, wie du sie an der Systemwarnung vorbei öffnest und was bei Updates anders ist. [Erster Start der Desktop-App](./desktop-first-start.md)
- **Mistral als Sprachanbieter.** Vorlesen und Diktieren können die Voxtral-Modelle von Mistral nutzen. Ist Mistral unter **Modelle** verbunden, lass den Schlüssel leer, um ihn mitzubenutzen. [Sprache und Anrufe](./voice-and-calls.md)
- **PaiBot auf Deutsch und Englisch.** Die Sprache wählst du unter **Einstellungen → Allgemein**. Die Doku gibt es auch auf Deutsch. [Konto](./account.md)
- **Bots schlagen in der Doku nach.** Frag einen Bot etwas zu PaiBot, dann sucht er in der mitgelieferten Doku und nennt die Seite, aus der seine Antwort stammt. [Antworten aus der Doku](./docs-lookup.md)
- **Seiten neben dem Chat.** Eine Seite, die ein Bot baut, öffnet sich in einem Panel neben dem Chat. So bittest du beim Lesen weiter um Änderungen. [Seiten](./pages.md)
- **Freigaben in deiner Sprache.** Freigabekarten und die Werkzeugnamen in deinen Regeln erscheinen in der Sprache der App. [Freigaben](./approvals.md)
- **Belege für das Aktivitätsprotokoll.** Das Aktivitätsprotokoll zeigt, ob die Kette der Belege hält. Der Betreiber exportiert sie und prüft die Datei mit einem Befehl. Das ist aus, bis der Betreiber es einrichtet. [Belege für das Aktivitätsprotokoll](./audit-receipts.md)
- **Desktop: Server beim ersten Start wählen.** Wähle **Dieser Computer** oder **Bestehende Instanz**. [Desktop-App](./desktop-app.md)
- **Neuer Modell-Anbieter: Cortecs.** Verbinde einen Cortecs-API-Schlüssel unter **Einstellungen → Modelle**. Der Schalter **Keine Datenspeicherung** ist verfügbar, der Modell-Fallback bleibt aus. [Modelle](./models.md)
- **Composio ist ab Werk aus.** Der verwaltete App-Katalog dieses US-Dienstes läuft nur, wenn du ihn einschaltest. [Integrationen](./self-host-integrations.md)

## Update vom 06.12.2026

- **Chat als Markdown exportieren, auch auf dem Handy.** Fragen, Karten und andere Chat-Blöcke stehen jetzt mit in der Datei.
- **Escape schließt** offene Seiten und Seitenpanels neben dem Chat.
- **Bots können für dich telefonieren**, zum Beispiel ein Geschäft anrufen. Das ist aus, bis der Betreiber Telefonie einrichtet.
- **Logins aus dem Passwort-Manager** kann jetzt jeder Bot ausfüllen, nicht nur ein eigener Login-Bot. Die übrigen Prüfungen bleiben.
- **Wachen für MCP-Ereignisse** lassen sich im Chat anlegen und ändern.
- **Neue Sprachen:** Ukrainisch und Italienisch.
- **Telegram verbinden:** Die Nachrichten-Einstellungen öffnen Telegram direkt mit dem Verbindungscode.
- **Für Betreiber:** Grenzen für die Zahl der API-Schlüssel und für Anfragen pro Minute lassen sich einstellen. Das Server-Image enthält jetzt die Systemzertifikate.
- **Sicherheit:** zwei Bibliotheken auf Fassungen mit Sicherheitskorrekturen gehoben. In PaiBot war das schon vorher behoben.

## Update vom 05.12.2026

- **Chat als Markdown-Datei exportieren** über das Menü des Chats in der Seitenleiste.
- **Angehängte Bilder groß ansehen**, bevor du sie sendest.
- **Nachrichten anheften** in einem Chat.
- **Mehrere Bots auf einmal exportieren** und aus einer `.zip`-Datei wieder importieren.
- **Neuer Bot in einem bestimmten Space:** Das Formular für neue Bots fragt nach dem Space.
- **Desktop:** zuletzt genutzte Bots in der Mac-Menüleiste.
- **MCP-Server:** Du legst vor dem ersten Einsatz fest, welche Werkzeuge eine Freigabe brauchen. Admins können einen Standard-OAuth-Client setzen.
- **Für Betreiber:** das erste Konto per Einrichtungslink anlegen.

## Update vom 02.12.2026

- **Desktop:** ungelesene Chats und Schnellfrage im Infobereich.
- **Computer:** Einen Computer, auf dessen Übernahme ein Bot wartet, kannst du selbst aufwecken. Die Größe des Cloud-Computers stellst du einmal für das Konto ein, je Space abweichend.
- **Für Betreiber:** einen Space pausieren und fortsetzen, Spaces samt Mitgliedern zwischen Installationen umziehen.
