<!--
PaiBot – Doku: ein fertiges Team aus einer Vorlage oder von Pai ansehen, ändern, anlegen und
zurücknehmen.

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-28
-->

# Team aus Vorlage

**Ergebnis:** Du legst ein ganzes Team mit mehreren Bots in einem Klick an – aber erst, nachdem du alles gesehen hast, was dabei entsteht: jeden Bot, jede Anweisung im vollen Wortlaut, die Leitung und wer abnimmt. Gefällt dir etwas nicht, änderst du es vorher oder wählst einen Bot ab. Nach dem Anlegen nimmt „Rückgängig“ das ganze Team wieder zurück – und die Vorlagen bleiben da, falls du gleich ein zweites Team willst.

## Wofür

Ein Team von Hand aufzubauen heißt: Team anlegen, jeden Bot einzeln anlegen, jedem seine Aufgabe geben, die Leitung setzen. Eine Vorlage macht das in einem Schritt. Dafür musst du der Vorlage aber nicht vertrauen: Du siehst vorher genau, was sie anlegen will, Wort für Wort, und du entscheidest.

Mitgeliefert ist die Vorlage **Content-Team**: vier Bots für Artikel – Redaktion leitet, Ideen sammelt Themen, Entwurf schreibt den Text, Lektorat prüft ihn.

## So benutzt du es

1. Öffne die Seite „Bots und Teams“ (Adresse `/teams`) und klick unter dem Formular „Team anlegen“ auf den Verweis **„Team aus Vorlage“**. Du landest auf der Adresse `/team-entwurf`. Dort stehen die Vorlagen, die zu deiner Installation gehören.

   ![Seite „Team aus Vorlage“ mit der Vorlage „Content-Team“, ihrer Beschreibung und dem Knopf „Vorschau öffnen“](assets/screenshots/team-vorlage-liste.png)
