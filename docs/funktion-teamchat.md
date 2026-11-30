<!--
PaiBot – Anwender-Doku: Teamchat, Teil „Faden“ (ein Faden je Aufgabe).

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-29
-->

# Teamchat: der Faden

**Ergebnis:** Ein Team arbeitet eine Aufgabe in einem Faden ab: Du schreibst, die Leitung antwortet, gibt Arbeit an ein Mitglied weiter, prüft das Ergebnis, gibt es bei Bedarf zurück, meldet „Fertig“, und am Ende nimmst du ab.

**Stand:** Einen Team-Chat beginnst du auf der Seite des Teams oder mit „Neuer Team-Chat“ in der Seitenleiste. Er öffnet sich als Faden mit Kopf, Staffelstab und allen Antworten in einem Verlauf; was auf dich wartet, sammelt die Seite „Wartet auf dich“. Das Team selbst richtest du auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein.

## Wofür

Ein Bot allein beantwortet eine Frage. Für eine Aufgabe, an der mehrere Bots arbeiten, gibt es den Faden: eine Unterhaltung, die einem Team gehört und einen Zettel hat – ein Ziel und die Punkte „fertig, wenn“. Im Faden ist immer klar, wer gerade dran ist: Es arbeitet nie mehr als ein Bot zur selben Zeit, und der Staffelstab kommt zu dir zurück, nicht im Kreis zwischen den Bots.

## So benutzt du es

1. Lege auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein Team an und ordne ihm die Bots zu, die mitarbeiten sollen.
2. Klicke in der Seitenleiste unter **TEAMS** auf den Namen des Teams. Es öffnet sich die Seite des Teams. Unter „Einstellungen des Teams“ wählst du die **Leitung**, stellst die Zusammenarbeit auf **Leitung führt** und entscheidest, wer abnimmt. Ohne Leitung antwortet im Faden niemand.
3. Klicke auf **Neuer Team-Chat**, oben auf der Seite des Teams oder in der Seitenleiste unter dem Team. Auf dem Zettel stehen ein Titel, das **Ziel** und die Punkte **„Fertig, wenn …“**, einer je Zeile, höchstens zwölf. Wer abnimmt, zeigt der Zettel nach der Einstellung des Teams. Mit **Team-Chat starten** öffnet sich der neue Faden.
4. Schreibe im Faden, was du willst. **Ohne `@`** antwortet die Leitung. **Mit `@Name`** antworten die Genannten nacheinander, danach die Leitung. Steht in deiner Nachricht nur ein Name, den es im Team nicht gibt, antwortet niemand – du bekommst einen festen Hinweis, warum.
5. Warte, bis der Staffelstab wieder bei dir liegt. Dazwischen arbeitet das Team allein: Die Leitung kann einem Mitglied etwas übertragen, das Mitglied antwortet an die Leitung zurück, und die Leitung legt dir das Ergebnis vor.
6. Willst du dazwischengehen, schreibe einfach. Deine Nachricht nimmt den Staffelstab und beginnt eine neue Runde; die alte endet. Nur wenn du eine offene Frage eines Bots beantwortest, läuft die begonnene Runde weiter. Als offene Frage gilt jede letzte Antwort eines Bots, deren Auftrag auf dich wartet, also auch eine Antwort der Leitung ohne `Fertig:`. Deine nächste Nachricht geht dann an diesen Bot, auch wenn sie ein `@Name` enthält. Willst du ein anderes Mitglied ansprechen, beginne einen neuen Team-Chat.
7. Soll sofort Ruhe sein, klicke im Faden auf **Stoppen**. Dann endet die ganze Runde dieses Fadens, andere Fäden laufen weiter. „Alle Bots anhalten“ in der Seitenleiste hält dagegen jeden Faden an.
8. Was in allen Team-Chats auf dich wartet, offene Fragen der Bots und Abnahmen, steht auf der Seite **Wartet auf dich** in der Seitenleiste. „Faden öffnen“ führt in den Faden.

Beispiel für einen Zettel: Titel „Wiesen-Text“, Ziel „Ein kurzer Text über Wiesen.“, unter „Fertig, wenn …“ die Zeilen „Er nennt drei Pflanzen.“ und „Er ist höchstens 200 Wörter lang.“

## Seitenleiste und Team-Seite

