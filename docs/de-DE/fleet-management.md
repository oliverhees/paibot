<!-- Übersetzt aus docs/fleet-management.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Bots, die Bots verwalten

[English](../fleet-management.md)

Ein Bot kann deine anderen aktiven Bots verwalten: Gruppen erstellen, die Seitenleiste ordnen, ihre
Anweisungen neu schreiben, ihr Modell wählen und ihnen Routinen planen. Das gilt für deine aktiven
Bots im aktuellen Space, egal wer sie erstellt hat. Du steuerst es pro Bot, und bei neuen Bots ist
es eingeschaltet.

## Einstellungen

Öffne die Einstellungen eines Bots und klappe **Erweitert** auf, um **Andere Bots verwalten** zu
ändern. Den Schalter gibt es in den Bot-Einstellungen im Web, in der Electron-Desktop-App (sie zeigt
die Web-Oberfläche) und auf dem Handy.

- Neue Bots starten mit eingeschaltetem Schalter. Das gilt auch für Bots, die ein anderer Bot
  erstellt hat, für Duplikate und für importierte Agenten. Duplikate übernehmen die Einstellung nicht
  vom Ursprungs-Bot. Bestehende Bots behalten ihre Einstellung.
  [**Daten importieren**](./account.md) stellt die exportierte Einstellung wieder her.
- Die Einstellung wird bei jedem Tool-Aufruf neu geprüft. Schaltest du sie aus, wirkt das sofort.
- Subagenten bekommen keines der Tools zur Bot-Verwaltung, nicht einmal `list_fleet`.

<!-- nicht geprüft: Bild fehlt (fleet-management-setting), der Schalter war in der Screenshot-Instanz nicht sichtbar -->

## Welche Läufe die Tools zur Bot-Verwaltung nutzen dürfen

Nur Läufe, die du gestartet hast: eine Nachricht, die du in der App oder aus einer verknüpften
Chat-App geschickt hast, eine Wiedervorlage zu deiner Nachricht, das Ende eines Anrufs oder eine deiner
Routinen. Läufe, die durch die Nachricht eines anderen Bots, durch eine andere Person in einem
Nachrichtenkanal, durch einen Spawn, durch Tickets oder einen Webhook gestartet wurden, können die
Tools zur Bot-Verwaltung nicht nutzen, auch `list_fleet` nicht. `update_bot` bleibt für Änderungen
am aufrufenden Bot verfügbar, kann aber keinen anderen Bot ändern.

In **Fragen** und **Auto** gilt: Sobald ein Lauf während der Arbeit eine Nachricht aus einem
Nachrichtenkanal oder einem Webhook erhält, braucht jede Änderung an den Bots, die er verwaltet, für
den Rest dieses Laufs eine Freigabe. Eine Auswahl **Immer erlauben** überspringt sie nicht.
**Nie fragen** führt sie aus. Eine Wiedervorlage zählt nur dann als deine, wenn du ihre
Ausgangsnachricht geschrieben hast.

## Tools

- `list_fleet`: listet aktive Bots, Gruppen und Bereiche auf und markiert die Bots, die der
  aufrufende Bot erstellt hat. Mit `bot_id` gibt es stattdessen nur die vollständigen Anweisungen
  und die aktuelle Version dieses Bots zurück.
- `create_group`: erstellt eine Gruppe aus vorhandenen Bots.
- `update_group`: benennt eine Gruppe um oder fügt Mitglieder hinzu und entfernt sie.
- `organize_bot`: setzt einen Bereich (`section`), entfernt ihn (`clear_section: true`) oder heftet
  einen Bot oder eine Gruppe an.
- `update_bot` mit `bot_id`: ändert Name, Beschreibung, Farbe und Benachrichtigungen eines anderen
  Bots. Das Avatarbild und die Anweisungen eines anderen Bots kann es nicht ändern. Ohne `bot_id`
  wirkt es wie bisher auf den aufrufenden Bot.
- `set_child_instructions`: ersetzt die Anweisungen eines anderen Bots. Der Bot gibt die Version mit,
  die er mit `list_fleet` gelesen hat.
