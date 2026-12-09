<!-- Übersetzt aus docs/bots-and-chats.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Bots und Chats

[English](../bots-and-chats.md)

Jeder Bot ist ein Teammitglied. Er hat einen durchgehenden Chat, eigene Anweisungen, ein eigenes Gedächtnis
und einen Computer, auf dem er arbeitet.

## Einen Bot erstellen

Deinen ersten Bot bekommst du automatisch bei der Anmeldung. Für einen weiteren wählst du **Erstellen**
(das **+** oben in der Seitenleiste) und dann **Neuer Bot**. Gib ihm einen Namen und wähle **Erstellen**.

![Der Dialog für einen neuen Bot mit dem Namensfeld](../assets/screenshots/de/bots-and-chats-create-bot.webp)

Sag ihm dann im Chat in einfachen Worten, was seine Aufgabe ist. Er fragt nach, was er noch braucht,
zum Beispiel eine Anmeldung oder eine App, die verbunden werden soll.

> [!TIP]
> Ein Bot pro Aufgabe funktioniert am besten: ein Posteingangs-Bot, ein Recherche-Bot, ein Bot für einen
> Kunden. Jeder behält seinen eigenen Verlauf und seine eigenen Erinnerungen und wird mit der Zeit besser
> in seiner Aufgabe.

### Mit einer Vorlage starten

**Bot-Vorlagen** sind fertige Bots für häufige Aufgaben: eine Morgenübersicht, Posteingang sortieren,
Pull-Request-Reviews und ein wöchentlicher Überblick über Themen, denen du folgst. Du öffnest sie über
**Vorlagen** unter **Apps verbinden** oder **Skills**. Jede Vorlage zeigt ein Beispiel dafür, was der Bot
sendet, und alles, was sie hinzufügt, bevor du **Bot erstellen** wählst.

Eine Vorlage fügt die Anweisungen des Bots hinzu, einen Skill in deiner Bibliothek und eine Routine, die
pausiert bleibt, bis du sie einschaltest. Es wird nichts für dich verbunden: Der neue Chat fragt nach den
Apps, mit denen der Bot arbeitet. Wo es geht, funktioniert er auch ohne sie. Wenn du dieselbe Vorlage
noch einmal erstellst, öffnet sich der Bot, den du schon angelegt hast.

![Bot-Vorlagen unter Apps verbinden](../assets/screenshots/de/bots-and-chats-templates.webp)

## Mit dem Bot sprechen

Tippe im Eingabefeld und drücke Enter. Du kannst weiter schreiben, während ein Bot arbeitet. **Stoppen**
beendet den aktuellen Lauf.

- **Datei anhängen** fügt Dateien und Bilder hinzu. Kann das Modell des Bots keine Bilder lesen, kannst du
  das Bild trotzdem als Datei schicken, damit der Bot damit arbeitet.
