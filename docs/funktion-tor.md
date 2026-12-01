<!--
PaiBot – Doku: das Tor, seine Stufen, Standard-Regeln und festen Grenzen.

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-20
-->

# Das Tor

**Ergebnis:** Jede Aktion in PaiBot läuft durch eine feste Regelprüfung ohne KI. Dein Bot fragt nicht um Erlaubnis, er belegt, dass er darf: Für jede Aktion entstehen zwei Belege im Protokoll, einer für die Entscheidung und einer für das Ergebnis.

## Wofür

Das Tor sorgt dafür, dass nichts an dir vorbei passiert. Bevor PaiBot etwas tut (eine Nachricht annehmen, ein Modell anfragen, eine Einstellung ändern), prüft das Tor nach festen Regeln, ob das erlaubt ist. Die Prüfung ist immer gleich: gleiche Lage, gleiche Entscheidung. Deshalb lässt sich jede Entscheidung später aus dem Beleg nachrechnen.

## So benutzt du es

Du musst nichts einschalten. Das Tor arbeitet bei jeder Aktion mit:

1. Du oder dein Bot löst eine Aktion aus, zum Beispiel „Nachricht senden“ oder „Modell anfragen“.
2. Das Tor prüft erst den Zustand (Vorbedingungen), dann die festen Grenzen und dann die Regeln und schreibt die Entscheidung als Beleg ins Protokoll.
3. Ist die Aktion erlaubt, wird sie ausgeführt. Danach schreibt das Tor einen zweiten Beleg mit dem Ergebnis.
4. Ist sie nicht erlaubt, passiert nichts. Du bekommst eine verständliche Meldung, und auch das steht als Beleg im Protokoll.

So siehst du die Regeln und Entscheidungen in PaiBot an:

1. Klick in der Navigation auf **Regeln** (direkt unter **Belege**; auf der Seite „Belege“ führt auch **Regeln ansehen** dorthin). Die Seite **Regeln** zeigt jede geltende Regel mit Kennung (zum Beispiel `R-001`), Fassung, einem Satz in Worten („Besitzer verwaltet seine Installation: erlaubt, mit Beleg.“), für welche Aktionen sie gilt, unter welchen Bedingungen und mit welcher Stufe (fragen, vorbereiten, ausführen mit Beleg; „lehnt ab“ bei Regeln, die ablehnen). Darüber steht der aktuelle Regelstand.

   ![Seite „Regeln“: oben der Weg Aktion → Tor → Beleg, darunter der Regelstand und die Regeln mit Kennung, Satz in Worten, Bedingungen und Stufen](assets/screenshots/regeln.png)
2. Darunter stehen die festen **Grenzen** (G-01 bis G-05, G-16 und G-18) und die **Vorbedingungen** in Worten. Diese Regeln sind fest eingebaut. Grenzen und Vorbedingungen, die nur Werkzeuge betreffen (G-17, V-12 bis V-14), zeigt die Seite noch nicht.

   ![Grenzen G-01 bis G-05, G-16 und G-18 und die Vorbedingungen, jeweils mit einem Satz in Worten](assets/screenshots/regeln-grenzen.png)
3. Zurück auf der Seite **Belege** klickst du auf einen Beleg der Art „Entscheidung“. Die Karte nennt das Ergebnis mit Stufe, die angewandte Regel mit Fassung und Prüfsumme, den Regelstand und jede Vorbedingung und Grenze mit „erfüllt“, „eingehalten“, „verletzt“ oder „trifft hier nicht zu“.
4. **Beleg prüfen** rechnet die Entscheidung in deinem Browser mit dem damaligen Regelstand nach, ohne KI. Stimmt sie, steht dort „Entscheidung folgt aus Regel R-001“.

   ![Beleg einer Entscheidung zu „Nachricht gesendet“: Regel R-001 mit Fassung, Regelstand, Vorbedingungen V-01 und V-02, Grenzen G-01 bis G-05 und G-16 bis G-18; nach „Beleg prüfen“ der Kasten „Beleg stimmt“ mit „Entscheidung folgt aus Regel R-001“](assets/screenshots/tor-entscheidung.png)

### Not-Aus: alle Bots anhalten

Bei einem Verdacht (dein Bot verhält sich seltsam, ein Anbieter spinnt, du willst einfach sofort Ruhe) hältst du mit einem Klick alle Bots an. Du selbst kannst danach weiter alles ansehen und einstellen.

1. Oben in der Seitenleiste steht der Schalter **Alle Bots laufen** mit dem Knopf **Anhalten**. Klick darauf. Es kommt die Rückfrage „Alle Bots anhalten?“.

   ![Rückfrage „Alle Bots anhalten?“ mit „Abbrechen“ und „Alle Bots anhalten“; oben links der Schalter „Alle Bots laufen“](assets/screenshots/notaus-rueckfrage.png)
2. Klick auf **Alle Bots anhalten**. Ab jetzt steht auf jeder Seite oben die rote Leiste „Alle Bots sind angehalten.“, der Schalter heißt **Angehalten**, und die Eingabe im Chat ist gesperrt. Eine Antwort, die gerade entsteht, bricht binnen einer Sekunde ab und heißt dann „Angehalten (Not-Aus)“; der Text bis dahin bleibt stehen.

   ![Not-Aus an: oben die Leiste „Alle Bots sind angehalten.“ mit „Fortsetzen“, links der Schalter „Angehalten“, unten die gesperrte Eingabe](assets/screenshots/notaus-angehalten.png)

   Am Handy steht die Leiste über jeder Seite; mit **Fortsetzen** darin hebst du den Not-Aus auch ohne Menü auf.

   ![Not-Aus am Handy: Leiste mit „Fortsetzen“ über der Unterhaltung](assets/screenshots/notaus-angehalten-handy.png)
3. Zum Aufheben klickst du auf **Fortsetzen** (in der Leiste oder im Schalter). PaiBot fragt nach deinem **aktuellen Passwort**. Gib es ein und klick auf **Fortsetzen**. Danach nimmt dein Bot wieder Nachrichten an.

   ![Abfrage „Not-Aus aufheben?“ mit dem Feld „Aktuelles Passwort“ (ausgefüllt) und dem Knopf „Fortsetzen“](assets/screenshots/notaus-fortsetzen.png)
