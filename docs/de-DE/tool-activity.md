<!-- Übersetzt aus docs/tool-activity.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Tool-Aktivität

[English](../tool-activity.md)

Antworten von Bots in der Web-App und in der Electron-Desktop-App können eine kleine Karte zeigen.
Sie listet die Tools auf, die der Bot während des Laufs aufgerufen hat.

## Verhalten

- Standardmäßig aus, damit Chats übersichtlich bleiben. **Einstellungen → Allgemein → Chat →
  Tool-Aktivität anzeigen** schaltet sie ein. Ist nichts gespeichert, gilt das als aus. Nur ein
  gespeichertes „an“ zeigt die Karten.
- Die Auswahl wird im lokalen Speicher des Browsers gespeichert (`paibot.showToolActivity`). Sie
  gilt also nur für diesen Browser oder diese Desktop-Installation. Sie wird nicht im Konto
  gespeichert und nicht zwischen Geräten abgeglichen.
- Solange ein Lauf aktiv ist, ist die Karte zuerst geöffnet und listet die letzten sechs Schritte
  auf, mit der Zahl der früheren Schritte. Ein Schritt kann für wiederholte Aufrufe desselben Tools
  stehen.
- Klappst du eine aktive Karte zu, bleibt sie zu, solange diese Karte angezeigt wird. Bekommt eine
  Nachricht, die nur aus Tool-Aufrufen besteht, erzählenden Text dazu, wandert die Karte in eine
  Antwortblase und öffnet sich wieder.
- Ist der Lauf fertig, klappt die Karte auf eine Zeile mit der Zahl der Tools und der Dauer
  zusammen. Klappst du sie auf, listet sie jeden Schritt auf.
- Eine Bot-Nachricht, die bisher nur Tool-Aufrufe enthält, erscheint als schmale Zeile zwischen den
  Nachrichten, nicht als Chatblase.
- Ist die Einstellung aus, sind Tool-Aufrufe verborgen, und nur die geschriebene Antwort des Bots
  ist zu sehen.

![Einstellungen, Allgemein, Chat, mit Tool-Aktivität anzeigen](../assets/screenshots/de/tool-activity-setting.webp)
<!-- nicht geprüft: Bild fehlt (tool-activity-live-card), braucht einen Lauf, der gerade arbeitet -->
![Eine fertige Antwort eines Bots mit zugeklappter Karte zur Tool-Aktivität](../assets/screenshots/de/tool-activity-finished-card.webp)

Die Einstellung ändert nur, was der Client anzeigt. Die Thread-Ereignisse, die gespeicherten
Nachrichten und die API-Antworten sind gleich, ob sie an oder aus ist.

## Plattformen

| Oberfläche       | Stand                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Web              | Unterstützt                                                                                                     |
| Electron-Desktop | Unterstützt (zeigt die Web-Oberfläche und speichert die Auswahl in ihrem eigenen lokalen Speicher)              |
| Expo-Mobil       | Nicht enthalten. Die mobile App blendet Tool-Aktivität weiterhin aus, wie bisher. Dort ändert sich also nichts. |

## Tests

- Unit-Tests: `apps/web/src/components/messages/ToolActivityDisclosure.test.tsx`,
  `apps/web/src/lib/chat/tool-activity-preference.test.ts`,
  `apps/web/src/lib/chat/tool-activity-view.test.ts` und
  `apps/web/src/pages/settings/AccountSettingsOverlay.test.tsx`.
- UI-E2E mit Testdaten und Screenshots:
  [tool-activity.spec.ts](../../apps/web/e2e/chat/tool-activity.spec.ts) prüft aktive und fertige
  Läufe mit eingeschalteter Tool-Aktivität in Desktop- und Handybreite. Ein eigener Test in
  Desktopbreite prüft, dass Tool-Aktivität standardmäßig verborgen ist und nach dem Einschalten der
  Einstellung erscheint.