- **Seitenleiste:** Unter TEAMS steht jedes Team als eine Zeile mit seinem Namen und der Zahl seiner Bots. Klappst du es auf, siehst du ganz oben „Neuer Team-Chat“, darunter die laufenden Fäden mit ihrem Stand, dann die Fäden, die auf dich warten (mit gelbem Zeichen), dann die letzten fünf fertigen. Die Bots selbst stehen hier nicht; ein Klick auf den Namen des Teams öffnet die Team-Seite.
- **Team-Seite:** Oben die Team-Chats in drei Spalten (laufend, wartet auf dich, fertig) und der Knopf „Neuer Team-Chat“. Darunter die Bots des Teams mit ihrer Aufgabe, „Chat mit ‹Bot›“ für einen Einzel-Chat und die letzten Einzel-Chats mit diesem Bot. Ganz unten die Einstellungen des Teams. Es gibt nur diese eine Seite je Team.
- **Einzel-Chats** mit Bots eines Teams gehen nicht verloren: Du findest sie auf der Team-Seite beim Bot und über die Suche.
- **Im Faden** ist der Kopf auf- und zuklappbar (Klick, Enter oder Leertaste). Bei mehr als vier Zielen oder mehr als fünf Beteiligten beginnt er schmal. Der Balken im Kopf zeigt, wie viel vom Budget der Runde verbraucht ist. Wer dran ist, zeigt der Staffelstab. PaiBot liest das aus den Aufträgen und Läufen, nie aus dem Text eines Bots. Solange jemand arbeitet, holt die Seite den Stand etwa alle anderthalb Sekunden neu.
- **Grenze erreicht:** Hat eine Runde ihr Budget ausgeschöpft, erscheint im Verlauf die Grenzen-Karte. Nur dort gibt es **+10.000 Token**. Das gilt für diese Runde, höchstens fünfmal („1 von 5“), dein Tagesbudget bleibt. Jeder Zuschlag geht durch das Tor und bekommt einen Beleg.

## Übergaben

Bots geben sich Arbeit mit festen Zeilen. Nur die **Leitung** kann das, nur wenn die Zusammenarbeit auf „Leitung führt“ steht, und jede Zeile steht allein, ganz links, außerhalb von Code, Zitaten und Listen:

| Zeile                    | Wirkung                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `@Name: Auftrag`         | Übergabe: das Mitglied `Name` bekommt den Auftrag als Zettel, danach geht der Staffelstab zur Leitung zurück |
| `Zurück an @Name: Grund` | Rückgabe: das Mitglied arbeitet mit dem Grund noch einmal am selben Ergebnis                                 |
| `Fertig: Kurzfassung`    | Meldung: das Ziel ist erreicht, der Faden steht auf „fertig“, der Staffelstab liegt bei dir                  |

Hinter dem Auftrag darf `Fertig, wenn: …` stehen; das kommt als eigener Punkt auf den Zettel. Beispiel einer Antwort der Leitung:

```text
Ich verteile die Arbeit.
@Ideen: Sammle fünf Blickwinkel. Fertig, wenn: fünf Stichpunkte
```

Damit die Leitung diese Form kennt, bekommt sie in ihrer Anweisung einen festen Absatz dazu, samt den Namen der Mitglieder. Den Absatz bekommt sie nur, wenn eine Übergabe gerade überhaupt gehen kann: im Faden, als Leitung, mit „Leitung führt“ und solange die Runde ihre Grenzen für Tiefe und Anzahl nicht erreicht hat. Mitglieder und Bots im Einzel-Chat bekommen ihn nie.

**Was PaiBot prüft:**

- Gelesen wird nur die fertige, normal beendete Antwort. Bricht eine Antwort ab oder wird sie wegen ihrer Länge abgeschnitten, wird nichts übergeben.
- Enthält die Antwort HTML, unsichtbare Steuerzeichen für die Schreibrichtung oder andere Zeilenenden als ein einfaches Zeilenende, wird nichts übergeben; unter der Antwort steht dann „Unklare Anweisung, nichts übergeben“. Ebenso, wenn zwei Zeilen einander widersprechen, etwa `@Name:` und `Fertig:` in einer Antwort.
- Jede Übergabe, Rückgabe und `Fertig:`-Zeile geht genau einmal durch das Tor und bekommt einen Beleg ([Das Tor und die Regeln](funktion-tor.md)). Das gilt auch für eine Zeile auf einem Weg, der nicht erlaubt ist – etwa ein Mitglied, das `Zurück an` schreibt: Das Tor lehnt sie ab, und es geschieht nichts.
- Nennt ein Zettel Grenzen („Grenzen: …“), steht das unter der Antwort nur als „Vorschlag des Bots“. Es hat keine Wirkung; die Grenzen einer Runde setzt allein PaiBot.
- Ausgenommen sind zwei Zeilen, die in diesem Stand noch nicht ausgeführt werden: eine Bitte eines Mitglieds an einen Kollegen auf erlaubtem Weg (`@Kollege: …`, während es einen Auftrag der Leitung bearbeitet) und `Frage an dich: …`. Sie werden erkannt, gehen aber nicht durch das Tor, legen keinen Auftrag an und bekommen keinen Beleg; unter der Antwort steht nur ein fester Hinweis dazu. Ebenso ohne Tor und ohne Beleg bleibt eine Zeile, die im Faden kein Ziel hat, etwa `@Team …:` an ein ganzes Team („kein Mitglied dieses Namens, nichts übergeben“).

