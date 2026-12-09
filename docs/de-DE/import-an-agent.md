<!-- Übersetzt aus docs/import-an-agent.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Einen OpenClaw-, Hermes-, Grok-Bot-, ChatGPT- oder PaiBot-Agenten importieren

[English](../import-an-agent.md)

Du wechselst von OpenClaw, Hermes Agent, Grok Bot oder einem anderen Assistenten wie ChatGPT oder
Claude? PaiBot kann daraus einen neuen Bot machen, mit seinen Anweisungen, Erinnerungen und Skills, neben
den Bots, die du schon hast.

Öffne **Einstellungen → Allgemein** und wähle **Agent importieren**. Wähle dann, woher der Agent kommt.
Die Eingangsfrage deines ersten Bots bietet außerdem **Von anderem Assistenten umziehen** an, was den
Import öffnet. Den Import gibt es in der Web-App und in der Desktop-App.

![Agent importieren, die Wahl, woher der Agent kommt](../assets/screenshots/de/import-an-agent-pick-source.webp)

## Von OpenClaw oder Hermes

Wähle **OpenClaw** oder **Hermes**, dann entweder:

- **Ordner wählen**: den Home-Ordner des Agenten, zum Beispiel `~/.openclaw` oder `~/.hermes`.
- **Backup wählen**: ein Backup dieses Ordners als `.zip` oder `.tar.gz`.

Der Ordner oder das Backup wird auf deinem Gerät gelesen. Es werden nur die Dateien gesendet, die der
Import braucht. `.env` und `auth.json` werden nur gelesen, wenn du **API-Schlüssel einbeziehen** ankreuzt.

![Agent von OpenClaw importieren, mit Ordner wählen und Backup wählen](../assets/screenshots/de/import-an-agent-openclaw.webp)

## Von Grok Bot

Grok Bot hat keinen Export-Knopf. Deshalb schreibt ein Bot die Einrichtung aller Bots auf:

1. Wähle **Grok Bot**, wähle **Prompt kopieren** und schicke den Prompt an einen beliebigen Bot in
   Grok Bot. Er bittet den Bot, deine Bots aufzulisten, die anderen nach ihren Erinnerungen zu fragen und
   für jeden Bot Anweisungen, Erinnerungen, Skills, Routinen und verbundene Apps als `grok-bot-export`-JSON-Datei
   zu schreiben, alles in einer `.zip`-Datei, ohne etwas zu ändern und ohne Passwörter oder Schlüssel
   aufzunehmen.
   ![Agent von Grok Bot importieren, mit dem Prompt zum Kopieren und dem Feld für die Antwort](../assets/screenshots/de/import-an-agent-grok-prompt.webp)
2. Wähle **Datei wählen** für die `.zip`-Datei oder die Dateien, die er erstellt hat, oder füge seine
   ganze Antwort ein und wähle **Weiter**. Hat ein Bot seinen Export in mehrere Teile aufgeteilt: Wähle
   oder füge alle Teile zusammen ein.
3. Jeder Bot im Export ist angekreuzt. Nimm das Häkchen bei denen weg, die du nicht willst, und wähle
   **Importieren**. Jeder kommt mit dem herüber, was seine Prüfung standardmäßig ankreuzen würde. Öffne
   einen Bot mit seinem Pfeil, um seine Auswahl zu prüfen und zu ändern, bevor er importiert wird. Lassen
   sich einige Bots nicht importieren, werden die anderen trotzdem importiert, und die Liste nennt für
   jeden übrigen Bot den Grund.
   <!-- nicht geprüft: Bild fehlt (import-an-agent-bot-list), braucht einen Agenten-Export zum Importieren -->

Exporte, die für die Grok-Bot-Importer von Hermes Agent oder OpenMausBot geschrieben wurden, verwenden
dasselbe Format und lassen sich hier ebenfalls importieren.

Routinen kommen pausiert herüber, mit dem passenden Auslöser:

