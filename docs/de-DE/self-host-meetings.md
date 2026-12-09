<!-- Übersetzt aus docs/self-host-meetings.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Meeting-Bots

[English](../self-host-meetings.md)

Ein Meeting-Bot kann an Arbeitsmeetings in Zoom, Google Meet oder Microsoft Teams teilnehmen und ein Transkript mit Sprechernamen zurückbringen. Öffne **Meetings** im Chat des Bots und gib den Link für Teilnehmende ein. Nutze ein Meeting, in dem du Ton aufnehmen und ein Transkript erstellen darfst. Lass den Bot aus dem Warteraum herein, wenn du gefragt wirst, und erteile die Aufnahme-Erlaubnis der Meeting-Plattform.

Bei neuen Teilnahmen aus aktualisierten Clients wird das Transkript mit Sprechernamen mit dem Space geteilt und erscheint unter **Artefakte** für diesen Bot. Frag den Bot in seinem normalen Chat nach dem Gespräch. Er sieht, dass das Meeting beendet ist, während das Transkript noch verarbeitet wird, und kann es lesen, sobald es fertig ist. Das Mitglied, das das Meeting gestartet hat, kann das Original unter **Meetings** öffnen oder löschen. Wer das Original löscht, entfernt auch sein Artefakt. Um ein älteres Transkript hinzuzufügen, öffne es und wähle **Transkript mit Space teilen**. Meetings gibt es im Web, auf dem Desktop und auf dem Handy.

## Ein Deployment einrichten

Setze dieselbe Konfiguration des Meeting-Anbieters bei API und Worker.

| Einstellung                 | Wert                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| `MEETING_PROVIDER`          | `recall` für Recall.ai. Leer lassen, um neue Teilnahmen abzuschalten.                         |
| `MEETING_API_KEY`           | API-Zugangsdaten aus dem Workspace des Anbieters.                                             |
| `MEETING_REGION`            | Region des Workspace.                                                                         |
| `MEETING_WEBHOOK_SECRET`    | Signaturgeheimnis für die Status-Webhooks des Workspace.                                      |
| `MEETING_WEBHOOK_SIGNATURE` | Standard ist `webhook`. Setze `svix` für ältere Workspaces, die Endpunkt-Geheimnisse nutzen.  |
| `MEETING_SPACE_IDS`         | `*` für jeden Space oder eine Liste von Space-IDs. Leer lassen, damit kein Space Zugriff hat. |

Trenne Space-IDs mit Kommas. Zugriff für die ganze App gilt auch für Spaces, die nach dem Deployment entstehen.

Richte den Status-Webhook auf `/api/meetings/events` an deinem öffentlichen API-Origin ein. Abonniere die Lebenszyklus-Ereignisse des Bots, `recording.done`, `recording.failed`, `transcript.done` und `transcript.failed`. Für Aufnahme und Transkription fallen im Workspace des Betreibers Kosten pro Minute an. Jeder Space kann pro UTC-Tag bis zu 20 Meetings nutzen oder reservieren. Ein Meeting kann bis zu zwei Stunden aufnehmen.

Der Server richtet eine reine Tonaufnahme und 24 Stunden Aufbewahrung beim Anbieter ein. Sobald PaiBot das Transkript importiert hat, verlangt es, dass der Anbieter seine Kopie der Aufnahme löscht. PaiBot speichert das Transkript nach der Regel des Spaces zur Inhaltsverschlüsselung.

## Testen, ohne einem externen Meeting beizutreten

Setze `MEETING_PROVIDER=emulator` in einem Entwicklungsprozess. Der Emulator lässt den Bot sofort herein und liefert ein künstliches Transkript, nachdem du **Meeting verlassen** gewählt hast.

Führe den Web-Ablauf über den lokalen Emulator so aus:

```sh
pnpm test:e2e -- --spec=meeting-transcript.spec.ts
```

## Kamera mit Logo und Live-Stimme hinzufügen

Setze `MEETING_PUBLIC_ORIGIN` bei API und Worker auf den öffentlichen HTTPS-Origin, unter dem die API läuft. Der Meeting-Bot zeigt dann das PaiBot-Zeichen und seinen Namen in der Kamera. Erzeuge mit `openssl rand -hex 32` einen eigenen `MEETING_SIGNING_KEY` und setze ihn bei API und Worker auf denselben Wert. Er signiert den Zugriff auf die Kameraseite. Der Meeting-Anbieter braucht Zugriff auf `/api/meetings/media` und die zugehörigen Dateien unter diesem Origin.

