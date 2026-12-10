<!-- Übersetzt aus docs/voice-and-calls.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Sprache und Anrufe

[English](../voice-and-calls.md)

Sprich mit Deinen Bots, statt zu tippen, lass Dir Antworten vorlesen oder ruf sie an.

## Einen Sprachanbieter einrichten

Dein Server stellt vielleicht eine Standard-Sprachverbindung bereit. Um Deine eigene zu nutzen, öffne
**Einstellungen → Stimme**, wähle einen **Anbieter** und trage seinen **API-Schlüssel** ein:

- **ElevenLabs**, **OpenAI**, **Fish Audio** und **xAI** können sprechen und transkribieren. Ist xAI unter
  **Modelle** verbunden, mit einer SuperGrok- oder X-Premium-Anmeldung oder mit einem Schlüssel, lass den
  **API-Schlüssel** leer, um diese Verbindung zu nutzen.
- **OpenRouter** spricht und transkribiert mit Modellen vieler Anbieter. Ist OpenRouter unter **Modelle**
  verbunden, lass den **API-Schlüssel** leer, um diese Verbindung zu nutzen. Das **Sprachmodell** schlägt die Modelle
  vor, die OpenRouter auflistet, und jedes Modell hat eigene Stimmen. Ein Modell, das nur Roh-Audio liefert, wird in
  WAV umgewandelt und lässt sich deshalb trotzdem abspielen. Die Sprachausgabe wird über Dein OpenRouter-Konto
  abgerechnet; PaiBot erfasst diese Ausgaben nicht.
- **Mistral** spricht und transkribiert mit den Voxtral-Modellen von Mistral. Ist Mistral unter **Modelle**
  verbunden, lass den **API-Schlüssel** leer, um diese Verbindung zu nutzen. Eine Mistral-Verbindung mit Zero Data
  Retention wird nicht ausgeliehen, weil Sprachanfragen das nicht durchsetzen können; trage dann einen eigenen
  Schlüssel ein. Mistral listet seine Stimmen auf, und Du kannst auch eine Stimmen-ID eintippen. Ob eine Stimme
  Deutsch spricht, hängt von der Stimme ab. Sprachausgabe und Transkription werden über Dein Mistral-Konto
  abgerechnet; PaiBot erfasst diese Ausgaben nicht. Es gelten die Datenbedingungen von Mistral: Prüfe Verarbeitungsort
  und Trainings-Einstellung in Deinem Mistral-Konto. Ob Mistral Diktat aus dem Browser annimmt, ist noch nicht
  bestätigt.
- **Cartesia** kann nur sprechen.
- **Selbst gehostet** nutzt Deinen eigenen OpenAI-kompatiblen Sprachserver, zum Beispiel Kokoro oder Whisper. Gib
  seine **Server-URL** ein. Transkribiert ein anderer Server, trage ihn als **Transkriptionsserver-URL** ein, bei
  Bedarf mit eigenem **Transkriptions-API-Schlüssel**.
- **macOS** nutzt die Stimmen, die auf dem Mac installiert sind, auf dem Dein Server läuft, ohne Schlüssel. Es
  erscheint nur, wenn der Server auf einem Mac läuft.

Wähle dann eine **Stimme** und prüfe sie mit **Beispiel anhören**. Mit **Sprachmodell** und
**Transkriptionsmodell** wählst Du die Modelle des Anbieters.

![Einstellungen, Stimme, mit Anbieter und dem Feld für den API-Schlüssel](../assets/screenshots/de/voice-and-calls-provider.webp)

Die Stimm-Einstellungen gelten für jeden [Space](./spaces.md). Ein Space kann sie in seinen Einstellungen anpassen.

### Im Paket enthaltene Sprache

<!-- PaiBot: eigener Abschnitt. -->
<!-- nicht geprüft: Bild fehlt (voice-and-calls-hosted), braucht ein Deployment mit Sprach-Katalog -->

Bietet Dein Server Sprache zu einem Guthaben-Paket an, kannst Du sprechen und zuhören, ohne einen eigenen Schlüssel.
Sie steht zur Verfügung, solange Deine Organisation ein aktives Guthaben-Paket hat. Ohne Paket oder mit eigenem
Schlüssel gilt **Einstellungen → Stimme** wie oben beschrieben; eine Stimme, die Du selbst verbindest, hat immer
Vorrang vor der enthaltenen.

- **Was Du siehst:** **Einstellungen → Stimme** zeigt **In Deinem Paket enthaltene Sprache** mit dem Anbieter-Namen, den
  Dein Server dafür verwendet (standardmäßig **PaiBot Router**), und dem Namen der Stimme. Den Dienst dahinter sehen nur
  die Personen, die den Server betreiben.
- **Standardmäßig an:** Die enthaltene Sprache ist von Anfang an eingeschaltet. Du brauchst keinen eigenen
  Schlüssel. Möchtest Du lieber einen eigenen Anbieter nutzen, öffne unter dem Hinweis **Eigenen Anbieter
  verbinden (optional)** und verbinde ihn; diese Stimme hat dann Vorrang. Die Anbieter-Auswahl bleibt
  eingeklappt, bis Du sie öffnest, damit die Seite nicht so aussieht, als fehle ein Schlüssel.
- **Was sie kostet:** Sprechen, Zuhören und Anrufe gehen zulasten einer Sprach-Zulage von 20 % Deines monatlichen
  Paketpreises je Abrechnungszeitraum. Ist sie aufgebraucht, ruht die enthaltene Sprache bis zum nächsten Zeitraum;
  Dein eigener Schlüssel funktioniert weiter. Die Zulage gehört zu Deinem Paket: Sie verringert Dein Guthaben nicht.
