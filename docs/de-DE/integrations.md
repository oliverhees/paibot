<!-- Übersetzt aus docs/integrations.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Apps verbinden

[English](../integrations.md)

Verbinde Gmail, Slack, Notion, GitHub und andere Apps, damit Bots für dich darin lesen und handeln können.

## Aus dem Chat verbinden

Am einfachsten bittest du darum: „Verbinde meinen Google Kalender.“ Der Bot postet eine Karte im Chat. Wähle **Verbinden** oder **Anmelden** und schließe die Anmeldung bei der App ab.
<!-- nicht geprüft: ob das Kalender-Beispiel funktioniert, solange der verwaltete App-Katalog aus ist; in PaiBot läuft die Kalender-Verbindung über diesen Katalog (siehe paibot-apps-anbinden.md) -->

<!-- nicht geprüft: Bild fehlt (integrations-chat-card), braucht einen Dienst für App-Verbindungen, der ab Werk aus ist -->

## Über Integrationen verbinden

Wähle im Web und auf dem Desktop unten in der Seitenleiste **Apps verbinden**, um **Integrationen** zu öffnen. Suche oder durchstöbere die **Apps** nach Kategorie. Bei einer Katalog-App wie Gmail wähle **Hinzufügen**.

![Apps verbinden, mit Apps nach Kategorie und der Suche](../assets/screenshots/de/integrations-apps.webp)

Sobald eine App verbunden ist, kann jeder Bot im [Space](./spaces.md) sie nutzen. Du richtest sie nicht pro Bot ein. Wähle **Hinzugefügt**, um die Details der App zu öffnen, dann **Weitere hinzufügen**, um ein weiteres Konto zu verbinden. Um ein Konto umzubenennen, ändere seine Bezeichnung und drücke die Eingabetaste. Wähle neben einem Konto **Entfernen**, um nur dieses Konto zu trennen, oder **Deinstallieren**, um die ganze App zu entfernen.

> [!NOTE]
> Der App-Katalog hängt von deinem Server ab. Ein selbst betriebener Server zeigt ihn nur, wenn der Betreiber einen App-Katalog eingerichtet hat. Siehe [Selbst betreiben](./self-host.md). Eigene Quellen, weiter unten, funktionieren auf jedem Server.

<!-- PaiBot: the managed app catalog is off by default. Next paragraph. -->

In PaiBot ist der verwaltete App-Katalog ab Werk aus. Apps verbindest du deshalb über MCP. Welche
MCP-Einträge eingebaut sind und wie ein Betreiber den verwalteten Katalog einschaltet, steht unter
[Apps anbinden (PaiBot)](./paibot-apps-anbinden.md).

## Kalender und Erinnerungen deines Handys nutzen

Öffne in der mobilen App einen privaten Textchat mit einem Bot und frage, was im Kalender deines Handys steht, oder bitte ihn, einen Termin hinzuzufügen. Lass diesen Chat geöffnet und die App im Vordergrund, solange der Bot arbeitet. Kalendertermine funktionieren auf iOS und Android. Auf iOS kannst du den Bot außerdem bitten, Erinnerungen zu lesen, hinzuzufügen oder abzuhaken. Du musst in **Integrationen** kein Kalenderkonto verbinden, um den Kalender deines Handys zu nutzen.

Fragt dein Handy nach Zugriff auf Kalender oder Erinnerungen, erlaube ihn nur, wenn du die Funktion nutzen willst. Prüfe jede Freigabeanfrage im Chat und kontrolliere den Kalender oder die Erinnerungsliste auf deinem Handy, bevor du die Anfrage dort bestätigst.

## Eigene Tools hinzufügen

GitHub, Linear und Notion lassen sich direkt aus den Integrationen verbinden, ohne verwalteten App-Katalog. GitHub nutzt ein persönliches Zugriffstoken und startet mit Tools, die nur lesen. Linear und Notion nutzen die Anmeldung im Browser. Um über die eingebauten Einträge hinauszuschauen, suche nach einer App und wähle **Öffentliches MCP-Verzeichnis durchsuchen**, um Ergebnisse des öffentlichen Verzeichnisses neben den anderen Treffern zu sehen.

Mit dem **+** in den **Integrationen** fügst du Tools hinzu, die nicht im Katalog stehen:

![Das Menü zum Hinzufügen in den Integrationen mit den Arten von Werkzeugquellen](../assets/screenshots/de/integrations-add-source.webp)