2. Klick bei der Vorlage auf **„Vorschau öffnen“**. Jetzt ist ein Entwurf offen – angelegt ist noch nichts. Ist der [Not-Aus](funktion-tor.md#not-aus-alle-bots-anhalten) an, lehnt das Tor diesen Schritt ab („Alle Bots sind angehalten.“): Einen neuen Entwurf zu öffnen zählt schon als Inbetriebnahme. Trägt schon ein Team oder ein Bot den Namen aus der Vorlage – zum Beispiel, weil du dieselbe Vorlage schon einmal angelegt hast –, schlägt die Vorschau von sich aus einen freien Namen vor („Content“ wird zu „Content 2“, „Redaktion“ zu „Redaktion 2“ und so weiter); die Vorlage selbst bleibt dabei unverändert. Die Vorschau zeigt dir alles:
   - **Leitung:** welcher Bot die Arbeit verteilt und abnimmt
   - **Team und Zusammenarbeit:** Name des Teams (änderbar), „Leitung führt“ oder „Aus“, und wer abnimmt
   - **Bots:** jeder mit Namen (änderbar), Zeichen, Aufgabe und der Marke „aus Vorlage“
   - **Was das kosten kann:** neue Bots kosten nichts, solange du ihnen nicht schreibst
   - unten: wie viele Bots entstehen und wann der Entwurf verfällt

   ![Die Vorschau „Entwurf: Team Content“ mit Leitung Redaktion, den Teilen zum Abhaken, den vier Bots, dem Kosten-Hinweis und den Knöpfen „Team anlegen“ und „Verwerfen“](assets/screenshots/team-vorlage-vorschau.png)
3. Klick bei einem Bot auf **„Anweisung im vollen Wortlaut“**. Der ganze Text klappt auf – nicht nur ein Anfang, nicht „…“. Du kannst ihn hier ändern; angelegt wird dann genau der Text, der im Feld steht.

   ![Der aufgeklappte Wortlaut eines Bots: die vollständige Anweisung in einem Feld, das sich bearbeiten lässt](assets/screenshots/team-vorlage-wortlaut.png)
4. Brauchst du einen Bot nicht, nimm bei ihm das **Häkchen** weg. Er wird dann nicht angelegt. Die Leitung lässt sich nicht abwählen: Ohne sie gäbe es ein Team ohne Ansprechpartner.
5. Klick **„Team anlegen“**. Das Team und alle gewählten Bots entstehen zusammen oder gar nicht. Geht etwas schief, bleibt kein halbes Team übrig, und in den [Belegen](funktion-belege.md) steht, dass es gescheitert ist.

   An der Stelle der Vorschau steht jetzt eine kleine Karte: **„Team ‹Name› angelegt.“** mit **„Rückgängig“** und **„Zum Team“**. Darunter stehen wieder die Vorlagen und der Abschnitt „Mit Pai entwerfen“ – du kannst also gleich ein zweites Team entwerfen, ohne das erste anzutasten.

   ![Die Karte nach dem Anlegen: „Team Content angelegt.“ mit „Rückgängig“ und „Zum Team“, darunter wieder die Vorlagen-Liste](assets/screenshots/team-vorlage-angelegt.png)
6. War es doch nicht das Richtige, klick **„Rückgängig“**. Das nimmt das ganze Team zurück: Team und alle neuen Bots sind weg. Das geht nur, solange niemand mit einem der neuen Bots gearbeitet hat – hat einer schon eine Nachricht bekommen, steht der Knopf nicht mehr da (nur der Hinweis, warum), und du löschst die Bots einzeln auf der Seite [Bots und Teams](funktion-bots-und-teams.md). Willst du das Team behalten, lass die Karte einfach stehen: **„Zum Team“** führt dich zu ihm.

   ![Die Seite nach „Rückgängig“: der Hinweis, dass das Team Content zurückgenommen wurde, und der Knopf „Entwurf wieder öffnen“](assets/screenshots/team-vorlage-rueckgaengig.png)
7. Willst du gar nichts anlegen, klick **„Verwerfen“**. Der Entwurf wird geschlossen; nachlesen kannst du ihn weiter. Einen neuen bekommst du jederzeit über „Entwurf wieder öffnen“ und dieselbe Vorlage.

## Mit Pai entwerfen

Statt eine Vorlage zu nehmen, kannst du **Pai** ein Team entwerfen lassen. Pai schreibt dir einen Vorschlag; angelegt wird nichts, solange du nicht klickst.

1. Öffne `/team-entwurf`. Der Abschnitt **„Mit Pai entwerfen“** steht unter den Vorlagen. Beide – Vorlagen und Pai-Abschnitt – stehen da, solange die Seite keinen Entwurf in der großen Vorschau zeigt:
   - **Kein Entwurf:** Vorlagen und Pai-Abschnitt stehen da.
   - **Angelegter Entwurf:** oben steht die kleine Karte „Team ‹Name› angelegt.“ mit „Rückgängig“ und „Zum Team“ – darunter stehen Vorlagen und Pai-Abschnitt wie bei einer leeren Seite. Du kannst also ein zweites Team entwerfen und das erste behalten.
   - **Offener Entwurf:** Er füllt die Seite und verdeckt beides. Erst anlegen oder verwerfen, dann wie in der nächsten Zeile weiter.
   - **Verworfener, zurückgenommener oder verfallener Entwurf:** Er steht in der Vorschau und verdeckt beides. Bei ihm **„Entwurf wieder öffnen“** klicken. Danach stehen Vorlagen und der Pai-Abschnitt wieder da.
2. Schreib in einem Satz, was das Team tun soll – zum Beispiel „ein Team, das meinen Newsletter schreibt und Korrektur liest“ – und klick **„Entwurf von Pai holen“**.
3. Pai antwortet, und aus seiner Antwort wird ein Entwurf. Du landest in **derselben Vorschau** wie bei einer Vorlage: Leitung, Team, jeder Bot mit dem vollen Wortlaut, Häkchen, „Team anlegen“. Im Kopf steht „Dieser Entwurf kommt von Pai und ist ein Vorschlag“, und jeder Bot trägt die Marke **„von Pai“** statt „aus Vorlage“.
4. Ab hier ist alles wie oben: Wortlaut lesen und ändern, Bots abwählen, **„Team anlegen“**, bei Bedarf **„Rückgängig“**.

Was dabei festgelegt ist, egal was Pai schreibt:

- **Zusammenarbeit steht immer auf „Aus“.** Schreibt Pai etwas anderes, wird es auf „Aus“ gesetzt. Ein Team, in dem die Leitung führt, stellst du nachher selbst ein.
- **Pai legt nie etwas an.** Der Entwurf ist ein Vorschlag; Team und Bots entstehen nur durch deinen Klick.
- **Keine Rechte, keine Apps, keine Regeln.** Der Entwurf kann keinen App-Zugriff und keine eigene Regel mitbringen.
- Hat Pai in der Unterhaltung mit **fremden Inhalten** gearbeitet – etwa mit dem Inhalt einer Seite –, steht das als Warnung über dem Entwurf: „In dieser Unterhaltung waren fremde Inhalte im Spiel. Lies den Wortlaut, bevor du anlegst.“ Die Warnung hängt am Entwurf selbst.
- In den [Belegen](funktion-belege.md) steht, dass dieser Entwurf von **Pai** kommt. Aus welcher Antwort er stammt, steht am Entwurf selbst.
- **Dein Satz geht durch die [Datenschleuse](funktion-datenschleuse.md), wenn du sie als Standard an hast.** Dieser Weg schaltet sie nicht aus: Steht dein Standard auf „An“, verlässt der Satz PaiBot maskiert – das ist wichtig, weil in so einem Satz leicht Namen von Kunden oder Angehörigen stehen. Ist die Datenschleuse an, aber nicht bereit, holt PaiBot keinen Entwurf und sagt dir den Grund, statt den Satz ungeschützt zu schicken.

Antwortet Pai etwas, das kein Entwurf ist, steht da: **„Pai hat keinen lesbaren Entwurf geliefert.“** Dazu zwei Wege: **„Nochmal“** fragt Pai erneut, **„Leer von Hand“** bringt dich auf [Bots und Teams](funktion-bots-und-teams.md), wo du ein Team selbst anlegst. Angelegt wurde in diesem Fall nichts.

## So sieht es aus

Die Bilder zu den einzelnen Schritten stehen oben in der Anleitung (Beispiel-Daten, Haupt-Assistent „Pai“, Test-Anbieter). Am Handy steht alles untereinander; Häkchen, Wortlaut und Knöpfe bleiben erreichbar:

![Die Vorschau des Team-Entwurfs auf dem Handy](assets/screenshots/team-vorlage-vorschau-handy.png)

## Einstellungen

| Einstellung    | Wo                                                                   | Bedeutung                                                                                                                                     | Standard             |
| -------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Vorlage        | Seite „Team aus Vorlage“                                             | Welches Team vorgeschlagen wird                                                                                                               | Content-Team         |
| Satz an Pai    | Abschnitt „Mit Pai entwerfen“                                        | Woraus Pai den Entwurf schreibt                                                                                                               | leer                 |
| Datenschleuse  | [Datenschleuse](funktion-datenschleuse.md)                           | Dein Standard gilt auch für den Satz an Pai; dieser Weg setzt keinen eigenen Wert                                                             | aus                  |
| Anweisung      | Vorschau, „Anweisung im vollen Wortlaut“                             | Der Text, mit dem der neue Bot arbeitet                                                                                                       | Wortlaut der Vorlage |
| Häkchen je Bot | Vorschau                                                             | Ob dieser Bot angelegt wird; die Leitung ist fest                                                                                             | alle Bots gewählt    |
| Not-Aus        | Seitenleiste ([Das Tor](funktion-tor.md#not-aus-alle-bots-anhalten)) | Ist er an, lehnt das Tor das Öffnen einer neuen Vorschau und das Anlegen ab. Lesen, Ändern am offenen Entwurf, Verwerfen und Rückgängig gehen | aus                  |
| Verfall        | –                                                                    | Nach dieser Zeit lässt sich der Entwurf nicht mehr anlegen                                                                                    | 7 Tage               |

Sind die Einstellungen deiner Installation noch nicht angelegt oder nicht lesbar, gilt der Not-Aus als **an**: PaiBot sperrt dann das Öffnen einer Vorschau und das Anlegen, statt sie aus Mangel an Daten zu erlauben.

## So funktioniert es

- Die Vorlagen liegen **als Dateien in der Installation**, nicht im Netz. Zum Anzeigen wird nichts abgerufen; die App käme auch ohne Internet an sie heran.
- Jeder Schritt geht durch das Tor und bekommt zwei [Belege](funktion-belege.md) – einen für die Entscheidung und einen für das Ergebnis: Vorschau öffnen, verwerfen, anlegen, zurücknehmen ([Das Tor](funktion-tor.md)).
- Beim Anlegen schickt die Seite **keinen Inhalt**, sondern nur, was du geändert hast: welche Bots du abgewählt hast und welche Anweisungen du neu geschrieben hast. Dazu kommt der Fingerabdruck des Entwurfs, der dir gezeigt wurde. Den Rest nimmt der Server aus dem gespeicherten Entwurf und rechnet dessen Abdruck selbst. Passt der Abdruck nicht – hat sich der Entwurf also inzwischen geändert –, legt er nichts an. So bestätigst du genau das, was auf dem Schirm stand, und beide Abdrücke stehen im Beleg.
- Team, Bots und der Vermerk, was zu diesem Entwurf gehört, entstehen in **einer** Datenbank-Transaktion. Es gibt keinen Zwischenstand mit halbem Team.
- „Rückgängig“ prüft vorher, ob mit den neuen Bots schon gearbeitet wurde: ein Lauf, eine Nachricht, ein Faden im neuen Team oder eine Änderung an einem der Teile. Trifft etwas davon zu, lehnt das Tor ab.
- Ein Bot-Name, der mit „Team “ beginnt, wird abgelehnt: Er würde sich wie die Anrede eines ganzen Teams lesen.
- Die neuen Bots bekommen das Modell deines Haupt-Assistenten, wenn die Vorlage kein eigenes nennt. Sie bekommen **keinen App-Zugriff und keine eigene Regel** – die vergibst du selbst.

## Grenzen

- Mitgeliefert ist **eine** Vorlage. Eigene Vorlagen in die Installation zu legen ist nicht vorgesehen.
- Die Seite bietet **einen** Satz und **eine** Antwort: ein Feld, ein Knopf, dann die Vorschau. Nachfragen gibt es dort nicht – du holst einen neuen Entwurf oder änderst den Wortlaut in der Vorschau.
- Ein Entwurf von Pai bringt nie „Zusammenarbeit: Leitung führt“ mit, auch wenn du danach fragst. Diesen Wert setzt du nachher auf der Seite des Teams.
- „Zusammenarbeit: Leitung führt“ und die Abnahme werden gespeichert und angezeigt; **ausgeführt werden sie noch nicht** (geplant, siehe [Bots und Teams](funktion-bots-und-teams.md)). In einem Team antwortet heute jeder Bot für sich.
- Team- und Bot-Namen lassen sich in der Vorschau ändern (reiner Text, gleiche Regeln wie von Hand); die Leitung wandert mit. Ein leerer Name sperrt „Team anlegen“ sofort, genau wie beim Umbenennen von Hand. Umbenennen eines bestehenden Bots (Farbe, Form, Steckbrief) geht erst auf der Seite des Teams.
- Ein Entwurf verfällt nach 7 Tagen. Danach ist er nur noch zum Nachlesen da; einen neuen öffnest du aus derselben Vorlage. Ein verfallener Entwurf belegt keinen der fünf Plätze für offene Entwürfe mehr.
- „Rückgängig“ gibt es nur für das ganze Team. Einen einzelnen Bot daraus entfernst du auf der Seite [Bots und Teams](funktion-bots-und-teams.md).
- Löschst du das angelegte Team später selbst auf der Seite [Bots und Teams](funktion-bots-und-teams.md), bleibt die Karte „Team ‹Name› angelegt.“ stehen – sie ist der Beleg, dass etwas angelegt wurde. „Zum Team“ und „Rückgängig“ verschwinden dann aber aus ihr: Das Team gibt es nicht mehr, der Verweis führte ins Leere und zurücknehmen lässt sich auch nichts mehr.
- Die Karte „Team ‹Name› angelegt.“ gehört immer dem **neuesten** Entwurf. Öffnest du danach eine zweite Vorschau und verwirfst sie, ist dieser verworfene Entwurf der neueste: Dann steht er in der Vorschau, und die Karte mit „Rückgängig“ und „Zum Team“ ist nicht mehr zu sehen. Mit **„Entwurf wieder öffnen“** kommst du zu den Vorlagen zurück; zum Team gehst du dann über [Bots und Teams](funktion-bots-und-teams.md).

## Fehlerbehebung

| Beobachtung                                                                                                                                                                   | Ursache                                                                                                                                         | Was tun                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| „Der Entwurf hat sich geändert, seit du ihn angesehen hast. Nichts wurde angelegt.“                                                                                           | Der Inhalt hat sich geändert, seit die Vorschau geladen wurde                                                                                   | Die Seite neu laden, die Vorschau noch einmal lesen und erneut anlegen                                                                                                                                                 |
| „Der Name „{name}“ ist schon vergeben.“                                                                                                                                       | Ein Team oder Bot trägt den Namen schon                                                                                                         | Anderen Namen in der Vorschau eintragen                                                                                                                                                                                |
| „Ein Name aus dem Entwurf ist schon vergeben.“ (selten, erst beim Klick auf „Team anlegen“)                                                                                   | Ein Team oder Bot trägt den Namen schon, seit die Vorschau geladen wurde                                                                        | Anderen Namen in der Vorschau eintragen und erneut anlegen                                                                                                                                                             |
| „Gib deinem Team einen Namen.“ / „Gib deinem Bot einen Namen.“                                                                                                                | Der Team-Name oder ein Bot-Name in der Vorschau ist leer oder nur Leerzeichen                                                                   | Einen Namen eintragen; „Team anlegen“ bleibt ohnehin grau, solange ein Name leer ist                                                                                                                                   |
| „Wähle im Entwurf ein Modell, das du eingerichtet hast.“                                                                                                                      | Es ist noch kein Modell eingerichtet, also hat auch der Haupt-Assistent keines                                                                  | Zuerst unter [Anbieter und Modelle](funktion-anbieter-und-modelle.md) ein Modell einrichten                                                                                                                            |
| „Alle Bots sind angehalten.“ beim Anlegen oder beim Öffnen einer neuen Vorschau                                                                                               | Der Not-Aus ist an                                                                                                                              | Den [Not-Aus](funktion-tor.md#not-aus-alle-bots-anhalten) aufheben: Knopf „Fortsetzen“ oben in der Seitenleiste, mit deinem Passwort                                                                                   |
| Der Knopf „Team anlegen“ ist grau, darüber steht ein Hinweis                                                                                                                  | Der Not-Aus ist an                                                                                                                              | Wie oben; den offenen Entwurf lesen und ändern, ihn verwerfen und „Rückgängig“ gehen weiter                                                                                                                            |
| Der Entwurf lässt sich nicht mehr anlegen, obwohl er noch da ist                                                                                                              | Die 7 Tage sind um                                                                                                                              | „Entwurf wieder öffnen“ und die Vorlage noch einmal nehmen                                                                                                                                                             |
| „Alle Bots sind angehalten.“, obwohl der Not-Aus aus ist                                                                                                                      | Die Einstellungen der Installation fehlen oder sind nicht lesbar                                                                                | Die Einrichtung abschließen; hilft das nicht, ins Log von PaiBot schauen                                                                                                                                               |
| „Pai hat keinen lesbaren Entwurf geliefert.“                                                                                                                                  | Pais Antwort war kein Entwurf, sondern Fließtext oder abgeschnitten                                                                             | „Nochmal“ klicken; hilft das nicht, mit „Leer von Hand“ selbst anlegen                                                                                                                                                 |
| Der Abschnitt „Mit Pai entwerfen“ fehlt                                                                                                                                       | Die Seite zeigt einen Entwurf in der großen Vorschau – offen, verworfen, zurückgenommen oder verfallen –, oder es gibt keinen Haupt-Assistenten | Einen offenen Entwurf anlegen oder verwerfen, dann bei ihm „Entwurf wieder öffnen“ klicken; nach dem Anlegen stehen Vorlagen und Pai-Abschnitt unter der Karte von selbst wieder da; sonst die Einrichtung abschließen |
| Die Karte „Team … angelegt.“ ist verschwunden                                                                                                                                 | Es gibt einen neueren Entwurf; er steht in der Vorschau                                                                                         | Bei ihm „Entwurf wieder öffnen“ klicken; zum Team führt dann der Weg über [Bots und Teams](funktion-bots-und-teams.md)                                                                                                 |
| In der Karte fehlt der Knopf „Rückgängig“ – oder er war noch da und nach dem Klick steht „Das Team lässt sich nicht mehr zurücknehmen: Es wurde schon benutzt oder geändert.“ | Mit einem der neuen Bots wurde schon gearbeitet (die Meldung nur, wenn das zwischen dem Laden der Seite und dem Klick geschah)                  | Die Bots einzeln auf der Seite [Bots und Teams](funktion-bots-und-teams.md) löschen                                                                                                                                    |
| „Es gibt hier keine Vorlagen.“                                                                                                                                                | Im Installations-Abbild fehlt der Ordner mit den Vorlagen                                                                                       | Das Abbild neu bauen oder aktualisieren ([Aktualisieren](aktualisieren.md))                                                                                                                                            |
| In der Karte „Team … angelegt.“ stehen weder „Zum Team“ noch „Rückgängig“                                                                                                     | Das angelegte Team wurde inzwischen gelöscht                                                                                                    | Nichts – die Karte bleibt als Beleg stehen. Ein neues Team legst du aus derselben Vorlage an                                                                                                                           |