4. Beides steht unter **Belege** als Aktion „Not-Aus umgeschaltet“, jeweils mit Entscheidung (Regel R-001) und Ergebnis. Mit dem Filter **Not-Aus umgeschaltet** siehst du nur diese.

   ![Belege, gefiltert nach „Not-Aus umgeschaltet“: je zwei Belege fürs Anhalten und fürs Fortsetzen; oben links wieder „Alle Bots laufen“](assets/screenshots/notaus-belege.png)

Beispiel einer Entscheidung, wie sie im Beleg steht:

```text
Aktion:        nachricht.senden (du)
Tor-Fassung:   2
Ergebnis:      erlaubt, Stufe „ausführen“
Vorbedingungen: V-01 ok · V-02 ok
Grenzen:       G-01 entfällt · G-02 entfällt · G-03 ok · G-04 entfällt · G-05 ok
               G-16 entfällt · G-17 entfällt · G-18 entfällt
Regel:         R-001 Fassung 1, Prüfsumme sha256:d6237b3d…
Regelstand:    7
```

## So sieht es aus

Die Bilder zu den Schritten stehen oben in der Anleitung (Beispiel-Daten). Am Handy:

![Seite „Regeln“ auf dem Handy: Weg Aktion → Tor → Beleg und die ersten Regeln](assets/screenshots/regeln-handy.png)

## Einstellungen

Am Tor selbst gibt es nichts einzustellen: Die Regeln sind in der Basisversion **nur lesbar**. Diese Regeln gelten (kleinere Priorität zuerst):

| Regel | Name                                  | Priorität | Was sie bedeutet                                                                                                                                                                            |
| ----- | ------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-003 | Einrichtung mit Einrichtungs-Code     | 50        | Mit dem Einrichtungs-Code darfst du nur die Einrichtung abschließen                                                                                                                         |
| R-004 | Anmelden mit Passwort                 | 50        | Mit dem Passwort darfst du dich nur anmelden                                                                                                                                                |
| R-006 | Nachweis passt nicht zur Aktion       | 60        | Für jede andere Aktion lehnt das Tor Passwort und Einrichtungs-Code ausdrücklich ab; dafür gilt nur deine Sitzung                                                                           |
| R-001 | Besitzer verwaltet seine Installation | 100       | Mit deiner Sitzung darfst du alles an deiner Installation verwalten                                                                                                                         |
| R-002 | Bot darf antworten                    | 100       | Der Bot einer Unterhaltung darf für diese Unterhaltung ein Modell anfragen, wenn alle Grenzen eingehalten sind                                                                              |
| R-005 | Bot fragt vor Werkzeugen              | 100       | Bevor der Bot einer Unterhaltung ein Werkzeug benutzt, fragt PaiBot dich. Fragen gibt es in dieser Fassung noch nicht; ein Werkzeug, das nur diese Regel träfe, wird deshalb nicht benutzt  |
| R-007 | Einmal erlaubt                        | 100       | Ein Werkzeug-Aufruf, den du freigegeben hast, darf genau einmal laufen: nur mit deiner erteilten, unbenutzten und nicht abgelaufenen Freigabe für genau diese Argumente                     |
| R-008 | Ausführen nur mit Freigabe            | 200       | Ohne gültige Freigabe lehnt das Tor die Ausführung eines wartenden Werkzeug-Aufrufs ab                                                                                                      |
| R-010 | Bot liest in der Doku seiner Version  | 90        | Der Bot einer Unterhaltung darf in der mitgelieferten Doku nachschlagen (eingebaut, nur lesen, nichts nach außen). Das Werkzeug „In der Doku nachschlagen“ ist das einzige, das sie erlaubt |
| R-999 | Ohne passende Regel                   | 1000000   | Passt keine andere Regel, fragt das Tor. In der Basisversion heißt das: nichts wird ausgeführt, Meldung „Dafür gibt es noch keine Regel.“                                                   |

Kurz: Der Einrichtungs-Code gilt nur für die Einrichtung, das Passwort nur fürs Anmelden, sonst zählt deine Sitzung. R-007 und R-008 gehören wie V-08 und V-09 zur Freigabe eines Werkzeug-Aufrufs; die kennt die aktuelle Fassung des Tors noch nicht.

Vor den Grenzen und Regeln prüft das Tor feste Vorbedingungen. Sie beschreiben den Zustand, in dem eine Aktion überhaupt Sinn ergibt. Ist eine verletzt, wird die Aktion abgelehnt, und die Meldung nennt sie. Fehlt die Angabe, die eine Vorbedingung braucht, gilt sie als verletzt.

