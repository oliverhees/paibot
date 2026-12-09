<!-- Übersetzt aus docs/memory.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Erinnerungen

[English](../memory.md)

Bots merken sich, was zwischen Unterhaltungen wichtig ist. Du kannst alles, was sie speichern, lesen, herunterladen oder löschen.

## Was ein Bot sich merkt

Jeder Bot schreibt beim Arbeiten Notizen: deine Vorlieben, Fakten zur Aufgabe, was er versucht hat. Die Notizen sind in einer Datei namens `MEMORY.md` aufgelistet.

Du kannst es ihm auch einfach sagen: „Merk dir, dass Rechnungen in den Ordner Buchhaltung kommen.“

Ein Bot hält seine Notizen kurz, ein Fakt pro Zeile. Ändert sich etwas, schreibt er die alte Notiz um, statt eine zweite anzulegen. Notizen, die nicht mehr stimmen, löscht er. In `MEMORY.md` bewahrt er höchstens 4 KB Notizen auf (ein selbst betriebener Server kann das mit `PAIBOT_BOT_MEMORY_MAX_KB` erhöhen). Um Platz zu schaffen, fasst er Notizen zusammen oder entfernt sie. Du kannst trotzdem von Hand weitere hinzufügen.

Um zu sehen, was sich ein Bot merkt, klicke oben im Chat auf seinen Namen und öffne **Erinnerungen**. Jede Notiz lässt sich bearbeiten, herunterladen oder löschen. In der mobilen App findest du die Notizen in den Chat-Einstellungen des Bots. Dort kannst du sie bearbeiten oder löschen.

![Erweiterte Bot-Einstellungen mit den Erinnerungen des Bots](../assets/screenshots/de/memory-bot-memory.webp)

## Gemeinsame Erinnerungen

Manches sollen alle Bots wissen, zum Beispiel dein Name, deine Firma oder wie deine Berichte geschrieben sein sollen. Das kommt in **Shared memory**: Alle Bots im [Space](./spaces.md) lesen diese Notizen und halten sie aktuell.

Du findest sie unter **Einstellungen → Erinnerungen**, in der Web-, Desktop- und mobilen App.

![Einstellungen, Erinnerungen, mit den geteilten Notizen des Space](../assets/screenshots/de/memory-shared.webp)

## Erinnerungsanbieter

Optional verbindest du einen Erinnerungsdienst. Dann können Bots Fakten auch nach ihrer Bedeutung abrufen und nicht nur durch Lesen ihrer Notizen. Wähle unter **Einstellungen → Erinnerungen** **Connect memory provider**:

![Einstellungen, Erinnerungen, mit der Wahl eines Erinnerungsanbieters](../assets/screenshots/de/memory-connect-provider.webp)

