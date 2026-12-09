<!-- Übersetzt aus docs/models.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Modelle

[English](../models.md)

Wähle, mit welchen KI-Modellen deine Bots denken: mit deinem eigenen Abonnement, deinem eigenen
API-Schlüssel oder einem Modell, das du selbst betreibst.

## Einen Anbieter verbinden

Öffne **Einstellungen → Modelle**. Wähle unter **Anbieter hinzufügen** einen Anbieter und verbinde
ihn:

- **Sign in with ChatGPT**, um das Codex-Kontingent eines passenden Tarifs zu
  nutzen.
- **API-Schlüssel verbinden** für OpenAI, Anthropic, Google, OpenRouter und viele weitere.
- **URL eines OpenAI-kompatiblen Servers** für ein Modell, das du selbst betreibst, etwa Ollama oder
  vLLM auf deinem eigenen Rechner. Füge die Adresse ein, die Modelle werden automatisch gefunden;
  wähle eines aus. Wird keines gefunden, wähle **Erneut versuchen**. Unter **Erweitert** kannst du das
  Protokoll und eigene Header festlegen. Nach dem Verbinden öffnest du das Modell unter dem Anbieter
  und stellst sein **Kontextlimit**, **Unterstützt Bilder** und **Supports thinking** (unterstützt
  Denken) ein.

![Einstellungen, Modelle, mit der Liste der Anbieter zum Hinzufügen](../assets/screenshots/de/models-add-provider.webp)

Bei projektbezogenen Verbindungen gibst du neben dem API-Schlüssel die **Projekt-ID** und die
**Region** an. Nimm die Region, in der dein Modell verfügbar ist; das Formular beginnt mit
`global`. Diese Einstellungen gehören zu jeder einzelnen Verbindung. Sie gelten sowohl beim Prüfen
des Schlüssels als auch beim Ausführen eines Bots.

Verbundene Anbieter stehen unter **Anbieter** und sind in jedem [Space](./spaces.md)
verfügbar.

Du hast einen Tarif von ChatGPT, Claude, OpenCode oder einem anderen Anbieter? Siehe
[Modell-Abonnements](./model-subscriptions.md) für Verbindungsmöglichkeiten, getrennte
API-Abrechnung und Einschränkungen der Anbieter.

## Hauptmodell und Fallbacks

Das **Hauptmodell** nutzt jeder Bot, solange du nichts anderes wählst. Wähle **Fallback hinzufügen**,
um Ersatzmodelle aufzulisten. Fällt das Hauptmodell aus oder erreicht es ein Limit, wechselt der Bot
zum nächsten. Mit **Nach oben** und **Nach unten** legst du die Reihenfolge fest.

![Einstellungen, Modelle, mit Hauptmodell und Ersatzmodellen](../assets/screenshots/de/models-main-and-fallbacks.webp)

Jedes Modell hat eine Stufe für den **Denkmodus**, von **Minimal** bis **Max.**. Mehr Denken ist
langsamer und kostet mehr. Es hilft bei schwieriger Arbeit mit vielen Schritten.

## Freigabemodell

Das **Freigabemodell** prüft Aktionen von Bots, wenn die Freigaben auf **Auto** stehen. Ein
schnelles, günstiges Modell passt hier gut. Siehe [Freigaben](./approvals.md).

## Pro Bot und pro Routine

Damit ein Bot ein anderes Modell nutzt, öffne seine Einstellungen, klappe **Einstellungen** auf
(auf dem Handy **Erweitert**) und wähle sein **Modell** und seinen **Denkmodus**. Auch eine
[Routine](./routines.md) kann ein eigenes Modell haben, zum Beispiel ein günstigeres für
eine einfache tägliche Prüfung.

> [!TIP]
> Bots, die den Bildschirm des Computers nutzen, brauchen ein Modell, das Bilder lesen kann.
> Modelle, die das nicht können, sind in der Auswahl mit **Kann keine Bilder lesen** markiert.

## Nutzung

Im Web und auf dem Desktop zeigt **Einstellungen → Nutzung** Ausführungen, Token und Kosten pro
Modell. Auf dem Handy zeigen die **Einstellungen** eine Übersicht **Nutzung**. Für eine Aufteilung
nach Modell tippst du in einem Bot-Chat am Anfang eines Entwurfs `/` und wählst **Einstellungen:
Nutzung**.

![Einstellungen, Nutzung, mit Läufen, Tokens und Kosten je Modell](../assets/screenshots/de/models-usage.webp)

## Wire-Protokoll für kompatible Server

OpenAI-kompatible Verbindungen verwenden standardmäßig Chat Completions. Für einen Endpunkt, der ein
anderes Protokoll anbietet, akzeptiert der gemeinsame RPC `models/connect` zusammen mit `provider:
"openai-compatible"`, `baseUrl` und `modelId` den Wert `apiProtocol: "responses"` (OpenAI Responses
API) oder `apiProtocol: "anthropic-messages"` (Anthropic Messages API). Mit
`apiProtocol: "chat-completions"` wechselst du zurück. Die Einstellungsseiten bieten dieselbe Wahl
als **Protokoll** an, wenn eine eigene Server-URL verbunden wird. Diese optionale API-Einstellung
gilt für eine gespeicherte Verbindung. Sie ändert keine anderen Verbindungen und braucht keine
Umgebungsvariable. Wer über die API die Basis-URL ändert, ohne ein Protokoll anzugeben, setzt es auf
Chat Completions zurück.
Anthropic Messages liest den Schlüssel mit den eigenen Headern von Anthropic und sendet an
`/v1/messages`. Die Basis-URL bleibt deshalb die Server-Wurzel, mit oder ohne `/v1`. Für jedes
Protokoll gelten dieselben Prüfungen: Zustimmung für private Endpunkte, HTTPS, Weiterleitungen und
eigene Header.