- **Wo Du den Verbrauch siehst:** **Einstellungen → Nutzung** zeigt **Sprache (im Paket enthalten)**: den
  verbrauchten Betrag von dem Betrag, der in diesem Zeitraum gilt (zum Beispiel „0,01 € von 6,00 € genutzt“),
  dazu die Sekunden erkannter Sprache und die Zeichen gesprochener Sprache. Der Abschnitt erscheint nur, wenn
  Dein Konto die enthaltene Sprache hat. Er nennt keinen Anbieter und kein Modell.
- **Deine Einwilligung:** Sobald die enthaltene Sprache zum ersten Mal Text oder Aufnahmen weitergeben würde, bittet
  PaiBot Dich, die Datenweitergabe zu prüfen. Der Dialog nennt den Dienst, der die Daten erhält, sagt, an welchen
  Anbieter er weiterleitet, wenn der Server das hinterlegt hat, und verlinkt dessen Datenschutzerklärung. Vorher wird
  nichts gesendet.
- **Grenzen:** Du wählst aus den Stimmen, die der Server anbietet. Einen eigenen Sprach-Server kannst Du nicht auf die
  Adresse verbinden, die der Server für die enthaltene Sprache nutzt. Hinweis und eingeklappte Anbieter-Auswahl gibt es in
  der Web-App und in den Sprach-Einstellungen auf dem Handy; den Verbrauch zeigt nur die Web-App (das Handy hat
  keine Seite „Nutzung“). Der Hinweis auf dem Handy verweist deshalb auf Einstellungen → Nutzung in der Web-App.

## Sprechen statt tippen

Im Web und auf dem Desktop hältst Du das Mikrofon in der Nachrichteneingabe gedrückt und sprichst; zum Senden lässt Du
los. Schiebe nach oben, um die Aufnahme zu sperren, damit Du nicht weiter halten musst.

Auf dem Handy tippst Du auf das Mikrofon, um ins Nachrichtenfeld zu diktieren. Tippe auf **Diktieren beenden**, um
fertig zu sein, und prüfe oder sende dann den Text.

## Antworten hören

- Um eine einzelne Antwort zu hören, wähle an der Nachricht **Speak this reply**.
- Um jede Antwort eines Bots zu hören, öffne seine Einstellungen, klappe **Erweitert** auf und schalte
  **Antworten vorlesen** ein. Die **Stimme** daneben überschreibt Deine Standardstimme für diesen Bot.

<!-- nicht geprüft: Bild fehlt (voice-and-calls-read-aloud), braucht einen Sprachanbieter mit Schlüssel -->

## Einen Bot anrufen

Im Web und auf dem Desktop wähle oben im Chat **Anrufen**. Auf dem Handy öffne einen Eins-zu-eins-Chat mit einem Bot
und tippe auf die Wellenform-Schaltfläche **Anrufen** neben dem leeren Nachrichtenfeld. Gibt es etwas zu senden,
erscheint dort stattdessen **Senden**. Während eines Anrufs kannst Du
**Stummschalten**, das **Transkript** öffnen, den Anruf minimieren und die App weiter nutzen oder **Auflegen**. Das
Transkript bleibt danach im Chat.

<!-- nicht geprüft: Bild fehlt (voice-and-calls-call), braucht einen Sprachanbieter mit Schlüssel -->

Um während eines Anrufs die Sprache zu wechseln, schalte in **Einstellungen → Stimme** **Anrufsprache automatisch
erkennen** ein. Diese Einstellung gilt für neue Anrufe auf diesem Gerät. Sie nutzt den eingerichteten
Transkriptionsanbieter statt der Erkennung des Geräts oder Browsers und fragt nach, bevor Audio weitergegeben wird.
Welche Sprachen unterstützt werden und ob Kosten entstehen, hängt vom Anbieter ab.

Bots können auch Dich anrufen: Sag „Ruf mich um 5 an, um den Tag durchzugehen“, oder ein Bot ruft an, wenn Du
dieselbe Erinnerung mehrfach verpasst hast. Du siehst, dass der Bot Dich anruft; nimm an oder wähle **Ablehnen**. Ein
verpasster Anruf zeigt im Chat **Zurückrufen**.

## Auf dem Handy

Wähle **Gerätestimme** in den Einstellungen eines Bots, damit das Handy seine Antworten vorliest. Die automatische
Anrufsprache nutzt weiterhin den eingerichteten Anbieter, um Dein Mikrofon-Audio zu transkribieren.

Bei Anrufen bleibt das Mikrofon geschlossen, während der Bot spricht, und öffnet sich nach einer kurzen Pause wieder,
damit es die Antwort nicht aus dem Lautsprecher aufnimmt. Ist die App auf Englisch, folgt die Spracherkennung auf dem
Gerät der bevorzugten Sprache des Handys. Um die portugiesische Erkennung auf einem Handy zu nutzen, das auf Englisch
steht, wähle **Português (Brasil)** unter **Einstellungen → Allgemein → Sprache**.

Auf Android läuft ein Anruf bei ausgeschaltetem Bildschirm weiter.

## An einem Meeting teilnehmen

Öffne **Meetings** in einem Bot-Chat, um den Bot in ein Zoom-, Google-Meet- oder Microsoft-Teams-Arbeitsmeeting zu
schicken und ein Transkript mit Sprecherzuordnung zu bekommen. Wie Du einem Anruf beitrittst, das Transkript findest und
dazu Fragen stellst, steht unter [Meetings](./meetings.md).