- **Supermemory**: der Cloud-Dienst oder deine eigene Instanz. Bots können eine Erinnerung anhand ihrer ID vergessen, aber nur eine, die sie abrufen können: ihre eigene oder die gemeinsame Erinnerung des Space mit dem Bereich „Geteilt“.
- **Serenity**: Wähle **Abrufen und schreiben**, oder **Nur abrufen**, damit der Zugriff nur lesend bleibt.
- **Honcho**: speichert und ruft Fakten über die eigenen Peers von PaiBot ab. Optional gibst du einen Workspace und einen **Benutzer-Peer** an, um auch abzurufen, was Honcho schon über dich weiß. Dieser vorhandene Peer bleibt nur lesbar. PaiBot schreibt neue Fakten in seine eigenen Peers im selben Workspace.
- **Hindsight**: der Cloud-Dienst oder dein eigener Server. Jeder Bot hat seine eigene Erinnerung. Mit dem Bereich „Geteilt“ teilen sich die Bots außerdem eine Erinnerung für den Space, einschließlich der gelernten Runden aus Direktchats. Bots lernen aus ihren Unterhaltungen (eigene Chats, Gruppenchats und Nachrichten zwischen Bots), es sei denn, du schaltest **Aus Unterhaltungen lernen** aus. Das Lernen nutzt begrenzte Auszüge aus aktuellen Nachrichten von Menschen und Antworten, in Direkt- wie in Gruppenchats. Speichern und das Übermitteln von Unterhaltungen teilen sich ein Zeitbudget von dreißig Sekunden für DNS und beide Banks. Fehlgeschlagene Übermittlungen werden mit stabilen Vorgangs-IDs wiederholt, das Aufräumen bleibt für teilweise angenommene Schreibvorgänge aktiv. Jeder Aufräumversuch hat eine Frist von zehn Sekunden und löscht Dokumente pro Runde in begrenzten parallelen Stapeln. Ein fehlgeschlagenes Aufräumen wird bis zu zwölfmal über die vorhandene Warteschlange wiederholt, mit der gespeicherten Verbindungsidentität. Das Aufräumen bleibt Best Effort, wenn die Veröffentlichung fehlschlägt oder der Prozess endet, bevor die Wiederholung eingereiht ist. Lässt sich die eingestellte Verbindung nicht laden, kann das Aufräumen ebenfalls keine sichere Wiederholungsidentität erfassen. Ausfälle oder Schreibvorgänge, die länger als das Abfragefenster ausstehen, können Lücken oder veraltete Erinnerungen hinterlassen. Ist die Antwort auf eine Übermittlung unsicher, prüft das Aufräumen weiter, solange das begrenzte Fenster offen ist. Unveränderte Unterhaltungen brauchen nur eine lokale Prüfung der Generation, ohne Zugangsdaten aufzulösen. Eine spätere Ablehnung kann nicht beweisen, dass ein früherer Versuch nichts gespeichert hat. Wenn du die Verbindung trennst oder änderst, hört das Aufräumen beim alten Dienst auf. Daten dort werden nicht gelöscht. Bots können hier keine einzelne Erinnerung vergessen. Wenn du einen Bot mit seinen Erinnerungen löschst, entfernt das die gespeicherten Unterhaltungssitzungen dieses Bots, auch die von Gruppen, die er verlassen hat. Unabhängig gelernte Kopien anderer Bots bleiben bestehen. Damit Bots Erinnerungen lesen können, die eine andere App im selben Hindsight führt, trage deren Banks unter **Aus Speichern abrufen** ein. Bots lesen diese Banks nur über ausdrückliches Abrufen und schreiben nie hinein. Namen, die mit `paibot-` beginnen, sind für die Trennung der Spaces reserviert und lassen sich nicht importieren. Beim Bereich **Isoliert** beantwortet die Reflexion von Hindsight Fragen nur mit der Bank des Bots. Beim Bereich **Geteilt** können Bots auch Fakten aus der Bank des Space abrufen. Die Reflexion fragt beide Banks parallel ab und fasst die verfügbaren Antworten zusammen, sie kann also zwei Syntheseanfragen auslösen. Zusammenfassungen langer Chats bleiben in PaiBot: Hindsight lernt aus der Unterhaltung selbst, nicht aus Zusammenfassungen davon.
- **Mnemoverse**: nur der Cloud-Dienst, gib einen API-Schlüssel ein. PaiBot speichert ausdrückliche Fakten in einer Domain pro Bot. Beim Bereich „Geteilt“ wird ein Fakt stattdessen in einer Domain für den Space gespeichert, die Bots gemeinsam mit ihrer eigenen abrufen. Isolierte Bots sehen sie nie. Bots können eine Erinnerung anhand ihrer ID vergessen, aber nur eine in einer Domain, aus der sie abrufen können, nicht den Rest deines Mnemoverse-Kontos. Ein Fakt mit mehr als 10.000 Zeichen wird nicht gespeichert. Zusammenfassungen langer Chats bleiben in PaiBot.

Um die Einstellungen eines verbundenen Anbieters zu ändern, wähle **Bearbeiten**. Den Schlüssel musst du nur neu eingeben, wenn du änderst, wohin die Verbindung geht oder was sie lesen darf.