**Was du siehst:** Unter jeder Antwort im Faden steht je erkannter Zeile eine feste Zeile, zum Beispiel „Übergabe an Ideen erkannt · vom Tor erlaubt“. Mit „Zettel zeigen“ klappst du den erkannten Zettel als reinen Text auf; der Verweis daneben öffnet den Beleg der Entscheidung.

## Abnahme

Die Leitung prüft die Ergebnisse ihrer Mitglieder und gibt sie bei Bedarf zurück. Damit das nicht endlos hin und her geht, gibt die Leitung einem Mitglied in einer Runde höchstens **drei** Aufträge – Rückgaben und neue `@Name:`-Zeilen an dasselbe Mitglied zählen gleich. Will die Leitung einen vierten, lehnt das Tor ab, und über der Eingabe steht **„Abnahme wartet auf dich“**.

Über der Eingabe des Fadens steht dann die Leiste der Abnahme:

| Stand des Fadens                          | Was die Leiste zeigt                               | Knöpfe                    |
| ----------------------------------------- | -------------------------------------------------- | ------------------------- |
| Die Leitung kam an ihre Grenze            | „Abnahme wartet auf dich“                          | „Abnehmen“, „Zurückgeben“ |
| Das Ergebnis liegt bei dir, ohne „Fertig“ | „Das Ergebnis wartet auf dich“                     | „Abnehmen“, „Zurückgeben“ |
| Die Leitung hat „Fertig“ gemeldet         | „Fertig. Du kannst das Ergebnis noch zurückgeben.“ | „Zurückgeben“             |
| Ein Bot arbeitet                          | nichts                                             | –                         |

- **Abnehmen** schließt die Runde als fertig.
- **Zurückgeben** fragt „Was fehlt noch?“. Dein Grund erscheint im Faden, und die Leitung arbeitet mit ihm in derselben Runde weiter – auch nachdem sie schon „Fertig“ gemeldet hat. Eine Rückgabe durch dich zählt nicht zu den drei Aufträgen.
- Beides geht nur, solange kein Bot arbeitet, und beides entscheidet das Tor mit Beleg. „Belege dieses Auftrags“ in der Leiste zeigt nur die Belege dieser Runde.

## So sieht es aus

Der Zettel „Neuer Team-Chat“ auf der Seite des Teams:

![Zettel „Neuer Team-Chat in Content“ mit Titel, Ziel und zwei Punkten „Fertig, wenn …“](assets/screenshots/teamchat-zettel.png)

Ein Team-Chat: Kopf mit Ziel und Budget, darunter deine Frage, die Leitung mit der Übergabe an Ideen, die Antwort von Ideen und die Antwort der Leitung, alle in einem Verlauf:

![Team-Chat mit Kopf, Staffelstab und den Antworten von Leitung und Mitglied](assets/screenshots/teamchat-faden.png)

Die Seite des Teams mit den Team-Chats nach Stand und den Bots. Links unter dem Team stehen „Neuer Team-Chat“ und seine Fäden:

![Team-Seite mit Team-Chats nach laufend, wartet auf dich und fertig, darunter die Bots; Seitenleiste mit den Fäden des Teams](assets/screenshots/teamchat-team-seite.png)

![Derselbe Team-Chat auf dem Handy](assets/screenshots/teamchat-faden-handy.png)

![Seite „Wartet auf dich“ mit einem Team-Chat, der auf deine Abnahme wartet](assets/screenshots/teamchat-posteingang.png)

Die folgenden Bilder zeigen die erkannten Zeilen und die Leiste der Abnahme mit Beispiel-Daten: eine erlaubte Übergabe mit aufgeklapptem Zettel (die Grenzen des Bots nur als Vorschlag), eine abgelehnte Rückgabe, eine unklare Antwort und darunter die Leiste „Abnahme wartet auf dich“:

![Erkannte Zeilen unter drei Antworten der Leitung und die Leiste „Abnahme wartet auf dich“ mit „Abnehmen“ und „Zurückgeben“](assets/screenshots/faden-zeilen-abnahme.png)