- **MCP-Server**: jeder entfernte MCP-Server unter einer HTTPS-Adresse. **MCP-Server durchsuchen** durchsucht ein öffentliches Verzeichnis davon. Ein selbst betriebener Server kann auch lokale MCP-Server (stdio) ausführen, die eine Administratorin oder ein Administrator hinzufügt. Siehe [Tools und Integrationen](./self-host-integrations.md).
- **OpenAPI** und **GraphQL**: Zeige auf die Beschreibung einer API, dann kann der Bot sie aufrufen.
- **Executor**: ein Tool-Gateway, bei dem du dich mit deinem Executor-Konto anmeldest. Bei einem selbst betriebenen Executor ändere die URL auf seine eigene `/mcp`-Adresse.
- **Von GitHub**: ein Plugin aus seinem Repository installieren. Siehe [Ein Plugin bauen](./build-a-plugin.md).

Wähle eine Authentifizierungsmethode (**Keine Authentifizierung**, **Bearer-Token** oder **API-Schlüssel-Header**) und dann **Prüfen und hinzufügen**. Zugangsdaten werden verschlüsselt und nie an das Modell gesendet.

**MCP-Server verwalten** listet jeden Server auf, den du hinzugefügt hast, mit **Verbindung testen**, OAuth-Anmeldung und der Angabe, welche Bots ihn nutzen können.

![Der Dialog zum Hinzufügen eines MCP-Servers](../assets/screenshots/de/integrations-manage-mcp.webp)

Ein Tool-Aufruf kann einige Minuten dauern. Er wird nach sechs Minuten ohne Antwort oder Fortschritt vom Server abgebrochen.

Ein Server, bei dem du dich anmeldest (OAuth, auch Executor), hält eine Sitzung für dich, die deine Läufe teilen. Während eines Bot-Laufs nutzt jeder Aufruf an einen Server, der mit Token oder ohne Authentifizierung hinzugefügt wurde, dieselbe Sitzung wieder. Server, die Zustand in der Sitzung halten (zum Beispiel ein angehaltener Schritt, den du mitten im Lauf bestätigst), sehen also bis zum Ende des Laufs dieselbe Sitzung. Zwei Läufe teilen nie eine solche Sitzung, und jede endet, wenn ihr Lauf endet oder nach etwa zehn Minuten ohne Aufruf. Ein angehaltener Schritt lässt sich nur fortsetzen, solange der Lauf in derselben PaiBot-Instanz weitergeht, innerhalb dieses Fensters und dem des Servers. Nach zehn Minuten Leerlauf oder wenn der Lauf auf einer anderen Instanz weitergeht, öffnet der nächste Aufruf eine neue Sitzung.

Executor bittet den Bot, einen Schritt fortzusetzen, der eine Freigabe braucht. Ein angehaltener Schritt geht verloren, wenn Executor neu startet. Um dich mit einem Executor-Zugriffstoken statt per Anmeldung zu verbinden, füge es als **MCP-Server** mit einem Bearer-Token hinzu, mit einem Token für eine Organisation.

## Apps im Chat

Manche MCP-Server bringen eine App mit: eine kleine interaktive Ansicht des Ergebnisses eines Tools, etwa ein Diagramm, eine Karte oder eine Tafel. Nutzt ein Bot eines dieser Tools, erscheint die App im Chat über der Antwort des Bots, in der Web-, Desktop- und mobilen App.

Apps laufen in einer Sandbox. Eine App sieht nur diesen Tool-Aufruf und sein Ergebnis, erreicht nur die Websites, die ihr Server angibt, und kann weder Tools aufrufen noch dein Konto sehen. Bei einem Link in einer App wird vor dem Öffnen gefragt, und eine Nachricht, die eine App vorschlägt, landet im Nachrichtenfeld, damit du sie sendest.

## Wählen, welche Bots was nutzen

Bots wählen die Apps, die sie brauchen. Um einen MCP-Server zu dem Bot hinzuzufügen, mit dem du gerade chattest, öffne ihn in den **Integrationen** und wähle **In diesem Bot verwenden**.

Will ein Bot einen Server nutzen, den er noch nicht verwendet hat, fragt er zuerst im Chat. Wähle **Genehmigen**, oder **Autorisieren**, wenn du dich beim Server anmelden musst.

## Verfügbar in

Hast du mehr als einen [Space](./spaces.md), hat jeder Skill, MCP-Server und jedes Plugin, das du hinzufügst, eine Auswahl **Verfügbar in**: **Alle Spaces**, auch Spaces, die du später anlegst, oder nur die Spaces, die du auswählst. App-Verbindungen bleiben in dem Space, in dem du sie verbunden hast.

## APIs ohne Integration

Für einen Dienst, der nur einen API-Schlüssel oder einen Website-Login hat, bitte den Bot, ihn zu speichern. Siehe [Wiederverwendbare Zugangsdaten](./bot-secrets.md).