| Grok-Bot-Auslöser                  | Wird zu                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------- |
| Zeitplan                           | Demselben Zeitplan                                                          |
| Webhook, Linear, Sentry, PagerDuty | Einem Webhook-Auslöser                                                      |
| GitHub                             | Einem Git-Ereignis-Auslöser                                                 |
| Slack                              | Einem Slack-Nachricht-Auslöser, wenn dieser Server Slack hat                |
| E-Mail                             | Einem E-Mail-Auslöser für Post von dir, wenn dieser Server E-Mails empfängt |

Schalte jede Routine in Grok Bot aus, bevor du sie hier einschaltest, damit sie nicht doppelt läuft. Richte
die Quelle einer Webhook- oder Git-Routine auf die Adresse, die ihr Auslöser hier zeigt. Gib dem Bot eine
E-Mail-Adresse, bevor eine E-Mail-Routine laufen kann, und verbinde ihn mit Slack, bevor eine
Slack-Routine laufen kann. Der Prompt einer Ereignis-Routine beginnt mit ihrem ursprünglichen Auslöser und
Details wie dem Kanal oder dem Repository, damit der Bot weiß, wofür sie gedacht war.

Routinen, deren Zeitplan nicht gelesen werden konnte oder deren Ereignis dieser Server nicht empfängt,
werden dem neuen Bot übergeben: Sein Chat öffnet sich mit ihnen, mit ihrem Auslöser und der vollständigen
Anweisung, zusammen mit den Apps, die du neu verbinden musst. Sag dem Bot, welche er einrichten soll.
Nichts läuft, bevor du das tust, und für sie wird nichts zu seinen Erinnerungen hinzugefügt. Verbundene
Apps mit einer Remote-MCP-Adresse werden zu MCP-Servern, bei denen du dich neu anmeldest. Chats, Dateien
auf dem Computer des Bots und Anmeldungen bleiben in Grok Bot.

## Von PaiBot

Mit **Exportieren** bei einem Bot speicherst du seine Einrichtung als Datei, zum Beispiel um sie von einem
anderen PaiBot-Server oder -Konto herüberzubringen. Um mehrere Bots auf einmal zu speichern, öffne die
Einstellungen des Spaces und wähle **Exportieren** neben **Bots**: Kreuze die Bots an, oder eine Gruppe, um
alle ihre Bots anzukreuzen, und du bekommst eine `.zip`-Datei mit der Export-Datei jedes Bots darin. Ein Bot,
der zu groß für Agent importieren ist oder der sich nicht exportieren lässt, wird stattdessen genannt, und
nichts wird heruntergeladen.

<!-- nicht geprüft: Bild fehlt (import-an-agent-space-export), braucht einen zweiten Space zum Exportieren -->

1. Wähle **PaiBot** und wähle **Bot-Exporte auswählen** für eine oder mehrere Export-Dateien (je bis zu
   16 MiB) oder `.zip`-Dateien davon. Jeder Export in einer `.zip`-Datei ist ein eigener Bot. Andere Dateien
   darin werden übersprungen, außer einer Datei, die wie ein Export benannt ist (`…-export.json`) und zu
   groß ist oder sich nicht lesen lässt: Sie wird mit dem Grund aufgelistet. Ein Import nimmt bis zu 100
   Bots und etwa 4 Millionen Zeichen auf. Nimm bei einer großen `.zip`-Datei also bei einigen Bots das
   Häkchen weg und importiere den Rest danach.
   ![Agent von PaiBot importieren, mit dem Knopf zum Wählen der Bot-Exporte](../assets/screenshots/de/import-an-agent-paibot-exports.webp)
2. Ein Export öffnet seine Prüfung. Mehrere werden aufgelistet, alle angekreuzt, wie bei Grok Bot: Wähle
   **Importieren** oder öffne einen mit seinem Pfeil, um ihn zuerst zu prüfen. Eine gewählte Datei, die
   keinen Export enthält, wird mit dem Grund aufgelistet, und die anderen werden trotzdem importiert. Die
   Liste bleibt offen, bis jeder Bot darin importiert ist oder du **Fertig** wählst.