![Dieselbe Ansicht im hellen Design](assets/screenshots/faden-zeilen-abnahme-hell.png)

![Dieselbe Ansicht auf dem Handy](assets/screenshots/faden-zeilen-abnahme-handy.png)

Hat die Leitung „Fertig“ gemeldet, bietet die Leiste nur noch „Zurückgeben“ an:

![Leiste nach „Fertig“: nur noch „Zurückgeben“](assets/screenshots/faden-zeilen-fertig.png) Das Team mit Leitung und Zusammenarbeit richtest du mit Bildern auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein; „Alle Bots anhalten“ steht in der Seitenleiste ([Einstellungen und Info](funktion-einstellungen.md)).

## Einstellungen

| Einstellung                   | Wo                                                            | Bedeutung                                                             | Standard      |
| ----------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- | ------------- |
| Leitung                       | Team verwalten ([Bots und Teams](funktion-bots-und-teams.md)) | Wer ohne `@` antwortet und Arbeit verteilt                            | keine Leitung |
| Zusammenarbeit                | Team verwalten                                                | „Aus“ oder „Leitung führt“                                            | Aus           |
| Abnahme-Standard              | Team verwalten                                                | Wer das Ergebnis abnimmt: die Leitung oder du                         | Die Leitung   |
| Alle Bots anhalten (Not-Aus)  | Seitenleiste                                                  | Hält alle Fäden an; das Aufheben verlangt dein Passwort               | aus           |
| Tiefe, Anzahl, Token, Minuten | Datenbank (`settings`), noch ohne Schalter in der Oberfläche  | Grenzen einer Runde: 3 Stufen, 20 Aufträge, 200 000 Token, 30 Minuten | wie genannt   |
| Namen je Nachricht            | Datenbank (`settings`), noch ohne Schalter in der Oberfläche  | Wie viele `@Namen` eine Nachricht von dir ansprechen darf             | 6             |

## So funktioniert es

- **Ein Faden, eine Runde, ein Bot.** Jeder Schritt im Faden ist ein Lauf mit einem Auftrag. Alle Aufträge einer Runde hängen an einer Wurzel, und je Wurzel arbeitet höchstens ein Lauf – das hält die Datenbank selbst durch, nicht nur der Server ([Technik](entwickler/auftraege.md)).
- **Wer antwortet, entscheidet nie ein Modell.** Ohne `@` ist die Leitung dran, mit `@` die Genannten in der Reihenfolge deiner Nachricht, danach die Leitung. Namen, die es nicht genau so im Team gibt, treffen niemanden.
- **Der Staffelstab geht zurück.** Antwortet ein Mitglied, geht der Stab an den zurück, der ihm die Arbeit gegeben hat. Endet die Leitung am Anfang der Runde, ohne etwas weiterzugeben, liegt der Stab wieder bei dir.
- **Der nächste Schritt entsteht erst nach dem Ende des vorigen.** Das übernimmt der Hintergrund-Dienst, und nur, wenn alles vier zugleich gilt: Not-Aus aus, nichts zwischendurch angehalten, die Runde nicht abgebrochen, der nächste Bot nicht pausiert.
- **Stürzt etwas zwischendurch ab**, bleibt der Faden nicht stehen: Der Dienst prüft alle 15 Sekunden, ob ein Faden stehen geblieben ist; als unterbrochen gilt er erst, wenn sein letzter Schritt seit über einer Minute beendet ist, ohne dass es weiterging. Dann setzt der Dienst ihn fort – genau einmal, nie doppelt. Bis dahin steht am Faden „Antwort unterbrochen, geht in einer Minute weiter.“
- **Jeder Bot sieht den ganzen Faden**, aber mit Namen: Was ein anderer Bot geschrieben hat, steht als fremder Beitrag mit seinem Namen da und nie als eigene Antwort. Text, der aus einer fremden Quelle in den Faden gekommen ist, bleibt als solcher gekennzeichnet, auch wenn der Verlauf gekürzt wird.
- **Im Faden gibt es keine Werkzeuge.** Kein Bot kann dort eine App oder die Doku-Suche aufrufen; es wird nur geschrieben.
- **Jede Entscheidung hat einen Beleg.** Anlegen, Senden, Übergeben, Stoppen und der Not-Aus gehen durch das Tor ([Das Tor und die Regeln](funktion-tor.md)).

## Grenzen