| Vorbedingung | Name                            | Was sie prüft                                                                                                     | Betrifft                                                               |
| ------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| V-01         | Unterhaltung vorhanden          | Die Unterhaltung gibt es                                                                                          | Nachricht senden, Unterhaltung als Datei sichern, Antwort neu erzeugen |
| V-02         | Kein Lauf aktiv                 | In der Unterhaltung antwortet der Bot gerade nicht                                                                | Nachricht senden, Antwort neu erzeugen                                 |
| V-03         | Lauf aktiv                      | Es gibt eine laufende Antwort, die sich abbrechen lässt                                                           | Antwort abbrechen                                                      |
| V-04         | Datenschleuse eingerichtet      | Beim Einschalten der Datenschleuse ist ihr Dienst eingerichtet                                                    | Datenschleuse schalten                                                 |
| V-05         | Lauf läuft                      | Die Antwort, zu der ein Werkzeug-Aufruf gehört, läuft noch                                                        | Werkzeug aufrufen, Werkzeug nach Freigabe ausführen                    |
| V-06         | Aktuelles Passwort bestätigt    | Beim Ändern des Passworts wurde das aktuelle Passwort geprüft                                                     | Passwort ändern                                                        |
| V-07         | Einrichtung offen               | Die Einrichtung ist noch nicht abgeschlossen                                                                      | Einrichtung abschließen                                                |
| V-08         | Aufruf wartet auf Freigabe      | Der Werkzeug-Aufruf wartet noch auf deine Antwort und ist nicht abgelaufen                                        | Werkzeug-Aufruf beantworten                                            |
| V-09         | Freigabe passt zum Aufruf       | Deine Antwort gilt genau den Argumenten, die gespeichert sind                                                     | Werkzeug-Aufruf beantworten                                            |
| V-10         | Passwort zum Aufheben bestätigt | Beim Aufheben des Not-Aus wurde dein aktuelles Passwort in derselben Anfrage geprüft (beim Anhalten entfällt sie) | Not-Aus umschalten                                                     |
| V-11         | Letzte Antwort                  | Neu erzeugt wird nur die letzte Antwort der Unterhaltung                                                          | Antwort neu erzeugen                                                   |
| V-12         | Werkzeug angeboten              | Das Werkzeug gibt es, und es stand für diesen Schritt zur Wahl                                                    | Werkzeug aufrufen                                                      |
| V-13         | Eingabe des Werkzeugs gültig    | Die Eingabe passt zum Werkzeug                                                                                    | Werkzeug aufrufen                                                      |
| V-14         | Aufrufe je Schritt              | Ein Schritt ruft höchstens so viele Werkzeuge auf wie erlaubt                                                     | Werkzeug aufrufen                                                      |

Zusätzlich gibt es feste Grenzen. Sie gelten immer, auch wenn eine Regel etwas erlaubt. Ist eine Grenze verletzt, wird die Aktion abgelehnt, und die Meldung nennt die Grenze.

| Grenze | Name                              | Was sie prüft                                                                                                                                                                            | Betrifft                                                                   |
| ------ | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| G-01   | Datenschleuse gefordert           | Ist die Datenschleuse für die Unterhaltung an, muss die Anfrage über sie laufen und sie muss erreichbar sein. Es gibt keinen Rückfall auf den direkten Weg                               | Modell anfragen                                                            |
| G-02   | Anbieter aktiv und Region erlaubt | Der Anbieter ist eingeschaltet und steht in der EU oder läuft bei dir (lokal). Anbieter außerhalb der EU lehnt die Basisversion ab                                                       | Modell anfragen                                                            |
| G-03   | Länge                             | Die Eingabe ist höchstens so lang wie erlaubt; eine Anfrage verlangt höchstens so viel Ausgabe, wie für deinen Bot eingestellt ist                                                       | Nachricht senden, Modell anfragen                                          |
| G-04   | Tagesbudget                       | Hast du ein Tagesbudget gesetzt, muss der Verbrauch des Tages darunter liegen. Ohne Budget entfällt die Grenze                                                                           | Modell anfragen                                                            |
| G-05   | Not-Aus                           | Ist der Not-Aus an, wird jede betroffene Aktion abgelehnt (Meldung „Alle Bots sind angehalten.“). Das Umschalten des Not-Aus selbst ist nie betroffen, du kannst ihn also immer aufheben | Nachricht senden, Antwort neu erzeugen, Modell anfragen, Werkzeug aufrufen |
| G-16   | Schritte je Lauf                  | Eine Antwort macht höchstens so viele Schritte wie erlaubt                                                                                                                               | Modell anfragen                                                            |
| G-17   | Werkzeug-Aufrufe je Lauf          | Eine Antwort ruft höchstens so viele Werkzeuge auf wie erlaubt                                                                                                                           | Werkzeug aufrufen                                                          |
| G-18   | Token je Lauf                     | Eine Antwort verbraucht zusammen höchstens so viele Token wie erlaubt (bisheriger Verbrauch plus Schätzung für den nächsten Schritt)                                                     | Modell anfragen                                                            |

G-16 und G-18 prüfen jeden Schritt einer Antwort mit den Werten aus den Einstellungen: höchstens 8 Schritte und 60 000 Token je Antwort (der Startwert für Token je Antwort kann beim Update höher liegen, wenn ein Bot eine höhere Ausgabegrenze hat). In dieser Version lassen sich diese Werte nicht in der Oberfläche ändern. Solange Pai keine Werkzeuge hat, macht eine Antwort genau einen Schritt. Fehlt eine Angabe, die G-16, G-17 oder G-18 braucht, gilt die Grenze als verletzt, nie als „trifft hier nicht zu“.

**Für Werkzeuge vorbereitet:** Die Vorbedingungen V-12 bis V-14, die Grenze G-17 und der Deckel D-01 betreffen nur Werkzeug-Aufrufe. D-01 („Nach fremden Inhalten fragen“) greift nach den Regeln: Hat dein Bot in einer Anfrage schon fremde Inhalte gelesen, und will er danach etwas schreiben oder nach außen senden, wird aus „erlaubt“ ein „fragen“. Keine Regel und keine Einstellung hebt den Deckel auf. Fragen an dich gibt es in dieser Fassung noch nicht; bräuchte ein Werkzeug deine Erlaubnis, lehnt PaiBot ab.

**Nummern:** Diese Nummern gibt es in dieser Fassung:

| Art          | Nummern                                                                |
| ------------ | ---------------------------------------------------------------------- |
| Regeln       | R-001 bis R-008, R-010, R-014 (Apps, siehe „Pai liest in Apps“), R-999 |
| Vorbedingung | V-01 bis V-14                                                          |
| Grenzen      | G-01 bis G-05, G-16 bis G-18                                           |
| Deckel       | D-01                                                                   |

Lücken in der Nummerierung sind Absicht: Jede Nummer wird nur einmal vergeben und nie neu belegt.

### Pai liest in Apps (Fassung 3)

