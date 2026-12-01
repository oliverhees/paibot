<!--
PaiBot – Doku: mehrere Bots anlegen, pausieren und löschen und sie in Teams ordnen.

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-28
-->

# Bots und Teams

**Ergebnis:** Du hast mehr als einen Bot. Jeder hat seine eigene Aufgabe, seine eigenen Unterhaltungen und seine eigene Seite. Du kannst Bots zu Teams zusammenfassen, eine Leitung bestimmen, einen Bot pausieren und einen Bot löschen – und die Seitenleiste zeigt dir alles nach Teams geordnet.

## Wofür

Ein Bot für alles wird schnell unübersichtlich. Du willst zum Beispiel einen Bot, der Themen sammelt, und einen, der Texte prüft – jeder mit seiner eigenen Aufgabe, seinem eigenen Gesprächsverlauf und seiner eigenen Seite. Gehören mehrere Bots zusammen, fasst du sie zu einem Team zusammen und bestimmst, wer darin die Leitung hat.

## So benutzt du es

1. Klick in der Seitenleiste unter „Teams“ auf „Teams“ (am Handy zuerst auf das Menü oben links). Es öffnet sich die Seite „Bots und Teams“ (Adresse `/teams`). Direkt nach der Einrichtung gibt es noch kein Team und außer deinem Haupt-Assistenten noch keinen Bot.

   ![Seite „Bots und Teams“ direkt nach der Einrichtung: „Noch kein Team. Lege eines an und ordne ihm Bots zu.“ und „Außer dem Haupt-Assistenten gibt es noch keinen Bot.“](assets/screenshots/bots-teams-leer.png)
2. Schreib unter „Name des Teams“ einen Namen (höchstens 60 Zeichen) und klick „Team anlegen“.
3. Schreib unter „Name des Bots“ einen Namen und unter „Aufgabe in einem Satz“, wofür du den Bot brauchst (höchstens 200 Zeichen). Klick „Bot anlegen“. Der neue Bot bekommt das Modell deines Haupt-Assistenten und steht erst einmal ohne Team da.

   Die Aufgabe ist eine Notiz für dich: Sie wird gespeichert und auf der Seite des Bots und in den Listen angezeigt. Eine **eigene Anweisung an das Modell setzt sie nicht** – ein neu angelegter Bot arbeitet mit dem allgemeinen Kopf, genau wie dein Haupt-Assistent ohne eigene Anweisung. Eine eigene Anweisung je Bot kommt später (siehe „Grenzen“).

   ![Seite „Bots und Teams“ mit dem Team „Content“ (0 Bots, ohne Leitung) und dem Bot „Mila“ unter „Bots“](assets/screenshots/bots-teams-angelegt.png)
4. Klick auf „Bot Mila öffnen“. Du landest auf der Seite des Bots (Adresse `/bot/<Kennung>`). Dort steht sein Steckbrief: Aufgabe, Team, Modell und was er darf, fragen muss und nie darf.

   ![Steckbrief des Bots „Mila“ mit Aufgabe, Modell, „Darf / Fragt vorher / Darf nie“ und darunter „Pausieren“, die Wahl „Team“ und „Löschen …“](assets/screenshots/bots-bot-steckbrief.png)
5. Wähle unter „Team“ das Team aus, zu dem der Bot gehören soll. Mit „Kein Team“ nimmst du ihn wieder heraus. Gespeichert ist das sofort.
6. „Pausieren“ hält den Bot an: Er antwortet nicht mehr. In seinem Chat steht dann „`<Name>` ist pausiert und antwortet nicht. Auf der Seite des Bots setzt du ihn fort.“, und das Eingabefeld ist gesperrt. „Fortsetzen“ hebt die Pause wieder auf.

   ![Steckbrief von „Mila“ nach dem Pausieren: der Hinweis auf die Pause und der Knopf „Fortsetzen“](assets/screenshots/bots-bot-pausiert.png)
