<!-- Übersetzt aus docs/*.md (Apache-2.0), geändert: Übersicht der deutschen Seiten ergänzt (PaiBot). -->

# PaiBot-Doku auf Deutsch

[English](../README.md)

Eine Seite je Thema. Zuerst kommen die Seiten für alle, die PaiBot nutzen. Danach folgen Seiten für Betreiber einer
eigenen Installation und zuletzt Seiten für Entwickler.

## Erste Schritte

- [Erste Schritte](getting-started.md): den ersten Bot starten, Apps verbinden, einen Zeitplan setzen und festlegen, was er allein tun darf.
- [Konto](account.md): Anmeldung, Einstellungen, Organisationen, Nutzung und deine Daten.
- [Desktop-App](desktop-app.md): die App für Mac, Windows und Linux, die auch auf deinem eigenen Computer arbeiten kann.
- [Erster Start der Desktop-App](desktop-first-start.md): die Downloads für Mac und Windows an der Systemwarnung vorbei öffnen und was bei Updates anders ist.
- [Mobile App](mobile-app.md): mit den Bots vom Handy aus chatten, Fragen beantworten und Anrufe annehmen.
- [Einen Agenten importieren](import-an-agent.md): einen Assistenten von OpenClaw, Hermes, Grok Bot, ChatGPT oder PaiBot als neuen Bot übernehmen.
- [Fehlerbehebung](troubleshooting.md): Ursachen und Schritte zu Fehlern, die PaiBot mit dem Link „Fehlerbehebung“ anzeigt.
- [Antworten aus der Doku](docs-lookup.md): Bots schlagen Fragen zu PaiBot in dieser Doku nach und nennen die Seite.

## Bots und Chats

- [Bots und Chats](bots-and-chats.md): wie du Bots anlegst, mit ihnen schreibst und ihre Einstellungen änderst.
- [Spaces](spaces.md): getrennte Arbeitsbereiche mit eigenen Bots, Chats, Erinnerungen und Computer.
- [Gruppen und Teamarbeit](groups.md): mehrere Bots in einem Chat und Übergabe von Arbeit zwischen Bots.
- [Bots, die Bots verwalten](fleet-management.md): ein Bot erstellt Gruppen, ordnet die Seitenleiste und ändert deine anderen Bots.
- [Tool-Aktivität](tool-activity.md): die Karten, die zeigen, was ein Bot beim Antworten getan hat.
- [Chat-Apps](messaging-apps.md): Bots aus Teams, Slack, Telegram, WhatsApp, iMessage, SMS oder Feishu/Lark ansprechen.
- [Sprache und Anrufe](voice-and-calls.md): sprechen statt tippen, Antworten vorlesen lassen und Bots anrufen.
- [Meetings](meetings.md): einen Bot in ein Zoom-, Google-Meet- oder Microsoft-Teams-Meeting schicken.
- [Erinnerungen](memory.md): was Bots sich merken und wie du es liest, herunterlädst oder löschst.
- [Freigaben](approvals.md): festlegen, was ein Bot ohne Rückfrage tun darf.
- [Der Computer des Bots](computer.md): Browser, Terminal, Dateien und Desktop, die jeder Bot für seine Arbeit hat.
- [Modelle](models.md): mit welchem Abonnement, API-Schlüssel oder eigenen Modell die Bots denken.
- [Modell-Abonnements](model-subscriptions.md): welche KI-Tarife sich mit PaiBot verbinden lassen und welche nicht.

## Werkzeuge

- [Skills](skills.md): aufgeschriebenes Know-how, dem ein Bot bei einer Aufgabe folgt.
- [Routinen](routines.md): Prompts, die ein Bot nach Zeitplan, bei einer Änderung oder auf Aufruf von selbst ausführt.
- [Seiten](pages.md): Dashboards, Berichte und Statustafeln, die ein Bot als Seite baut.
- [Ticket-Board](board.md): eine gemeinsame Liste von Tickets, an der du und deine Bots arbeiten.
- [Apps verbinden](integrations.md): Gmail, Slack, Notion, GitHub und weitere Apps, MCP-Server und Plugins anbinden.
- [Apps anbinden (PaiBot)](paibot-apps-anbinden.md): wie PaiBot Apps über MCP ohne Vermittler anbindet.
- [Wiederverwendbare Zugangsdaten](bot-secrets.md): Schlüssel und Passwörter, die ein Bot einmal erfragt und wiederverwendet.
- [API, MCP und CLI](bot-api.md): deinen Bots Arbeit aus Skripten und anderen Agenten geben.

## Selbst hosten

- [PaiBot selbst hosten](self-host.md): Installation mit Docker Compose, Voraussetzungen und Wegweiser zu den weiteren Seiten.
- [Konfiguration](self-host-configuration.md): Umgebungsvariablen, Datenbankrollen und Einstellungen der Installation.
- [Checkliste für Geheimnisse](self-host-secrets.md): Pflicht- und optionale Zugangsdaten für ein Deploy.
- [Anmeldung und Konten](self-host-accounts.md): wer ein Konto anlegen darf und wie sich Leute anmelden.
- [Modelle der Installation](self-host-models.md): Standardmodell, lokale und OpenAI-kompatible Server, Medien und Stimme.
- [Tools und Integrationen](self-host-integrations.md): Websuche, Erinnerungen, MCP-Server, Apps, Messaging und Zahlungen.
- [Computer-Anbieter](self-host-sandbox-providers.md): wo die Computer der Bots laufen.
- [Docker-Computer](self-host-docker-computers.md): Grenzen, Netzwerk und geteilte Ordner für lokale Docker-Computer.
- [PaiBot und seine Computer auf k3s betreiben](self-host-kubernetes.md): eine Installation mit Kubernetes.
- [Speicher und Verschlüsselung](self-host-storage.md): wo Dateien und Home-Verzeichnisse der Bots liegen und wie sie verschlüsselt werden.
- [Verschlüsselung der Inhalte im Ruhezustand](content-encryption.md): wie Inhalte verschlüsselt werden, bevor sie gespeichert werden.
- [Produktivbetrieb](self-host-production.md): ein öffentlicher Server mit automatischem HTTPS und Deploys ohne Ausfallzeit.
- [Backup und Wiederherstellung](self-host-backups.md): Datenbank und Daten sichern, verschlüsselte Kopien aufbewahren, Zeitpunkte wiederherstellen.
- [Aktualisieren](self-host-upgrading.md): auf ein neues Release umstellen und den Updater nutzen.
- [Eingeschränkte Netzwerke](self-host-restricted-network.md): Spiegel und vorab kopierte Dateien, wenn GitHub oder Registries gesperrt sind.
- [Webhooks in einem privaten Netzwerk](self-host-webhooks.md): Webhooks empfangen, wenn die Installation nicht öffentlich ist.
- [Logs und Überwachung](self-host-observability.md): Logs, Fehler, Traces, Analysen und Warnungen.
- [Audit-Log](self-host-audit-log.md): wer in jeder Organisation was getan hat.
- [Belege für das Aktivitätsprotokoll](audit-receipts.md): Aktionen fälschungsauffällig festhalten, exportieren und prüfen.
- [Apps und Clients](self-host-clients.md): Mobile- und Desktop-Apps mit deinem Server verbinden.
- [E-Mail-Adressen der Bots](self-host-inbound-email.md): jedem Bot eine eigene E-Mail-Adresse geben.
- [Meeting-Bots](self-host-meetings.md): Bots einrichten, die an Meetings teilnehmen.
- [Telefonanrufe](self-host-phone-calls.md): Bots für ihre Nutzer bei Firmen anrufen lassen, mit Twilio und Grenzen.
- [Spaces zwischen Installationen verschieben](self-host-space-transfer.md): einen Space in eine andere Installation kopieren.
- [Externe Zugangsdatenanbieter](external-credentials.md): Website-Logins aus einem Passwortmanager ausfüllen.
- [Optionale Ablage von Geheimnissen in Infisical](infisical-secrets.md): Tresor-Einträge in Infisical speichern.
- [Dieser Computer auf einem Mac ohne Docker](desktop-mac-without-docker.md): der eigene Computer der Desktop-App auf Apple Silicon.
- [Wuying-Cloud-Computer](wuying-computers.md): einen Windows-Cloud-Computer von Wuying als Computer eines Bots nutzen.

## Für Entwickler

- [Prompts und Tool-Definitionen](prompts.md): wo Modellanweisungen und Tool-Beschreibungen im Code liegen.
- [Ein Plugin bauen](build-a-plugin.md): eigene Werkzeuge hosten und die Verbindung in zwei JSON-Dateien beschreiben.
- [Computer-Laufzeit](computer-runtime.md): wie Agent-Laufzeit und Computer-Laufzeit getrennt bleiben.
- [Start von Läufen und Antwortzeiten](run-execution.md): wo ein Lauf startet und worauf er wartet.
- [Leistungsmessungen für den Desktop](performance.md): wie der Renderer der Desktop-App gemessen wird.
- [Agenten prüfen](agent-verification.md): Testebenen von festen Regressionstests bis zur Qualität mit echten Modellen.
- [Gesprächskontext und Modell-Eval-Aufgaben](context-and-evals-tasks.md)
- [Einstellungen aus dem Chat, Produkthilfe und verzögertes Laden von Werkzeugen](settings-from-chat-tasks.md)
- [Sprachanbieter Mistral (Voxtral)](../entwickler/sprache-mistral.md): wie Sprechen und Transkribieren mit Mistral gebaut sind.
- [Modell-Anbieter Cortecs](../entwickler/modell-cortecs.md): wie der Modell-Anbieter Cortecs gebaut ist.
- [System-E-Mails](../entwickler/system-mails.md): wie das gemeinsame E-Mail-Layout, die Anrede und der Absendername gebaut sind (Englisch).
- [Desktop ohne Code-Signatur](../entwickler/desktop-ohne-signatur.md): wie das unsignierte Mac- und Windows-Release, seine Update-Prüfung und die Sperre gebaut sind (Englisch).
