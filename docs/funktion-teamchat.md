<!--
PaiBot – Anwender-Doku: Teamchat, Teil „Faden“ (ein Faden je Aufgabe).

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-29
-->

# Teamchat: der Faden

**Ergebnis:** Ein Team arbeitet eine Aufgabe in einem Faden ab: Du schreibst, die Leitung antwortet, gibt Arbeit an ein Mitglied weiter, und am Ende liegt der Staffelstab wieder bei dir.

**Stand:** Diese Seite beschreibt, was im Faden geschieht. Eine eigene Seite dafür gibt es noch nicht (siehe „So sieht es aus“ und „Grenzen“); das Team selbst richtest du auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein.

## Wofür

Ein Bot allein beantwortet eine Frage. Für eine Aufgabe, an der mehrere Bots arbeiten, gibt es den Faden: eine Unterhaltung, die einem Team gehört und einen Zettel hat – ein Ziel und die Punkte „fertig, wenn“. Im Faden ist immer klar, wer gerade dran ist: Es arbeitet nie mehr als ein Bot zur selben Zeit, und der Staffelstab kommt zu dir zurück, nicht im Kreis zwischen den Bots.

## So benutzt du es

1. Lege auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein Team an und ordne ihm die Bots zu, die mitarbeiten sollen.
2. Öffne „Verwalten“ am Team, wähle die **Leitung**, stelle die Zusammenarbeit auf **Leitung führt** und entscheide, wer abnimmt. Ohne Leitung antwortet im Faden niemand.
3. Beginne einen Faden mit Ziel und „fertig, wenn“. Einen Knopf dafür gibt es noch nicht; heute geht das nur über die Schnittstelle der App (`POST /api/teams/<Team>/faeden`), die die Oberfläche später benutzt.
4. Schreibe im Faden, was du willst. **Ohne `@`** antwortet die Leitung. **Mit `@Name`** antworten die Genannten nacheinander, danach die Leitung. Steht in deiner Nachricht nur ein Name, den es im Team nicht gibt, antwortet niemand – du bekommst einen festen Hinweis, warum.
5. Warte, bis der Staffelstab wieder bei dir liegt. Dazwischen arbeitet das Team allein: Die Leitung kann einem Mitglied etwas übertragen, das Mitglied antwortet an die Leitung zurück, und die Leitung legt dir das Ergebnis vor.
6. Willst du dazwischengehen, schreibe einfach. Deine Nachricht nimmt den Staffelstab und beginnt eine neue Runde; die alte endet. Nur wenn du eine offene Frage eines Bots beantwortest, läuft die begonnene Runde weiter.
7. Soll sofort Ruhe sein, stoppe den Faden. Dann endet die ganze Runde dieses Fadens, andere Fäden laufen weiter. „Alle Bots anhalten“ in der Seitenleiste hält dagegen jeden Faden an.

Beispiel (Faden mit Ziel und zwei Punkten „fertig, wenn“):

```json
{
  "title": "Wiesen-Text",
  "ziel": "Ein kurzer Text über Wiesen.",
  "fertigWenn": ["Er nennt drei Pflanzen.", "Er ist höchstens 200 Wörter lang."]
}
```

## So sieht es aus

Ohne Oberfläche. Für den Faden gibt es in diesem Stand keine Seite und keinen Knopf: Es entstehen die Regeln dahinter – wer antwortet, wer den Staffelstab bekommt, was ein Stopp bewirkt. Das Team mit Leitung und Zusammenarbeit richtest du mit Bildern auf der Seite [Bots und Teams](funktion-bots-und-teams.md) ein; „Alle Bots anhalten“ steht in der Seitenleiste ([Einstellungen und Info](funktion-einstellungen.md)).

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

- **Keine Oberfläche.** Einen Faden beginnen, lesen oder stoppen kannst du nur über die Schnittstelle der App. Die Seite dazu ist geplant.
- **Eingefügter Text gilt als deiner.** Was du in den Faden einfügst – etwa aus einer E-Mail oder einer Webseite –, liest ein Bot als deine Anweisung. Füge nichts ein, dessen Inhalt du nicht selbst verantworten willst. Steht einmal fremder Inhalt im Faden, bleibt er als „enthält fremden Text“ vermerkt; das nimmt PaiBot nie zurück.
- **Eine Weitergabe je Antwort.** Ein Bot kann in einer Antwort genau eine Arbeit weitergeben. Mehrere Mitglieder gleichzeitig zu beauftragen, ist geplant, aber nicht gebaut.
- **Noch sagt keine Anweisung den Bots, wie sie weitergeben.** Die feste Zeile, mit der die Leitung einem Mitglied etwas überträgt, wird gelesen und geprüft; dass ein Modell sie von selbst schreibt, kommt mit der Anleitung für Team-Bots (geplant).
- **„Neu erzeugen“ gibt es im Faden nicht.** Eine Antwort noch einmal erzeugen würde die Reihe der Bots ein zweites Mal anstoßen. Statt dessen schreibst du im Faden weiter – das nimmt den Stab.
- **Der Faden endet nicht von selbst.** Abnahme und Rückmeldung („Fertig“) sind geplant; heute liegt der Stab am Ende wieder bei dir.

## Fehlerbehebung

| Beobachtung                                                         | Ursache                                                               | Was tun                                                                                                  |
| ------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Niemand antwortet, es steht ein Hinweis da                          | Der Name trifft keinen Bot des Teams, oder das Team hat keine Leitung | Namen genau schreiben oder die Leitung am Team setzen ([Bots und Teams](funktion-bots-und-teams.md))     |
| „Der angesprochene Bot ist angehalten – es antwortet niemand.“      | Der Bot ist pausiert                                                  | Den Bot fortsetzen oder einen anderen ansprechen                                                         |
| Am Faden steht „Antwort unterbrochen, geht in einer Minute weiter.“ | Der Hintergrund-Dienst ist zwischen zwei Schritten gestorben          | Eine Minute warten; der Dienst setzt den Faden von selbst fort. Bleibt es stehen, läuft der Dienst nicht |
| Nach dem Aufheben des Not-Aus passiert nichts                       | So ist es gewollt: Angehaltene Runden starten nie von selbst neu      | Im Faden schreiben – das beginnt eine neue Runde                                                         |
| „Im Faden lässt sich eine Antwort nicht neu erzeugen.“              | „Neu erzeugen“ ist im Faden abgeschaltet                              | Im Faden weiterschreiben; damit übernimmst du                                                            |

Technik: [Entwickler-Doku](entwickler/teamchat.md), [Datenbank für Aufträge](entwickler/auftraege.md).