7. „Löschen …“ fragt zurück, bevor etwas passiert: „Mila löschen?“ – „Der Bot wird entfernt. Seine Belege bleiben erhalten.“ Mit „Löschen“ ist der Bot weg, mit „Abbrechen“ bleibt alles. Deinen Haupt-Assistenten kannst du nicht löschen; dort steht stattdessen „Dein Haupt-Assistent. Er bleibt und lässt sich nicht löschen.“

   ![Rückfrage „Mila löschen?“ mit dem Satz „Der Bot wird entfernt. Seine Belege bleiben erhalten.“ und den Knöpfen „Abbrechen“ und „Löschen“](assets/screenshots/bots-bot-loeschen.png)
8. Zurück auf „Bots und Teams“: Klick beim Team auf „Verwalten“ (Adresse `/teams/<Kennung>`). Dort setzt du die **Leitung** (nur ein Bot, der zum Team gehört, oder „Keine Leitung“), die **Zusammenarbeit** („Aus“ oder „Leitung führt“) und den **Abnahme-Standard** („Die Leitung nimmt ab“ oder „Du nimmst ab“). „Speichern“ übernimmt alles zusammen.

   ![Seite „Team Content verwalten“ mit Name, Leitung, Zusammenarbeit samt Hinweis, Abnahme-Standard, Mitgliederliste und den Knöpfen „Speichern“ und „Team löschen …“](assets/screenshots/bots-team-verwalten.png)
9. Hast du keine Tagesgrenze für Token gesetzt, steht am Schalter „Zusammenarbeit“ ein Hinweis darauf. Er sperrt nichts; die Tagesgrenze setzt du unter [Einstellungen](funktion-einstellungen.md).
10. „Team löschen …“ steht ganz unten auf der Seite, hinter der Mitgliederliste. Hat das Team viele Mitglieder oder ist das Fenster klein, scrollst du dorthin – die Seite scrollt für sich, der Rahmen der App bleibt stehen. Der Knopf fragt zurück: „Team ‹Name› löschen?“ – „Das Team wird entfernt. Seine Bots bleiben und stehen danach unter ‚Ohne Team‘.“ Mit „Löschen“ ist das Team weg, mit „Abbrechen“ bleibt alles. Die Bots des Teams bleiben in jedem Fall, sie haben danach nur kein Team mehr.

    Hat das Team **Fäden**, gehen sie mit. Die Rückfrage sagt das vorher und nennt die Zahl: „Das Team und seine ‹Zahl› Fäden werden gelöscht, mit allen Nachrichten darin. Das lässt sich nicht rückgängig machen. Seine Bots bleiben und stehen danach unter ‚Ohne Team‘.“ Bei einem einzigen Faden heißt es „und sein Faden“. Hat das Team keine Fäden, steht der kurze Satz von oben. Gelöscht sind danach die Fäden mit ihren Nachrichten und Läufen; deine **Belege bleiben unverändert** stehen, das Beweisprotokoll ist unveränderlich ([Belege und Beweise](funktion-belege.md)).

    Arbeitet in einem Faden des Teams gerade ein Bot, lehnt PaiBot ab: „In diesem Team arbeitet gerade ein Bot.“ Warte, bis er fertig ist, oder öffne den Faden über das Suchfeld in der Seitenleiste und stopp ihn dort; danach lässt sich das Team löschen.
11. Eine neue Unterhaltung mit einem bestimmten Bot startest du in der Seitenleiste bei diesem Bot über „Neue Unterhaltung mit …“. Dein Haupt-Assistent bleibt die Vorgabe, wenn du keinen Bot wählst.

## So sieht es aus

Die Bilder zu den einzelnen Schritten stehen oben in der Anleitung (Beispiel-Daten, Haupt-Assistent „Pai“, Test-Anbieter). Am Handy steht alles untereinander, und die Seitenleiste ist ein Blatt von unten:

![Seite „Bots und Teams“ auf dem Handy mit dem Team „Content“ und dem Bot „Mila“](assets/screenshots/bots-teams-handy.png)

![Seite „Team Content verwalten“ auf dem Handy](assets/screenshots/bots-team-verwalten-handy.png)

## Einstellungen