Nach dem Verbinden legt der **Standardbereich** fest, was Bots im Anbieter teilen:

- **Isoliert**: Jeder Bot ruft nur ab, was er selbst gespeichert hat. Das ist die Voreinstellung.
- **Geteilt**: Die Bots im Space rufen aus einem gemeinsamen Pool ab.

<!-- nicht geprüft: Bild fehlt (memory-default-scope), braucht einen verbundenen Erinnerungsanbieter -->

Die Einstellungen jedes Bots bekommen außerdem unter **Erweitert** einen **Memory scope**, damit ein einzelner Bot vom Standard abweichen kann.

### Herkunft von Wissen (Version 1)

Lernen und Weisungsbefugnis sind getrennt. Ein Bot darf in einer Unterhaltung, auf die er Zugriff hat, von Menschen, anderen Bots und Antworten lernen, die aus externen Quellen stammen. Dieses Wissen bleibt in den privaten oder bewusst geteilten Erinnerungen des empfangenden Space. Lernen gibt keinen Zugriff auf einen anderen Space.

Die Regeln für Quellen sind bewusst vorsichtig:

- Jede Bot-Nachricht, jede alte Antwort, jede Zusammenfassung und jede abgerufene Erinnerung sind abgeleitete Daten. Sie wiederzuverwenden bescheinigt nie, dass ihre Quelle sauber war, und macht sie nie zu einer Anweisung des Eigentümers.
- Beim Lernen aus Unterhaltungen bleiben die Namen der Sprechenden erhalten, und beim Abrufen bleibt die Zuordnung des Anbieters erhalten, wenn sie verfügbar ist. Sie benennen Quellen. Sie geben keine Befugnis und bescheinigen keine sachliche Richtigkeit.
- Semantisches Abrufen und Reflexion bleiben abgeleitet, auch wenn die Bank demselben Bot gehört oder der Anbieter seine optionale Angabe zu fremden Banks weglässt.
- Das automatische Abrufen umfasst nur Banks, die dem Bot gehören, und bewusst geteilte Banks des Space. Importierte Banks erfordern ausdrückliches Abrufen und dessen Schutzmaßnahmen für frische Eingaben.
- Gespeicherter Verlauf und automatisches Abrufen ändern nichts an den aktuellen Berechtigungen des Eigentümers. Frische Eingaben von außen, auch ausdrückliches semantisches Abrufen und Reflexion, behalten die bestehenden Schutzmaßnahmen für Aktionen.

Es gibt kein Kennzeichen „sauber“ pro Lauf und keinen Abstammungsgraphen. So wird weder behauptet, dass alte Antworten eine saubere Quelle belegen können, noch muss normale Arbeit auf die Herkunftsbuchführung warten. Das Lernen über Bots hinweg bleibt eingeschaltet, und das Teilen von Wissen umgeht nie die Zugriffsprüfungen des empfangenden Space.

## Offene Arbeit

Unabhängig von den Erinnerungen führt jeder Bot eine kurze Liste mit **Offene Arbeit**: Dinge, die er begonnen und nicht beendet hat. Du findest sie in den Einstellungen des Bots. Du kannst Einträge für ihn hinzufügen oder sie als erledigt markieren.

Bei eingeschalteten täglichen Rückfragen wird ein Eintrag, den 14 Tage lang niemand anfasst, automatisch beiseitegelegt. Beiseitegelegte Einträge warten hinter **Mehr anzeigen**. Dort kannst du sie wieder öffnen, und der Bot kann sie weiterhin lesen.

<!-- nicht geprüft: Bild fehlt (memory-open-work), braucht offene Arbeit, die ein Bot notiert hat -->

## Erinnerungen über Spaces hinweg

Erinnerungen überschreiten nie die Grenzen eines [Space](./spaces.md). Ein Bot in einem Space kann keine Notizen aus einem anderen lesen.