Schalte `MEETING_LIVE_VOICE=true` bei API und Worker ein, damit der Bot zuhört und antwortet, wenn er angesprochen wird. Bots mit Stimme sagen den Teilnehmenden im Meeting-Chat, dass sie Sprache live verarbeiten und laut antworten können. Richte serverseitige Spracherkennung, Sprachausgabe und ein Modell für den Bot ein. Die Live-Stimme nutzt diese Verbindungen und ihre Nutzungsgrenzen. Der Bot bekommt das zuletzt Gesprochene im Meeting als Kontext für seine Antworten. Die Kameraseite hält diesen Kontext, solange sie verbunden ist, und verwirft ihn, wenn sie neu lädt. Das Transkript nach dem Meeting wird unabhängig davon importiert. Es enthält die gesprochenen Antworten des Bots, soweit der Meeting-Anbieter sie zuordnen kann.

## Meetings aus dem Kalender planen

Auf dem Desktop öffnet die Kalender-Anmeldung den Browser des Systems und kehrt danach zu PaiBot zurück. Die Anmeldung auf dem Desktop braucht einen öffentlichen HTTPS-Web-Origin.

Setze `MEETING_CALENDAR_CLIENT_ID` und `MEETING_CALENDAR_CLIENT_SECRET` bei API und Worker, um die Planung aus dem Kalender einzuschalten. Beide brauchen außerdem denselben eigenen `MEETING_SIGNING_KEY`, auch wenn die Kamera mit Logo aus ist. Lege für das Deployment eine Google-OAuth-Webanwendung an, schalte die Google Calendar API ein und trage `/api/meetings/calendar/oauth/callback` am Web-Origin als Weiterleitungs-URI ein. Fordere die Scopes für schreibgeschützte Kalendertermine und für die E-Mail-Adresse an. Der Meeting-Anbieter bekommt das OAuth-Refresh-Token, um den Hauptkalender abzugleichen. PaiBot speichert die Verbindungs-ID des Anbieters und deine Auswahl an Terminen. Siehe die [Anleitung zur Einrichtung von Google Calendar](https://docs.recall.ai/docs/calendar-v2-google-calendar).

Sende die Webhooks `calendar.update` und `calendar.sync_events` an `/api/meetings/calendar/webhook` am öffentlichen API-Origin. Nutze das Signaturgeheimnis des Workspace. Nutzt dein Workspace noch ältere Svix-Geheimnisse je Endpunkt, setze `MEETING_CALENDAR_WEBHOOK_SECRET` auf das Signaturgeheimnis des Kalender-Endpunkts.

Öffne in der Ansicht **Meetings** eines Bots **Automatisch beitreten**, verbinde Google Calendar und wähle ein einzelnes Meeting oder seine Serie. **Dieses Meeting überspringen** setzt eine Serie für diesen einen Termin außer Kraft. **Dieser Serie nicht mehr beitreten** entfernt für diesen Bot auch einzeln gewählte Termine der Serie. Die Markierung **Geplant** bestätigt, dass der Anbieter einen Bot reserviert hat. Zulassung als Gast und Aufnahme-Erlaubnis gelten weiterhin. PaiBot reserviert Meetings in den nächsten 14 Tagen und verlängert eine Serie, während dieses Fenster weiterwandert. Jeder Space kann pro UTC-Tag bis zu 20 Meetings nutzen oder reservieren. Eine Teilnahme von Hand zählt außerdem die Meetings der letzten 24 Stunden. **Space-Limit erreicht** markiert einen gewählten Termin, der noch eine Reservierung braucht. Verknüpfte Kalender mit demselben gewählten Bot teilen sich pro Termin eine geplante Teilnahme. Die Auswahl der Person, der die Sitzung gehört, entscheidet, ob das fertige Transkript unter den Artefakten des Spaces erscheint. Zieht sie sich zurück, bevor der Bot beitritt, kann PaiBot die Reservierung an ein aktives Mitglied weitergeben, das diesen Termin noch gebucht hat.

Bevor du Kalender-Zugangsdaten entfernst oder den Meeting-Anbieter wechselst, trenne die Kalender, die zu den alten Zugangsdaten gehören. Das Löschen von Konto, Organisation und Space verlangt ein bestätigtes Aufräumen der Kalender, bevor die Abrechnung gekündigt oder Inhalte entfernt werden. Schlägt die Kündigung der Abrechnung fehl und du behältst Konto oder Organisation, verbinde den Kalender neu und wähle seine Meetings noch einmal.

Um Verbindung und Planung mit dem lokalen Emulator zu testen, führe aus:

```sh
pnpm test:e2e -- --spec=meeting-calendar.spec.ts
```