| Einstellung      | Wo                   | Bedeutung                                                                             | Standard        |
| ---------------- | -------------------- | ------------------------------------------------------------------------------------- | --------------- |
| Name des Teams   | Seite Team verwalten | Name in der Seitenleiste und in den Listen (1 bis 60 Zeichen, einmalig)               | aus dem Anlegen |
| Leitung          | Seite Team verwalten | Welcher Bot des Teams die Arbeit verteilt und abnimmt                                 | keine Leitung   |
| Zusammenarbeit   | Seite Team verwalten | „Aus“: die Bots antworten einzeln. „Leitung führt“: die Leitung verteilt Arbeit       | Aus             |
| Abnahme-Standard | Seite Team verwalten | Wer das Ergebnis abnimmt: die Leitung oder du                                         | Du nimmst ab    |
| Aufgabe des Bots | Seite Bots und Teams | Ein Satz, wofür der Bot da ist; wird nur gespeichert und angezeigt (max. 200 Zeichen) | leer            |
| Pause            | Seite des Bots       | Ein pausierter Bot antwortet nicht                                                    | nicht pausiert  |
| Team des Bots    | Seite des Bots       | Zu welchem Team der Bot gehört                                                        | kein Team       |

## So funktioniert es

- Jede Änderung geht über eine eigene Adresse der App und durch das Tor: Bot anlegen, pausieren, löschen, Team zuordnen, Team anlegen, ändern, löschen. Jede bekommt zwei Belege – einen für die Entscheidung und einen für das Ergebnis ([Belege](funktion-belege.md), [Das Tor](funktion-tor.md)).
- Es gibt höchstens 50 Bots. Den 51. lehnt das Tor mit der Grenze „Bots insgesamt“ ab.
- Eine Leitung muss zum Team gehören. Ein Bot aus einem anderen Team wird abgelehnt, bevor etwas gespeichert ist.
- Ein pausierter Bot antwortet nicht, weil das Tor jede Antwort ablehnt. Die Oberfläche sagt es dir vorher, damit du nicht ins Leere schreibst. Die Pause wird vor jeder Antwort frisch gelesen: Pausierst du mitten in einer Antwort, ist auch der nächste Schritt gesperrt.
- Ein Bot, der schon gearbeitet hat, lässt sich nicht löschen („Dieser Bot hat schon gearbeitet und lässt sich nicht löschen.“), und dein Standard-Bot auch nicht (das Tor lehnt ihn mit „Der Standard-Bot lässt sich nicht löschen.“ ab; die Seite zeigt für ihn gar keinen Knopf zum Löschen). Wird ein Bot gelöscht, bleiben seine Belege mit seiner Kennung stehen, und die Kette der Belege bleibt prüfbar.
- Wird ein Team gelöscht, gehen seine **Fäden mit** – samt ihren Nachrichten und Läufen. PaiBot zählt die Fäden vorher und nennt die Zahl in der Rückfrage, damit du weißt, was du löschst; gelöscht wird alles zusammen oder gar nichts. Deine **Belege bleiben unverändert** stehen, und die Kette bleibt prüfbar: Das Beweisprotokoll ist unveränderlich und hängt nicht an den Fäden. Arbeitet in einem Faden des Teams gerade ein Bot, wird das Löschen abgelehnt, bis er fertig oder gestoppt ist.
- Ein Team zu löschen löscht nicht den Beleg, dass es einmal angelegt wurde: Wurde es aus einer Vorlage oder von Pai angelegt, bleibt diese Zeile stehen. Auf der Seite [Team aus Vorlage](funktion-team-entwurf.md) verschwinden dann aber „Zum Team“ und „Rückgängig“ aus der Karte – sie führten sonst ins Leere.
- Die Seitenleiste zeigt zuerst deinen Haupt-Assistenten, dann die Teams mit ihrer Leitung und ihren Bots, dann die Bots ohne Team. Je Bot stehen dort seine Unterhaltungen.

## Grenzen