- Tippe **@**, um einen anderen Bot, eine Gruppe, eine Routine oder eine verbundene App zu erwähnen.
- Tippe **/** am Anfang einer Nachricht, um einen [Skill](./skills.md) zu nutzen.
- Fahre über eine Nachricht, um zu **Reagieren**, zu **Antworten** oder zu **Kopieren**. Markiere Text in
  einer Antwort, um nur diesen Teil zu zitieren.
- Halte das Mikrofon gedrückt, um zu sprechen statt zu tippen. Siehe
  [Sprache und Anrufe](./voice-and-calls.md).

![Der Chat eines Bots mit der @-Erwähnungsliste im Nachrichtenfeld](../assets/screenshots/de/bots-and-chats-composer.webp)

Bots antworten mit formatiertem Text, Tabellen, Diagrammen, Dateien und [Seiten](./pages.md).
Dateien, die sie senden, öffnen sich in einer Vorschau und lassen sich herunterladen. Jede Datei, die ein
Bot gesendet hat, steht außerdem unter **Artefakte** im Kontomenü. Bots finden Dateien, die du ihnen vor
langer Zeit geschickt hast. „Der Mietvertrag, den ich dir geschickt habe“ funktioniert also, ohne ihn
noch einmal zu senden.

Bei Einkaufsfragen können Bots bis zu zehn Produkte im Chat zeigen, jedes mit mindestens einem Foto und,
wenn vorhanden, mit Preisen, Bewertungen, Shops und Links. Die Produkte erscheinen als Karten, die seitlich
scrollen. Laden die Fotos eines Produkts nicht, zeigt seine Karte den Buchstaben des Shops. Im Web kannst
du auf jeder Karte durch bis zu fünf Fotos blättern. Die mobile App zeigt das erste Foto, das lädt. Die
Fotos folgen der Einstellung **Webbilder automatisch laden**: Solange sie aus ist, zeigen die Karten den
Buchstaben des Shops, und ein Knopf **Fotos anzeigen** lädt die wartenden Fotos.

Bleibt etwas bis zu einem bekannten Zeitpunkt offen („Ich schicke den Vertrag am Freitag“), kann sich der
Bot dafür selbst eine Wiedervorlage setzen. Er bleibt still, wenn die Sache schon erledigt ist.

Braucht ein Bot etwas von dir, legt er eine Karte im Chat ab: eine Frage, eine [Freigabe](./approvals.md)
oder die Bitte, seinen Bildschirm zu übernehmen. Karten blockieren den Chat nie. Du kannst später
antworten.

## Bot-Einstellungen

Im Web und auf dem Desktop klickst du oben im Chat auf den Namen des Bots, um seine Einstellungen zu öffnen.
Auf dem Handy tippst du auf den Namen des Bots, um sein Profil zu öffnen, und dann auf **Bearbeiten**, um die
**Chat-Einstellungen** zu öffnen.

- **Name** und Avatar: Wähle eine Form und eine Farbe oder lade ein Bild hoch.
- **Benachrichtigungen**: **Wenn der Bot fertig ist oder eine Eingabe benötigt**.
- **Offene Arbeit**: die To-do-Liste, die der Bot für sich selbst führt. Du kannst Einträge hinzufügen,
  abhaken oder entfernen.
- **Erinnerungen**: das, was der Bot aufgeschrieben hat. Siehe [Erinnerungen](./memory.md).

![Der Chat eines Bots mit den Bot-Einstellungen daneben](../assets/screenshots/de/bots-and-chats-bot-settings.webp)

Unter **Erweitert**:

- **Modell** und **Denkmodus**: Überschreibe das [Modell](./models.md) für diesen Bot.
- **Computer**: **Team** oder **Privat**. Siehe [Der Computer des Bots](./computer.md).
- **Stimme**: **Antworten vorlesen** und die Stimme des Bots.
- **Berechtigungen**: **Kommunikation zwischen Bots in verschiedenen Spaces erlauben** (nur für Bots, die mit
  Chat-Apps verbunden sind) und [**Andere Bots verwalten**](./fleet-management.md).
- **Anweisungen**: die dauerhaften Anweisungen des Bots. Du kannst den Bot auch im Chat bitten, sie zu
  ändern, ebenso seinen Namen, sein Modell, den Denkmodus, die Stimme und das Vorlesen. Änderungen an
  Anweisungen und Einstellungen zeigen im Chat **Rückgängig**. Der Umfang der Erinnerungen bleibt in den
  Einstellungen, weil geteilte Erinnerungen ändern, was der Bot lesen kann. Mit dem **Anweisungsverlauf**
  stellst du eine frühere Version wieder her.
- **So sehen andere Bots ihn**: eine kurze Beschreibung, die andere Bots lesen, wenn sie entscheiden, wen
  sie fragen.
- **Tools**: **Tool deaktivieren**, das der Bot nie benutzen soll.
- **Exportieren** lädt die Einrichtung des Bots als Datei herunter, die [Agent importieren](./import-an-agent.md#von-paibot)
  lesen kann. Die Einstellungen eines Spaces exportieren mehrere Bots zusammen als eine `.zip`-Datei.
  **Unterhaltung leeren** leert den Chat.

![Bot-Einstellungen mit aufgeklappten erweiterten Einstellungen](../assets/screenshots/de/bots-and-chats-bot-settings-advanced.webp)

## Die Seitenleiste ordnen

Klicke in der Seitenleiste mit der rechten Maustaste auf einen Bot, um ihn **Anheften**, in einen
Bereich **Verschieben nach**, **Als ungelesen markieren**, **Duplizieren**, **Archivieren** oder
**Löschen**. Archivierte Bots lassen sich später wiederherstellen. **Chat exportieren** (Web und
Desktop, Bots und Gruppen) lädt die Unterhaltung als Markdown-Datei herunter: wer was wann gesagt
hat, mit den Namen angehängter Dateien. Tool-Aktivität und Karten bleiben weg. Auf dem Handy gibt es
Chat exportieren noch nicht.

![Das Kontextmenü eines Bots in der Seitenleiste](../assets/screenshots/de/bots-and-chats-sidebar-menu.webp)

## Dinge finden

- **Suchen** in der Seitenleiste durchsucht Bots und Unterhaltungen. Drücke Cmd+K (Strg+K unter Windows
  und Linux), um zu einem beliebigen Bot zu springen.
- **Aktivität** in der Seitenleiste listet jeden Lauf auf, mit Suche nach Bot-Namen und Filtern für Status
  und Datum. Damit findest du einen Lauf, der fehlgeschlagen ist oder auf dich wartet.
- **Artefakte** im Kontomenü listet jede Datei auf, die Bots erstellt haben, mit Suche und Datumsfilter.

![Aktivität mit der Liste der Läufe und ihren Filtern](../assets/screenshots/de/bots-and-chats-activity.webp)
