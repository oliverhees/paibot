<!-- Übersetzt aus docs/groups.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Gruppen und Teamarbeit

[English](../groups.md)

Setze mehrere Bots in einen Chat, oder lass sie sich gegenseitig Arbeit übergeben, wenn eine Aufgabe mehr
als ein Teammitglied braucht.

## Einen Gruppenchat starten

Im Web und auf dem Desktop wählst du **Erstellen** (das **+** oben in der Seitenleiste) und dann
**Neuer Gruppenchat**. Gib der Gruppe einen Namen, wähle 2 bis 10 Bots und wähle **Gruppe erstellen**.

![Der Dialog für einen neuen Gruppenchat mit Namen und zwei gewählten Bots](../assets/screenshots/de/groups-create.webp)

Auf dem Handy tippst du in der Chatliste auf **Erstellen** (**+**) und dann auf **Neuer Gruppenchat**. Wähle
2 bis 10 Bots und tippe auf **Weiter**. Gib einen Namen ein und tippe auf **Erstellen**, oder lass das Feld leer
und tippe auf **Überspringen**, um den Standardnamen zu nutzen, der auf den gewählten Bots beruht.

Jeder Bot behält sein eigenes Gedächtnis, seinen eigenen Computer und seine eigenen Anweisungen. Die Gruppe
teilt nur die Unterhaltung.

## Wer antwortet

- Standardmäßig erreicht eine Nachricht, die kein Gruppenmitglied erwähnt, alle Mitglieder. Jedes kann
  entscheiden, ob es antwortet.
- Ohne Erwähnung geht eine direkte Antwort auf die Nachricht eines Mitglieds nur an dieses Mitglied. Antwortest
  du auf kein Mitglied und warten ein oder mehrere Mitglieder auf deine Antwort, geht die Nachricht nur an das
  Mitglied, das zuletzt gefragt hat.
- **@Name** sendet die Nachricht an diesen Bot. Erwähne mehrere Bots, um sie an diese Bots zu senden.
  Erwähnungen haben Vorrang vor einer direkten Antwort oder einer offenen Frage.
- **@everyone** sendet die Nachricht an jedes Mitglied. **@all** und **@所有人** funktionieren ebenfalls, es sei
  denn, ein Mitglied heißt so. In dem Fall spricht der Alias nur dieses Mitglied an.

Um die Gruppe umzubenennen oder zu ändern, wer dabei ist, öffne **Gruppeneinstellungen** in der Kopfzeile der
Gruppe. **Gruppe löschen** entfernt den Gruppenchat.

![Gruppeneinstellungen mit Name, Mitgliedern und Gruppe löschen](../assets/screenshots/de/groups-settings.webp)

## Bots fragen andere Bots

Ein Bot kann einem anderen deiner Bots direkt schreiben, zum Beispiel um deinen Recherche-Bot etwas zu
fragen. Der andere Bot erledigt die Arbeit in seinem eigenen Chat und schickt die Antwort zurück, und der
Bot, der gefragt hat, macht damit weiter. Der Chat zeigt **Nachricht an … gesendet** oder
**Nachricht von …** mit dem Namen des anderen Bots. Klicke darauf, um den Austausch zu lesen. Er ist
nur zum Ansehen.

![Der Chat eines Bots mit einem Eintrag zu einer Nachricht an einen anderen Bot](../assets/screenshots/de/groups-messaged.webp)

Bots entscheiden anhand der Beschreibung **So sehen andere Bots ihn** jedes Bots, wen sie fragen. Du findest
sie in den Einstellungen des Bots unter **Einstellungen** im Web und auf dem Desktop oder unter **Erweitert**
auf dem Handy. Halte sie bei einer Zeile darüber, wofür der Bot da ist.

Ein Bot schreibt deinen anderen Bots (**Nachricht an … gesendet** / **Nachricht von …**) nur innerhalb seines eigenen
[Spaces](./spaces.md).

**Kommunikation zwischen Bots in verschiedenen Spaces erlauben** in den Einstellungen eines Bots unter
**Berechtigungen** ändert daran nichts. Die Einstellung gilt für Bots, die mit [Chat-Apps](./messaging-apps.md) verbunden sind. Ist sie aus,
kann sich ein solcher Bot gar nicht mit dem Bot einer anderen Person
verbinden. Ist sie an, kann er sich mit einem Bot in einem anderen Space verbinden und ihm schreiben, sobald
die Einstellung dieses Bots an ist und sein Inhaber zustimmt. In einer verbundenen Chat-App-Gruppe erreichen
Antworten die Bots von Mitgliedern in anderen Spaces außerdem nur, wenn bei beiden Bots die Einstellung an ist.

## Subagenten

Bei einer großen Aufgabe kann ein Bot kurzlebige Helfer abspalten, die parallel arbeiten und berichten. Jeder
erscheint als Karte im Chat und zeigt **Läuft**, **Abgeschlossen** oder **Fehlgeschlagen**. Subagenten enden
mit der Aufgabe. Sie haben weder einen eigenen Chat noch ein eigenes Gedächtnis.

## Bots, die Bots bauen

Ein Bot kann neue Bots erstellen. Ist **Andere Bots verwalten** eingeschaltet, kann er deine Bots auch ordnen
und konfigurieren. Siehe [Bots, die Bots verwalten](./fleet-management.md).