- **Kein eigener Ereignis-Strom.** Der Faden holt seinen Stand regelmäßig neu: etwa alle anderthalb Sekunden, solange jemand arbeitet, sonst alle acht Sekunden und nur im sichtbaren Tab. Die Seitenleiste, die Team-Seite und „Wartet auf dich“ zeigen den Stand beim Öffnen der Seite.
- **Antwort-Vorschläge** unter einer Frage eines Bots gibt es im echten Faden noch nicht. Du antwortest in der Eingabe.
- **Eingefügter Text gilt als deiner.** Was du in den Faden einfügst – etwa aus einer E-Mail oder einer Webseite –, liest ein Bot als deine Anweisung. Füge nichts ein, dessen Inhalt du nicht selbst verantworten willst. Steht einmal fremder Inhalt im Faden, bleibt er als „enthält fremden Text“ vermerkt; das nimmt PaiBot nie zurück.
- **Eine Weitergabe je Antwort.** Ein Bot kann in einer Antwort genau eine Arbeit weitergeben. Mehrere Mitglieder gleichzeitig zu beauftragen, ist geplant, aber nicht gebaut.
- **Nur die Leitung gibt weiter.** Bitten eines Mitglieds an einen Kollegen und Fragen eines Bots an dich werden erkannt, aber noch nicht ausgeführt (geplant).
- **Ein Modell kann sich an die Form nicht halten.** Schreibt die Leitung die Zeile eingerückt, in einer Liste oder mit Formatierung, ist es keine Zeile, und der Staffelstab kommt zu dir zurück. Dann schreibst du im Faden weiter.
- **„Neu erzeugen“ gibt es im Faden nicht.** Eine Antwort noch einmal erzeugen würde die Reihe der Bots ein zweites Mal anstoßen. Statt dessen schreibst du im Faden weiter – das nimmt den Stab.
- **„Die Leitung nimmt ab“ wirkt noch nicht anders als „Du nimmst ab“.** Meldet die Leitung „Fertig“, ist der Faden fertig; zurückgeben kannst du ihn trotzdem. Die eigene Abnahme-Stufe für „Du nimmst ab“ ist geplant.
- **Belege je Runde** zeigen die Entscheidungen über Aufträge (Übergeben, Melden, Abnehmen, Zurückgeben), nicht die Belege der einzelnen Antworten.

## Fehlerbehebung

| Beobachtung                                                         | Ursache                                                                         | Was tun                                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Niemand antwortet, es steht ein Hinweis da                          | Der Name trifft keinen Bot des Teams, oder das Team hat keine Leitung           | Namen genau schreiben oder die Leitung am Team setzen ([Bots und Teams](funktion-bots-und-teams.md))     |
| „Der angesprochene Bot ist angehalten – es antwortet niemand.“      | Der Bot ist pausiert                                                            | Den Bot fortsetzen oder einen anderen ansprechen                                                         |
| Am Faden steht „Antwort unterbrochen, geht in einer Minute weiter.“ | Der Hintergrund-Dienst ist zwischen zwei Schritten gestorben                    | Eine Minute warten; der Dienst setzt den Faden von selbst fort. Bleibt es stehen, läuft der Dienst nicht |
| Nach dem Aufheben des Not-Aus passiert nichts                       | So ist es gewollt: Angehaltene Runden starten nie von selbst neu                | Im Faden schreiben – das beginnt eine neue Runde                                                         |
| „Im Faden lässt sich eine Antwort nicht neu erzeugen.“              | „Neu erzeugen“ ist im Faden abgeschaltet                                        | Im Faden weiterschreiben; damit übernimmst du                                                            |
| Unter einer Antwort steht „Unklare Anweisung, nichts übergeben“     | Die Antwort enthielt HTML, Steuerzeichen, widersprüchliche Zeilen oder brach ab | Im Faden weiterschreiben; die Leitung versucht es neu                                                    |
| „Abnahme wartet auf dich“                                           | Die Leitung hat einem Mitglied schon drei Aufträge in dieser Runde gegeben      | Ergebnis ansehen, dann „Abnehmen“ oder „Zurückgeben“ mit Grund                                           |
| In der Seitenleiste fehlen die Bots eines Teams                     | So ist es gewollt: Dort stehen die Team-Chats                                   | Auf den Namen des Teams klicken; die Team-Seite zeigt die Bots und „Chat mit ‹Bot›“                      |
| Im Zettel steht „Höchstens 12 Punkte.“                              | Mehr als zwölf Zeilen unter „Fertig, wenn …“                                    | Punkte zusammenfassen                                                                                    |
| Unter einer Zeile steht „vom Tor abgelehnt“                         | Der Weg ist nicht erlaubt (etwa ein Mitglied schreibt `Zurück an`)              | Den Beleg öffnen; dort steht der Grund                                                                   |

Technik: [Entwickler-Doku](entwickler/teamchat.md), [Datenbank für Aufträge](entwickler/auftraege.md).