**Stand:** Fassung 3 ist eingefroren; das Tor entscheidet heute nach Fassung 6 (siehe [Zusammenarbeit von Bots](#zusammenarbeit-von-bots-fassung-5)), die alles hier Beschriebene unverändert übernimmt. Belege der Fassung 3 werden weiter nach Fassung 3 geprüft. Die Datenbank kann Apps, ihre Werkzeuge und den Zugriff der Bots speichern. Apps verbindest du auf der Seite „Apps“ ([Apps](funktion-apps.md)). Die Regeln stehen hier, damit du siehst, wie das Tor über Apps entscheidet.

Mit Fassung 3 kommen vier Aktionen dazu, alle nur von dir: eine App verbinden (oder erneut testen), ein Werkzeug der App einstufen („liest“, „schreibt“ oder „gesperrt“), einem Bot Zugriff geben („kein Zugriff“ oder „darf lesen“) und eine App trennen. Ein Zugriff „darf schreiben“ kommt in Fassung 3 nicht vor.

| Nummer | Name                               | Was sie prüft                                                                                                                                                                                                                                                                                                           | Betrifft                     |
| ------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| R-014  | Bot liest in Apps mit Lese-Zugriff | Regel, Priorität 90: Der Bot einer Unterhaltung darf ein Werkzeug einer App aufrufen, wenn du es als „liest“ bestätigt hast und dem Bot „darf lesen“ gegeben hast. Sie gilt nur in einem Lauf, den du im Chat mit diesem Bot angestoßen hast: nie im Teamchat und nie bei einem anderen Auslöser, etwa einer Automation | Werkzeug aufrufen            |
| V-19   | Adresse der App erlaubt            | Vorbedingung: nur `https`, nur öffentliche Adressen, Port 443, ohne Benutzer-Teil, ohne Anfrage-Teil (`?…`) und ohne Anker (`#…`)                                                                                                                                                                                       | App verbinden                |
| V-38   | Gesehene Fassung des Werkzeugs     | Vorbedingung: Du bestätigst genau die Fassung des Werkzeugs, die du gesehen hast. Hat die App das Werkzeug inzwischen geändert oder entfernt, wird nichts bestätigt                                                                                                                                                     | Werkzeug einer App einstufen |
| G-06   | Zugriff des Bots auf die App       | Grenze: Der Bot hat „darf lesen“, und das Werkzeug ist als „liest“ bestätigt. Ist die App getrennt oder ihre Anmeldung nicht mehr gültig, zählt der Zugriff als „kein Zugriff“, und der Aufruf wird abgelehnt                                                                                                           | Werkzeug einer App aufrufen  |
| G-07   | Werkzeug bestätigt und unverändert | Grenze: Das Werkzeug ist bestätigt, und es ist genau die Fassung, die du bestätigt hast. Ändert die App Beschreibung, Schema oder Hinweise, wird das Werkzeug als „geändert“ gespeichert und nicht mehr aufgerufen, bis du es neu bestätigst                                                                            | Werkzeug einer App aufrufen  |
| G-08   | Adresse der App unverändert        | Grenze: Der Aufruf geht genau an die Adresse, für die du bestätigt hast                                                                                                                                                                                                                                                 | Werkzeug einer App aufrufen  |
| G-40   | Eine App je Schritt                | Grenze: In einem Schritt liest Pai nur in einer App, nämlich in der des ersten Aufrufs dieses Schritts. Ein Aufruf an eine zweite App wird abgelehnt                                                                                                                                                                    | Werkzeug einer App aufrufen  |

Keine Regel hebt G-06, G-07, G-08 oder G-40 auf. Läuft Pai nicht, weil du im Chat geschrieben hast, sondern aus einem anderen Anlass, greift R-014 nicht; dann fragt die Standard-Regel R-005, und weil Fragen in dieser Version abgelehnt heißt, liest Pai nicht in der App. Fehlt eine Angabe, die eine dieser Grenzen braucht, gilt sie als verletzt. Bei eingebauten Werkzeugen wie „In der Doku nachschlagen“ entfallen die vier Grenzen.

Auch ein lesendes Werkzeug einer App geht immer nach außen, und sein Ergebnis gilt als fremder Inhalt. Hat Pai etwas aus einer App gelesen, greift deshalb der Deckel D-01: Danach schickt Pai nichts mehr nach außen, auch keine weitere Leseanfrage, solange dieser Text in der Anfrage mitgeschickt wird. Fragen kommt mit einer späteren Version.

Im Beleg eines Aufrufs stehen neben der Kennung der App auch die Kennung des Werkzeugs der App (`wzg_…`), seine Fassung und die Abdrücke, nie die Adresse der App oder dein Token.

„Liest“ ist deine Einschätzung. Ob ein Werkzeug bei der App wirklich nichts ändert, kann PaiBot nicht prüfen; die Angabe „nur lesend“ einer App übernimmt PaiBot nie als Einstufung.

### Bots pausieren und Teams (Fassung 4)

**Stand:** Fassung 4 ist eingefroren; das Tor entscheidet heute nach Fassung 6 (siehe [Zusammenarbeit von Bots](#zusammenarbeit-von-bots-fassung-5)), die alles hier Beschriebene unverändert übernimmt. Belege der Fassung 4 werden weiter nach Fassung 4 geprüft. Bots anlegen, pausieren, löschen und in Teams ordnen bedienst du auf den Seiten „Bots und Teams“ und „Bot“ ([Bots und Teams](funktion-bots-und-teams.md)). **Noch nicht bedienen kannst du:** ein Team aus einer Vorlage anlegen (Entwürfe) und einen Faden beginnen. Diese Aktionen gibt es im Tor, damit jede später durch dasselbe Tor läuft und einen Beleg bekommt. Die Regeln stehen hier, damit du siehst, wie das Tor über Bots und Teams entscheidet.

Mit Fassung 4 kommen dreizehn Aktionen dazu, alle nur von dir und nie von einem Bot: einen Bot anlegen, löschen oder pausieren, ein Team anlegen, ändern oder löschen, einen Bot einem Team zuordnen, einen Entwurf für ein Team erstellen, verwerfen, anlegen oder zurücknehmen, einen Faden anlegen und den Stabschef-Schalter setzen. Eine Regel, die einem Bot das erlaubt, gibt es nicht und lässt sich nicht anlegen: Das Tor lehnt jede dieser Aktionen mit einem Bot als Auslöser ab, auch bei einer Regel, die alles erlaubt.

**Ein pausierter Bot antwortet nicht.** Die Pause gilt sofort, auch mitten in einer Antwort: Ruft er danach noch ein Werkzeug auf oder fragt das Modell, lehnt das Tor ab. Pausieren und fortsetzen kannst du auf der Seite des Bots ([Bots und Teams](funktion-bots-und-teams.md)).

| Nummer | Name                                  | Was sie prüft                                                                                                     |
| ------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| G-15   | Bot nicht pausiert                    | Grenze: Der Bot der Unterhaltung ist nicht pausiert (bei Nachricht senden, Modell anfragen und Werkzeug aufrufen) |
| G-32   | Umfang des Entwurfs                   | Grenze: Der Entwurf hat nicht mehr Bots als erlaubt                                                               |
| G-33   | Bots insgesamt                        | Grenze: Nach dem Anlegen gibt es nicht mehr Bots als erlaubt                                                      |
| G-34   | Offene Entwürfe und Entwürfe je Tag   | Grenze: Es liegen nicht zu viele Entwürfe offen, und es entstehen nicht zu viele an einem Tag                     |
| V-25   | Team vorhanden                        | Vorbedingung: Das Team gibt es                                                                                    |
| V-27   | Entwurf offen                         | Vorbedingung: Der Entwurf ist noch offen                                                                          |
| V-28   | Entwurf unverändert seit der Vorschau | Vorbedingung: Du legst genau den Entwurf an, den du gesehen hast                                                  |
| V-29   | Namen im Entwurf frei                 | Vorbedingung: Kein Name aus dem Entwurf ist schon vergeben                                                        |
| V-30   | Modelle im Entwurf vorhanden          | Vorbedingung: Jedes Modell aus dem Entwurf gibt es bei dir                                                        |
| V-31   | Ansprechpartner gehört zum Entwurf    | Vorbedingung: Der Ansprechpartner ist ein Bot des Entwurfs                                                        |
| V-37   | Standard-Bot bleibt                   | Vorbedingung: Dein Standard-Bot lässt sich nicht löschen                                                          |
| V-42   | Kein Lauf des Bots aktiv              | Vorbedingung: Ein Bot, der gerade antwortet, lässt sich nicht löschen                                             |
| V-43   | Team unbenutzt und unverändert        | Vorbedingung: Ein Entwurf lässt sich nur zurücknehmen, wenn nichts davon benutzt oder geändert wurde              |
| V-44   | Leitung gehört zum Team               | Vorbedingung: Die neue Leitung ist ein Bot des Teams                                                              |

Die Seite „Regeln“ zeigt davon die Nummern rund um Bots und Teams: G-15, G-33, V-25, V-37, V-42 und V-44. Die Nummern rund um die Entwürfe (G-32, G-34, V-27 bis V-31, V-43) stehen dort noch nicht.

Ein **Faden** ist eine Unterhaltung, die einem Team gehört und keinen eigenen Bot hat. In dieser Version nimmt ein Faden keine Nachricht an: Schreibst du in einen Faden, kommt der Hinweis „In einem Faden antwortet noch kein Bot.“, und es entsteht weder eine Nachricht noch eine Antwort.

**Löschen:** Einen Bot, der schon gearbeitet hat, und deinen Standard-Bot kann die Datenbank nicht löschen; das Tor lehnt das Löschen außerdem ab, solange ein Bot gerade antwortet. Ein Team löschst du samt seinen Fäden: Die Rückfrage nennt vorher ihre Zahl, gelöscht wird alles zusammen oder gar nichts, und abgelehnt wird es, solange in einem Faden des Teams ein Bot arbeitet. Die Belege bleiben dabei unverändert stehen – das Beweisprotokoll hängt nicht an den Fäden, und der Beleg des Löschens nennt die Zahl der Fäden, die mitgegangen sind. In der Oberfläche löschst du einen Bot auf seiner Seite („Löschen …“) und ein Team auf seiner Team-Seite („Team löschen …“, [Bots und Teams](funktion-bots-und-teams.md)).

### Zusammenarbeit von Bots (Fassung 5)

**Stand:** Die Regeln gelten: Das Tor entscheidet heute nach Fassung 6, die alles hier Beschriebene aus Fassung 5 unverändert übernimmt und den Deckel D-03 ergänzt (siehe unten). **Bedienen kannst du das noch nicht:** Es gibt noch keine Aufträge in der Datenbank, keinen Bot, der einem anderen Arbeit gibt, und keinen Knopf dafür. Jeder Lauf deiner Bots steht heute „ohne Auftrag“. Die Aktionen gibt es im Tor schon, damit später jede Übergabe durch dasselbe Tor läuft und einen Beleg bekommt.

Mit Fassung 5 kommen sieben Aktionen dazu:

- **Von Bots:** einem anderen Bot Arbeit übergeben (`auftrag.uebergeben`) und den Stand des eigenen Auftrags melden (`auftrag.melden`: fertig oder eine Frage an dich).
- **Nur von dir:** einen Auftrag abbrechen, abnehmen oder zurückgeben (auch einen schon fertigen), den Zettel eines noch nicht gestarteten Auftrags ändern und das Budget eines Auftrags erhöhen.

Wer wem Arbeit geben darf, ist fest. Es gibt genau vier Wege:

1. Pai gibt der Leitung eines Teams einen Auftrag. Das geht nur aus deinem Direkt-Chat mit Pai und nur in einer Antwort auf deine eigene Nachricht, nie aus einer Automation und nie aus einem Faden.
2. Die Leitung gibt einem Mitglied ihres Teams Arbeit.
3. Die Leitung gibt einem Mitglied Arbeit zurück.
4. Ein Mitglied mit Auftrag der Leitung bittet einen Kollegen im selben Team um eine Zulieferung.

Jeden anderen Weg lehnt das Tor ab (V-40), auch mit einer Regel, die alles erlaubt; ein Bot in einem anderen Team bekommt dabei den eigenen Code `ziel_in_anderem_team`. Ein erlaubter Weg wirkt nur, wenn du ihn eingeschaltet hast: die Zusammenarbeit am Team bzw. „Pai darf Teams Aufträge geben“. Ist der Schalter aus, fragt das Tor (R-009). Weil es noch keine Freigabe gibt, heißt das heute: abgelehnt, Code `zusammenarbeit_aus`. **Eine eigene Regel ändert daran nichts:** R-009 liegt vor jeder eigenen Regel, deshalb kann eine eigene Regel Übergaben weder erlauben noch verbieten. Steuern kannst du sie nur mit den beiden Schaltern und den festen Grenzen. Hat ein Lauf fremde Inhalte gelesen (zum Beispiel aus einem Werkzeug), gibt es keine Übergabe (Deckel D-02) und meldet der Bot seinen Auftrag auch nicht als fertig (Deckel D-03, ab Fassung 6): Fremder Text (ein Werkzeug, eine Webseite) könnte das Modell sonst dazu bringen, einen Auftrag als fertig zu melden, obwohl er das gar nicht ist; den Abschluss übernimmst dann du selbst.

Ein Bot, der unter einem Auftrag arbeitet, ruft keine Werkzeuge (G-42). Ein pausierter Bot bekommt keine Arbeit (G-15). Ein Auftrag aus einem Faden gilt nur dort: In einer anderen Unterhaltung hat derselbe Bot keinen Auftrag.

| Nummer | Name                                               | Was sie prüft                                                                                  |
| ------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| R-009  | Bot fragt vor Übergaben                            | Regel: Ein erlaubter Weg bei ausgeschaltetem Schalter wird gefragt (heute: abgelehnt)          |
| R-015  | Leitung gibt Arbeit weiter                         | Regel: Leitung an Mitglied ihres Teams, wenn die Zusammenarbeit an ist                         |
| R-016  | Bot mit Auftrag antwortet                          | Regel: Ein Bot mit gültigem Auftrag in dieser Unterhaltung darf das Modell fragen              |
| R-017  | Pai beauftragt ein Team                            | Regel: Pai an eine Leitung, aus deinem Chat, wenn du es erlaubt hast                           |
| R-018  | Bot meldet seinen Stand                            | Regel: Ein Bot meldet den Stand seines eigenen Auftrags im Faden                               |
| R-019  | Mitglied bittet Kollegen                           | Regel: Bitte im selben Team, wenn die Zusammenarbeit an ist                                    |
| V-39   | Auftrag offen                                      | Vorbedingung: Der Auftrag läuft noch (Zurückgeben geht auch bei einem fertigen)                |
| V-40   | Weg erlaubt                                        | Vorbedingung: Die Übergabe nimmt einen der vier Wege                                           |
| V-41   | Budget ausgeschöpft                                | Vorbedingung: Mehr Budget gibt es erst, wenn das bisherige aufgebraucht ist                    |
| G-09   | Tiefe                                              | Grenze: Die Kette der Übergaben wird nicht zu tief                                             |
| G-10   | Aufträge je Auftrag                                | Grenze: Ein Auftrag erzeugt nicht zu viele Unteraufträge                                       |
| G-11   | Budget                                             | Grenze: Alle Antworten zu einem Auftrag zusammen bleiben im Budget samt deinen Zuschlägen      |
| G-12   | Zeit                                               | Grenze: Ein Auftrag läuft nicht zu lange                                                       |
| G-13   | Kein Kreis                                         | Grenze: Niemand gibt Arbeit an sich selbst oder zurück nach oben                               |
| G-38   | Erwähnungen je Nachricht                           | Grenze: Eine Nachricht im Faden erwähnt nicht zu viele Bots                                    |
| G-39   | Übergaben je Lauf                                  | Grenze: Ein Lauf übergibt nicht zu oft                                                         |
| G-41   | Breite                                             | Grenze: Nicht zu viele offene Unteraufträge gleichzeitig                                       |
| G-42   | Keine Werkzeuge im Auftrag                         | Grenze: Werkzeuge nur ohne Auftrag                                                             |
| G-43   | Aufträge je Mitglied                               | Grenze: Die Leitung gibt einem Mitglied nicht zu oft Arbeit                                    |
| G-44   | Rückfragen je Faden                                | Grenze: Nicht zu viele Fragen an dich in einem Faden                                           |
| G-45   | Bitten je Auftrag                                  | Grenze: Ein Mitglied bittet nicht zu oft                                                       |
| G-46   | Zuschläge je Auftrag                               | Grenze: Du erhöhst das Budget höchstens fünfmal um je 10 000 Token                             |
| D-02   | Nach fremden Inhalten nie                          | Deckel: Nach fremden Inhalten wird jede Übergabe abgelehnt, auch eine, die sonst gefragt würde |
| D-03   | Nach fremden Inhalten kein „fertig“ (ab Fassung 6) | Deckel: Nach fremden Inhalten meldet ein Bot seinen Auftrag nicht als fertig                   |

Die Seite „Regeln“ zeigt die Grenzen und Vorbedingungen dieser Fassung noch nicht, weil du Aufträge noch nicht benutzen kannst. Neu ist auch die Herkunft „Pai“ für einen Entwurf eines Teams: Pai darf einen Entwurf schreiben, anlegen kannst nur du ihn. Einzelne Ziel-Punkte eines Auftrags hakst du nicht ab; ist der Auftrag fertig, gelten alle als erfüllt.

## So funktioniert es

- Das Tor liegt im Paket `packages/gate`. Es ist der einzige Weg, eine Aktion auszuführen (`gate.run`).
- Die Entscheidung trifft die Funktion `evaluate`. Sie ist rein: Sie liest keine Uhr, keine Datenbank, kein Netz und nutzt keine KI. Sie bekommt nur die Aktion, die Fakten (Werte wie Zeichenzahl, Region, Schalter, nie Inhalte von Nachrichten oder Schlüssel) und die Regeln.
- **Fassung der Tor-Regeln:** Das Tor entscheidet jetzt nach **Fassung 6** („Abschluss nach fremden Inhalten gesperrt“). Jeder Beleg nennt sie, ältere Belege werden nach ihrer Fassung geprüft (Belege ohne Angabe nach Fassung 1, Belege der Fassungen 2 bis 4 nach Fassung 2 bis 4, Belege der Fassung 5 nach Fassung 5). Ein älterer Stand von PaiBot, der Fassung 6 noch nicht kennt, urteilt über ihre Belege „mit dieser Fassung nicht prüfbar“, nie „ungültig“. Eine Fassung wird nie geändert; was das Tor anders entscheiden würde, kommt als neue Fassung. Fassung 6 bringt keine neue Aktion mit, nur den Deckel D-03; es gibt dafür keine Migration und keinen Weg zurück, der nötig wäre. Die Regeln R-014, R-009 und R-015 bis R-019 stehen in der Datenbank. Mach vor einem Update trotzdem eine Sicherung ([Aktualisieren](aktualisieren.md)).
- Reihenfolge: 1. Eingabe prüfen, 2. Vorbedingungen, 3. Grenzen, 4. Regeln, 5. Deckel (nur bei Aktionen mit Deckel: D-01 bei Werkzeug-Aufrufen, D-02 bei Übergaben an einen anderen Bot, D-03 bei der Meldung „fertig“). Alle Vorbedingungen der Aktion, alle Grenzen und die Deckel, die zur Aktion gehören, stehen im Beleg. Eine verletzte Vorbedingung geht einer verletzten Grenze vor; beide führen immer zur Ablehnung. Von allen Regeln, die passen, entscheidet die mit der kleinsten Priorität; sie bleibt auch bei einer Ablehnung im Beleg sichtbar.
- Regelstand: Für jede angewandte Regel stehen Kennung, Fassung und eine Prüfsumme ihres Inhalts im Beleg, dazu der Stand des Regel-Protokolls. Regeln werden nie geändert, nur als neue Fassung angehängt. Mit dem Stand lässt sich eine Entscheidung später mit genau den Regeln von damals nachrechnen, und eine nachträglich veränderte Regel fällt an der Prüfsumme auf.
- Bevor das Tor entscheidet, prüft es den Regelstand: Jede Prüfsumme muss zum Inhalt passen, und jede eingebaute Regel (Quelle „standard“, Kennung `R-…`) muss genau der Fassung gleichen, die in PaiBot selbst steht. Fehlt eine eingebaute Regel (auch, weil eine abgeschaltete höhere Fassung sie verdeckt), taucht eine unbekannte Kennung `R-…` auf, trägt eine Kennung `R-…` eine andere Quelle, ist ein Regel-Vorschlag eingeschaltet oder liegt eine Regel außerhalb des Prioritäten-Bands ihrer Quelle, entscheidet das Tor nicht, schreibt keinen Beleg und führt nichts aus (Fehler `intern`). Das gilt auch für eine leere Regel-Tabelle: Dann wird nie „alles gefragt“ und nie „alles erlaubt“, sondern abgebrochen. Regel-Vorschläge zählen nie mit.
- Das Tor nimmt Regeln nur als Regelstand an (mit Stand und Prüfsummen). Jede Entscheidung trägt deshalb ihren Regelstand und je Regel die Prüfsumme.
- Feste Prioritäten-Bänder: Eingebaute Regeln liegen bei 0 bis 999 (die Auffang-Regel R-999 bei 1 000 000), eigene Regeln und Vorschläge künftig nur bei 1 000 bis 999 999. Eine eigene Regel kommt damit immer nach allen eingebauten außer der Auffang-Regel und kann keine davon überdecken. Die Datenbank prüft dasselbe.
- Dieselbe Aktion (gleiche Aktions-Kennung) läuft nie zweimal gleichzeitig durchs Tor; die Datenbank nimmt je Aktion höchstens eine Entscheidung und ein Ergebnis an.
- Ablauf von `gate.run`:
  1. Aktion und Fakten werden geprüft. Passen sie nicht zusammen (zum Beispiel eine unbekannte Aktion), wird abgelehnt und nichts ausgeführt.
  2. Regelstand laden, prüfen und entscheiden.
  3. Beleg „Entscheidung“ schreiben. Gelingt das nicht, wird **nichts** ausgeführt.
  4. Nur bei „erlaubt“ wird die Aktion ausgeführt, mit einer Berechtigung, die nur das Tor ausstellen kann und die nur während der Ausführung gilt. Sie ist unveränderlich; bei „Modell anfragen“ trägt sie auch das Ziel der Anfrage (Origin und Abdruck von Anbieter und Adresse), damit die Anbieter-Schicht genau dorthin sendet.
  5. Beleg „Ergebnis“ schreiben: ok, Fehler, abgebrochen oder abgelehnt.
- Lehnt das Tor ab, meldet `gate.run` das mit dem Fehler `GateDenied`. Er nennt das Ergebnis (`deny`, `ask` oder `prepare`), die ganze Entscheidung, beide Belege und die Aktions-Kennung. Bei einer verletzten Vorbedingung trägt er deren Fehlercode (zum Beispiel `lauf_aktiv`), beim Not-Aus `angehalten`, bei einer verletzten Grenze eines Laufs (G-16 bis G-18) `limit_erreicht`, sonst `abgelehnt` bzw. `regel_fehlt`. „Fragen“ (`ask`) gibt es in dieser Fassung nicht als Freigabe: Ein Werkzeug-Aufruf, bei dem das Tor fragt, ist abgelehnt (Code `freigabe_noetig`), und nichts wartet.
- Werkzeug-Aufrufe deines Bots laufen als eigene Aktion `werkzeug.aufrufen` durch das Tor. Im Beleg stehen Name, Kennung, Quelle, Art und Reichweite des Werkzeugs (bei einem Werkzeug von einem MCP-Server auch dessen Name, sonst nie), Zähler für Schritte und Aufrufe und nur ein Abdruck des Aufrufs, nie die Argumente selbst. Das einzige Werkzeug dieser Fassung ist das Nachschlagen in der Doku (R-010).
- Not-Aus: Der Schalter ist die Aktion `notaus.umschalten` (Route `PUT /api/notaus`) mit eigenen Belegen. Ihre Fakten sind „soll an sein“, „war an“ und „Passwort bestätigt“, bewusst ohne den Schalter `killSwitch`; deshalb trifft G-05 sie nie. Der Zustand steht in den Einstellungen der Datenbank. Eine laufende Antwort sieht den Schalter im selben Takt wie den Stopp (alle halbe Sekunde) und endet als abgebrochen mit dem Code `angehalten`; jede neue Anfrage an ein Modell lehnt das Tor über G-05 ab.
- Freigabe und Ausführung danach (`werkzeug.freigeben`, `werkzeug.ausfuehren`, Regeln R-007 und R-008, Vorbedingungen V-08 und V-09) kennt Fassung 2 nicht; eine solche Anfrage ist ungültig und wird abgelehnt. Nur Fassung 1 hat sie entschieden.
- Für Tests gibt es den Zugang `@paibot/gate/testing` (`withTestPermit`). Er stellt eine Berechtigung auf demselben Weg aus wie das Tor, aber ohne Regeln und ohne Beleg. Eine Lint-Regel lässt ihn nur in Tests zu.
- Beide Belege einer Aktion hängen über dieselbe Aktions-Kennung zusammen. Wie Belege verkettet und geprüft werden, steht auf der Seite [Belege](funktion-belege.md).

## Grenzen

- Die Regeln sind in der Basisversion nur lesbar: Die App darf in der Datenbank keine Regeln schreiben, die eingebauten kommen allein aus den Migrationen, und eigene Regeln oder Vorschläge können dort nicht eingeschaltet sein. Eigene Regeln und Regel-Vorschläge deines Bots sind geplant; eine eigene Regel anzulegen wird dann selbst eine Aktion durch das Tor mit Beleg. Der Bot entscheidet nie für dich, er wird Regeln nur vorschlagen.
- „Fragen“ mit Freigabe-Karte ist geplant. Heute wird eine Aktion, die fragt, nicht ausgeführt; auch ein Werkzeug-Aufruf, bei dem das Tor fragt, ist abgelehnt.
- Laufen zwei Antworten gleichzeitig, prüft jede das Tagesbudget für sich; zusammen können sie es leicht überschreiten.
- „Vorbereiten“ ist geplant. Heute wird eine solche Aktion ebenfalls abgelehnt.
- Der Not-Aus hält deine Bots an, sperrt aber nicht den Zugang: Wer angemeldet ist, kann weiter alles einstellen. Ein Schalter „Zugang abriegeln“ (alle Sitzungen und Geräte widerrufen) ist geplant.
- Fortsetzen geht nur mit deinem aktuellen Passwort. Falsche Versuche zählen zusammen mit denen beim Passwort ändern (5 in 15 Minuten je Sitzung).
- Das Tor prüft nur die Fakten, die es bekommt. Es liest keine Inhalte und bewertet nicht, ob eine Antwort gut ist. Ob ein Nachweis (Sitzung, Passwort, Code) echt ist, prüft der Zugang vorher; das Tor prüft nur, ob er zur Aktion passt.

## Fehlerbehebung

| Beobachtung                                  | Ursache                                                      | Was tun                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| „Dafür gibt es noch keine Regel.“            | Für diese Aktion passt keine Regel (R-999)                   | In der Basisversion gibt es dafür keinen Weg; die Aktion ist nicht vorgesehen                    |
| „Das Tor hat die Aktion abgelehnt.“ mit G-01 | Datenschleuse ist an, aber nicht erreichbar                  | Prüf, ob die Datenschleuse läuft, oder schalte sie für diese Unterhaltung aus                    |
| Abgelehnt mit G-02                           | Anbieter ist ausgeschaltet oder steht außerhalb der EU       | Anbieter einschalten oder einen Anbieter in der EU bzw. lokal wählen                             |
| Abgelehnt mit G-03                           | Nachricht zu lang oder Ausgabegrenze der Anfrage zu hoch     | Nachricht kürzen; die Ausgabegrenze gehört zum Bot und lässt sich in der Oberfläche nicht ändern |
| Abgelehnt mit G-04                           | Tagesbudget ist aufgebraucht                                 | Bis morgen warten oder das Budget in den Einstellungen erhöhen                                   |
| „Alle Bots sind angehalten.“ (G-05)          | Not-Aus ist an                                               | Oben auf **Fortsetzen** klicken und dein aktuelles Passwort eingeben                             |
| Fortsetzen: „Das Passwort stimmt nicht.“     | Beim Aufheben fehlt das richtige Passwort (V-10)             | Aktuelles Passwort eingeben; vergessen: siehe [Zugang](funktion-einrichtung-und-zugang.md)       |
| Abgelehnt mit V-01                           | Die Unterhaltung gibt es nicht (mehr)                        | Seite neu laden und eine vorhandene Unterhaltung öffnen                                          |
| Abgelehnt mit V-02                           | Dein Bot antwortet noch                                      | Antwort abwarten oder abbrechen, dann erneut senden                                              |
| Abgelehnt mit V-03                           | Es läuft keine Antwort, die sich abbrechen lässt             | Nichts zu tun; die Antwort ist schon fertig                                                      |
| Abgelehnt mit V-04                           | Der Dienst der Datenschleuse ist nicht eingerichtet          | Datenschleuse einrichten, dann einschalten                                                       |
| Abgelehnt mit V-06                           | Das aktuelle Passwort stimmt nicht                           | Aktuelles Passwort richtig eingeben                                                              |
| Abgelehnt mit V-07                           | Die Einrichtung ist schon abgeschlossen                      | Anmelden statt neu einrichten                                                                    |
| Abgelehnt mit R-006                          | Passwort oder Code für eine Aktion, die eine Sitzung braucht | Anmelden; danach gilt deine Sitzung                                                              |
| Fehler `intern` bei jeder Aktion             | Eine eingebaute Regel in der Datenbank weicht ab             | Datenbank aus einer Sicherung wiederherstellen; nichts wurde ausgeführt                          |
