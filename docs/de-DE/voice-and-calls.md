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