- **In einem Team antwortet noch kein Bot.** Teams ordnen heute deine Bots; Fäden, in denen mehrere Bots zusammenarbeiten, kommen später. Ein Faden nimmt noch keine Nachricht an.
- **Die Team-Seite listet ihre Fäden noch nicht.** Hat ein Team Fäden, kommst du an sie nur über das Suchfeld in der Seitenleiste – nach ihrem Titel. Eine Liste der Fäden an der Team-Seite kommt später. Zum Löschen des Teams brauchst du sie nicht: Die Rückfrage nennt ihre Zahl, und sie gehen mit.
- **Übergaben zwischen Bots gibt es noch nicht.** Jeder Bot antwortet in seiner eigenen Unterhaltung.
- „Zusammenarbeit: Leitung führt“ und der Abnahme-Standard sind heute gespeicherte Angaben; wirksam werden sie mit den Fäden (geplant).
- Ein ganzes Team mit Bots in einem Schritt anzulegen geht über eine Vorlage: [Team aus Vorlage](funktion-team-entwurf.md).
- **Die weiteren Bots haben noch keine eigene Anweisung.** Beim Anlegen wird nur die Aufgabe gespeichert und angezeigt; die Anweisung an das Modell bleibt leer, also arbeiten sie mit dem allgemeinen Kopf. Eine eigene Anweisung je Bot – und ein Weg, sie zu ändern – kommt später. Name, Anweisung und Aussehen deines Haupt-Assistenten änderst du weiter auf der Seite [Bot](funktion-bot.md); für die weiteren Bots zeigt ihre Seite heute den Steckbrief.
- Die Tagesgrenze für Token gilt für die ganze Installation, nicht je Team.

## Fehlerbehebung

| Beobachtung                                                                                           | Ursache                                                    | Was tun                                                                                               |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| „Die Eingabe ist nicht gültig. Prüf die markierten Felder.“ beim Team anlegen                         | Ein Team mit diesem Namen gibt es schon                    | Einen anderen Namen nehmen                                                                            |
| „Die gewählte Leitung gehört nicht zu diesem Team.“                                                   | Der gewählte Bot ist nicht Mitglied des Teams              | Den Bot zuerst dem Team zuordnen, dann als Leitung wählen                                             |
| „Dieser Bot hat schon gearbeitet und lässt sich nicht löschen.“                                       | Der Bot hat schon geantwortet                              | Den Bot pausieren statt ihn zu löschen                                                                |
| „Dein Bot antwortet gerade noch. Warte die Antwort ab oder brich sie ab.“ beim Löschen oder Pausieren | Eine Antwort des Bots läuft noch                           | Warten, bis sie fertig ist, oder sie abbrechen                                                        |
| „Ein Limit ist erreicht.“ beim Bot anlegen                                                            | Die Grenze von 50 Bots ist erreicht                        | Einen Bot löschen, den du nicht mehr brauchst                                                         |
| „Der Standard-Bot lässt sich nicht löschen.“                                                          | Der Haupt-Assistent soll gelöscht werden                   | Einen anderen Bot löschen                                                                             |
| Das Eingabefeld im Chat ist gesperrt, darüber steht „… ist pausiert und antwortet nicht.“             | Der Bot ist pausiert                                       | Auf seiner Seite „Fortsetzen“ klicken                                                                 |
| „Das gibt es nicht (mehr).“ beim Team zuordnen                                                        | Das Team ist inzwischen gelöscht                           | Die Seite neu laden und ein vorhandenes Team wählen                                                   |
| „In diesem Team arbeitet gerade ein Bot.“ beim Team löschen                                           | In einem Faden des Teams läuft eine Antwort                | Warten, bis sie fertig ist, oder den Faden über das Suchfeld der Seitenleiste öffnen und dort stoppen |
| „An den Fäden dieses Teams hat sich gerade etwas geändert.“                                           | Zwischen Rückfrage und Löschen kam ein Faden dazu oder weg | Die Seite neu laden; dann steht wieder, wie viele Fäden mit dem Team gelöscht werden                  |
| „Team löschen …“ ist auf der Team-Seite nicht zu sehen                                                | Der Knopf steht unter der Mitgliederliste                  | Auf der Seite nach unten scrollen; am Handy steht alles untereinander, der Knopf kommt zuletzt        |