Der neue Bot wird in dem Space angelegt, den du geöffnet hast, mit Name, Beschreibung, Anweisungen,
Farbe und Avatar-Stil des exportierten Bots, seinen Erinnerungen und seinen Routinen, pausiert. Die Dateien
auf dem Computer des Bots und sein Chatverlauf werden auf deinem Gerät gelesen, aber nie gesendet, und
**Nicht importiert** listet sie auf.

Ein Export enthält keine Skills, Modelleinstellungen, Enddaten von Routinen oder Ereignis-Auslöser. Deshalb:

- Eine Routine mit Zeitplan kommt pausiert mit diesem Zeitplan herüber, ohne ein Ereignis, bei dem sie
  ebenfalls lief.
- Eine Routine, die nur bei einem Ereignis läuft, hat keinen Zeitplan zum Importieren. Sie geht deshalb in
  den Chat des neuen Bots, wie bei Grok Bot.
- Eine Routine, die einmal läuft, behält keine Laufzeit. Sie geht deshalb in den Chat, damit du sie neu
  einstellst.
- Gib jeder Routine nach dem Import ihr Enddatum neu.

## Von einem anderen Assistenten

Für ChatGPT, Claude, Gemini oder jeden anderen Assistenten:

1. Wähle **Anderer Assistent**, wähle **Prompt kopieren** und schicke den Prompt an deinen alten
   Assistenten. Er bittet ihn, seinen Namen, seine Anweisungen, das, was er sich über dich merkt, und die
   Vorgehensweisen, denen er folgt, aufzuschreiben.
2. Füge seine Antwort ein und wähle **Weiter**, oder wähle **Datei wählen**, wenn er dir eine `.md`-Datei
   gegeben hat.
   ![Import von einem anderen Assistenten, mit dem Prompt zum Kopieren und dem Feld für die Antwort](../assets/screenshots/de/import-an-agent-other-assistant.webp)

## Auswählen, was mitkommt

Bevor etwas erstellt wird, gibst du dem Bot einen Namen und siehst, was der Import gefunden hat, eine Zeile
pro Art von Eintrag. Anfangs ist alles angekreuzt. Öffne eine Zeile, um ihre Einträge zu lesen, und nimm
das Häkchen weg bei dem, was du nicht willst:

| Eintrag                                             | Wird zu                                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Anweisungen (`SOUL.md`, `AGENTS.md`, …)             | Den Anweisungen des neuen Bots                                                                |
| Erinnerungen (`MEMORY.md`, `USER.md`, Tagesnotizen) | Den Erinnerungen des Bots oder Erinnerungen, die alle deine Bots teilen                       |
| Skills                                              | Skills in der Bibliothek, die alle deine Bots teilen                                          |
| Modell                                              | Dem Modell des Bots, wenn du diesen Anbieter verbunden hast oder seinen Schlüssel importierst |
| MCP-Server                                          | MCP-Servern, bei denen der Bot vor der Nutzung fragt                                          |
| Geplante Aufgaben, Grok-Bot- und PaiBot-Routinen    | Routinen, pausiert, bis du sie einschaltest                                                   |
| API-Schlüssel                                       | Modellverbindungen, nur wenn du **API-Schlüssel einbeziehen** ankreuzt                        |

Routinen kommen pausiert herüber, und der Bot fragt, bevor er einen MCP-Server benutzt. Ein Skill, der Code
oder Dateien enthält, unveränderte Standardwerte, die der alte Agent geschrieben hat, und Text, der aussieht,
als enthielte er einen Schlüssel, sind anfangs nicht angekreuzt. **Nicht importiert** listet auf, was
weggelassen wurde und warum, zum Beispiel Dateien, die nur die alte Laufzeit nutzt.

<!-- nicht geprüft: Bild fehlt (import-an-agent-review), braucht einen Agenten-Export zum Importieren -->

## Nach dem Import

Der neue Bot öffnet sich mit einer Checkliste für alles, was noch dich braucht, zum Beispiel ein Zugang,
den ein MCP-Server braucht, oder eine pausierte Routine. Jeder Eintrag führt dorthin, wo du ihn abschließt.
Deine anderen Bots, auch Pai, bleiben unverändert.

<!-- nicht geprüft: Bild fehlt (import-an-agent-checklist), braucht einen Agenten-Export zum Importieren -->