- `set_child_bot_model`: setzt oder entfernt das Modell und die Denkstufe eines anderen Bots.
- `create_child_routine`: plant einen Prompt für einen anderen Bot oder startet ihn bei einem
  Webhook, einem Git-Ereignis, einer Chat-Nachricht oder einer E-Mail.
- `archive_bot`: archiviert einen anderen Bot, nachdem sein genauer Name bestätigt wurde. Sich selbst
  kann er nicht archivieren.

## Freigabe

In **Fragen** und **Auto** zeigen `set_child_instructions` und `set_child_bot_model` immer eine
Freigabekarte. Die automatische Prüfung und **Immer erlauben** überspringen sie nicht, und die Karte
bietet nur Erlauben oder Ablehnen an. `create_group`, `update_group`, `create_child_routine` und
`archive_bot` folgen wie jede andere Aktion dem Freigabemodus des Space. **Nie fragen** führt alle
aus. Bei Änderungen an Gruppen, Anweisungen, Modellen und Routinen zeigt die Karte, was tatsächlich
ausgeführt wird, aufgelöst vor der Pause:

- Gruppe erstellen: der Name und jedes Mitglied.
- Gruppe ändern: die hinzugefügten und entfernten Mitglieder und der neue Name.
- Anweisungen: der ganze neue Text, mit der alten und der neuen Länge.
- Modellwechsel: das aktuelle und das neue Modell (From und To, also von und nach) und eine Zeile
  Thinking (Denkstufe), wenn die Denkstufe gesetzt oder zurückgesetzt wird.
- Routine: der Prompt, die aufgelöste Zeit und die Ereignisse, die sie starten.

<!-- nicht geprüft: Bild fehlt (fleet-management-approval-card), braucht ein Modell, das die Anweisungen eines anderen Bots neu schreibt -->

Lässt sich die Anfrage nicht vollständig auf der Karte zeigen, wird sie abgelehnt statt
abgeschnitten. Ändern sich die Anweisungen, das Modell oder die Denkstufe des Bots, während die
Karte wartet, überschreibt eine Freigabe sie nicht. Der Bot muss dann neu fragen.

Standardmäßig brauchen `list_fleet`, `organize_bot` und `update_bot` keine Karte. Freigaberegeln des
Space können eine verlangen.

## Was ein Bot nicht kann

- Einen Bot endgültig löschen.
- Mit den Tools zur Bot-Verwaltung Geheimnisse lesen, anfordern oder ändern. Anweisungen,
  Profilfelder sowie Namen und Prompts von Routinen werden abgelehnt, wenn der Geheimnisfilter des
  Laufs darin Zugangsdaten erkennt.
- Die Berechtigungen, den Erinnerungsbereich, den Computer, die Stimme oder die App-Verbindungen
  eines anderen Bots ändern.
- Einen Bot zwischen Spaces verschieben. Jedes Tool wirkt innerhalb des Space und des Kontos des
  Laufs.
- Sich selbst aus der Gruppe entfernen, in der er gerade läuft.

## Grenzen

- Eine Gruppe hat 2 bis 10 Mitglieder.
- Anweisungen haben höchstens 20.000 Zeichen.
- `list_fleet` gibt höchstens 200 Bots und 100 Gruppen zurück und sagt, wenn das Ergebnis gekürzt
  ist.
- Ein Bot schreibt pro Lauf höchstens einmal Anweisungen für denselben Bot und muss die Version
  mitgeben, die er gelesen hat. Hat sich dieser Bot inzwischen geändert, wird die Änderung abgelehnt,
  und der Bot liest ihn neu.

## Verlauf, Ereignisse und Routinen

Änderungen an Anweisungen werden als Versionen im **Anweisungsverlauf** des Bots gespeichert, mit
dem Grund „Updated by“ (geändert von) und dem Namen des Bots, der sie vorgenommen hat.

Das Erstellen einer Gruppe hängt ein Ereignis `group.created` an den Thread des aufrufenden Bots
an. Das Ändern einer Gruppe hängt ein Ereignis `group.updated` an den Thread der Gruppe an.
Änderungen an einem Bot hängen `bot.updated` an den Thread dieses Bots an.

Routinen, die ein Bot für einen anderen Bot erstellt, verwaltest du in der Ansicht **Routinen**
dieses Bots. Der verwaltende Bot kann die Routinen eines anderen Bots weder auflisten noch abbrechen.
