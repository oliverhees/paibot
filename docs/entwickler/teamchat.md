<!--
PaiBot – Entwickler-Seite: Regeln für Teams aus Bots (feste Zeilen, Staffelstab, Zähl-Fakten).

Autor:     Oliver Hees
Website:   https://paibot.de
Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
Seit:      2026-11-21
-->

# Teamchat: Regeln für Teams – für Entwickler

**Anwender-Doku:** [Teamchat: der Faden](../funktion-teamchat.md).

Die Seite hat zwei Teile: zuerst die reinen Raum-Regeln (`packages/agents/src/raum/`, ohne Datenbank, ohne Uhr, ohne Modell), danach ab „Der Faden“ der Weg, auf dem Web-App und Worker sie benutzen.

## Zweck und Entscheidung

In einem Team arbeiten mehrere Bots an einem Auftrag. Die Funktionen in `packages/agents/src/raum/` beantworten dafür vier Fragen, jeweils ohne Modell, ohne Datenbank und ohne Uhr: Wer antwortet auf eine Nachricht der Person (`packages/agents/src/raum/regeln.ts#bestimmeAntworter`)? Welche Wünsche stehen in der fertigen Antwort eines Bots (`packages/agents/src/raum/zeilen.ts#erkenneZeilen`)? Wer hat danach den Staffelstab (`packages/agents/src/raum/regeln.ts#ermittleNaechstenSchritt`)? Welche Zahlen gibt es zu Aufträgen, Bitten und Breite (`packages/agents/src/raum/zaehlen.ts`)?

Entscheidungen, die im Code belegt sind:

- **Nur feste Zeilen wirken.** Ein Bot reagiert nicht auf die bloße Erwähnung eines anderen Bots. Was ein Bot weitergeben will, steht allein in einer festen Zeile seiner eigenen, normal beendeten Antwort (`packages/agents/src/raum/zeilen.ts#erkenneZeilen`). Nachrichten, die nicht vom Besitzer stammen, werden von `bestimmeAntworter` nicht einmal nach `@` durchsucht.
- **Die Funktionen entscheiden nichts.** Sie liefern Wünsche und Fakten (Weg, Länge des Zettels, Breite, Zahlen). Ob etwas gilt, entscheidet allein das Tor; so gibt es keinen zweiten Weg ohne Beleg (Kommentar in `packages/agents/src/raum/grenzen.ts#messeAuftragsGrenzen`). `erkenneZeilen` wirft nie, auch nicht bei Eingaben, die nicht passen (Test „wirft nie“ in `packages/agents/src/raum/zeilen.test.ts`). `bestimmeAntworter` wirft bei einer Höchstzahl der Erwähnungen außerhalb des erlaubten Bereichs einen `RangeError` (`packages/agents/src/raum/erwaehnungen.ts#erkenneErwaehnungen`).
- **Ohne Erwähnung ist die Leitung dran**, mit Erwähnung die Genannten nacheinander und danach die Leitung (`packages/agents/src/raum/regeln.ts#bestimmeAntworter`). Wer dran ist, bestimmt nie ein Modell.

## Aufbau

| Datei                                      | Aufgabe                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `packages/agents/src/raum/zeilen.ts`       | `erkenneZeilen`: feste Zeilen in einer Bot-Antwort, Zettel, Weg, Möglichkeiten, Breite                               |
| `packages/agents/src/raum/regeln.ts`       | `bestimmeAntworter`, `ermittleNaechstenSchritt` (Staffelstab), `bewerteBesitzerNachricht`, `ermittleSammelAusloeser` |
| `packages/agents/src/raum/zaehlen.ts`      | Zähl-Fakten: Aufträge je Mitglied und Wurzel, Bitten je Auftrag, Breite                                              |
| `packages/agents/src/raum/erwaehnungen.ts` | `erkenneErwaehnungen` für Nachrichten der Person, `ohneCodeUndZitate`                                                |
| `packages/agents/src/raum/namen.ts`        | `vergleichsName`, `aehnlichkeitsForm`, `namensKonflikte`                                                             |
| `packages/agents/src/raum/grenzen.ts`      | `messeAuftragsGrenzen`: Fakten zu Tiefe, Anzahl, Token, Zeit; `tiefeImBaum` (eine Rückkehr ist keine neue Ebene)     |
| `packages/agents/src/raum/stufe.ts`        | `zeileInDieserStufe` (was mit einem Wunsch in diesem Stand geschieht), `zeilenAktionId` (abgeleitete Kennung)        |
| `packages/agents/src/raum/kreis.ts`        | `ermittleKreisFakten`: Empfänger ist Geber oder Vorfahre                                                             |
| `packages/agents/src/raum/verlauf.ts`      | `baueRaumVerlauf`: Beiträge anderer Bots als fremde Beiträge mit Namen, Lauf-Kennung und Kennzeichen                 |
| `packages/agents/src/raum/index.ts`        | Sammelexport innerhalb des Ordners                                                                                   |

Die Typen sind eigene Typen des Ordners; es gibt keinen Import aus `packages/shared`. Nach außen führt ein eigener Eingang `@paibot/agents/raum` (`packages/agents/package.json`): Die Web-App darf nur diesen importieren, nicht `@paibot/agents` im Ganzen (Regel in `biome.json`). Der Worker ruft die Regeln über `packages/agents/src/faden/weiter.ts` auf, nicht einzeln.

### Feste Zeilen (`erkenneZeilen`)

Erkannt werden `@Name: …`, `Zurück an @Name: …`, `Fertig: …`, `Frage an dich: …` und direkt darunter `Möglichkeiten: a | b | c`. Bei Pai heißt die Zeile `@Team Teamname: …`. Die Regeln im Einzelnen (`packages/agents/src/raum/zeilen.ts#erkenneZeilen`):

| Regel                                                                                                                                                                                                           | Wirkung                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Die Zeile beginnt in Spalte 0 mit ASCII `@` bzw. dem festen Wort (Groß/Klein genau) und hat einen ASCII-`:`                                                                                                     | `＠`, `：`, ein Leerzeichen davor oder `fertig:` sind keine Zeile                |
| Es wird nichts normalisiert; nur der Name wird mit `vergleichsName` verglichen (Groß/Klein, Unicode-Form)                                                                                                       | ähnlich aussehende Buchstaben treffen nie einen Bot (Hinweis `aehnlicher_name`)  |
| Zaun-Code, eingerückter Code, Zitate, Listen und deren Fortsetzungszeilen zählen nicht                                                                                                                          | keine Zeile                                                                      |
| HTML außerhalb von Code (`<` vor Buchstabe, `/`, `!`, `?`), Bidi-Steuerzeichen, andere Zeilentrenner als `\n` (`\r`, U+0085, U+000B, U+000C, U+2028, U+2029) oder ein unsichtbares Zeichen im Namen einer Zeile | aus der ganzen Antwort keine Wünsche; `grund` gesetzt, `unklar = true`           |
| Nur Antworten mit Lauf `succeeded` und Abschluss-Grund `stop`; nur im Faden und in Pais Direkt-Chat                                                                                                             | sonst keine Wünsche (`nicht_normal_beendet`, `kein_ort`)                         |
| Eine Antwort über der Höchstlänge (`MAX_ANTWORT_ZEICHEN`) wird nie teilweise gelesen                                                                                                                            | `antwort_zu_lang`                                                                |
| Zettel = Rest der Zeile bis zur nächsten festen Zeile, Leerzeile oder zum nächsten Block (Zaun, Zitat, Liste); Steuer- und Formatzeichen werden entfernt                                                        | `zettel`, `zettelLaenge`, `fertigWenn`                                           |
| Zettel länger als `MAX_ZETTEL_ZEICHEN` (2 000 Zeichen)                                                                                                                                                          | nicht gekürzt, kein Wunsch; die Zeile steht in `verworfen` mit der echten Länge  |
| `@Name:` und `Fertig:` oder andere Arten zusammen                                                                                                                                                               | `widerspruch`, keine Wünsche                                                     |
| dieselbe Art zweimal (`Fertig:`, `Frage an dich:`, `Zurück an`)                                                                                                                                                 | `mehrfach`                                                                       |
| zwei `@`-Zeilen eines Mitglieds, oder der Leitung ohne `faecher`                                                                                                                                                | `zwei_zeilen_mitglied`, `zwei_zeilen_leitung` (nicht „erste gewinnt“)            |
| `Möglichkeiten:` höchstens 3, je höchstens 120 Zeichen, ohne Link, keine leere; nur direkt unter der Frage                                                                                                      | sonst `moeglichkeiten = []` mit `moeglichkeitenGrund`; ohne Frage in `verworfen` |

Jeder Wunsch mit Ziel trägt einen Fakt `weg` mit festem Code (`WegCode`): erlaubt sind `pai_an_leitung`, `leitung_an_mitglied`, `leitung_gibt_zurueck`, `mitglied_bittet_kollegen`; jeder andere Weg hat einen eigenen Code mit Vorsatz `verboten_` (zum Beispiel `verboten_zulieferer`, `verboten_bitte_an_leitung`, `verboten_rueckgabe_von_nicht_leitung`). Dazu stehen im Fakt Rolle von Geber und Ziel, Art, Auftragsart, Art der Unterhaltung und „gleiches Team“. `Zurück an` wird nie als Bitte gelesen.

### Staffelstab (`ermittleNaechstenSchritt`)

Je Auftragsbaum arbeitet genau einer (`packages/agents/src/raum/regeln.ts#ermittleNaechstenSchritt`): Not-Aus und abgebrochene Wurzel stoppen alles, ein laufender Lauf lässt warten, ein fehlgeschlagener oder abgebrochener Lauf stoppt die Kette. Nach einem Mitglied geht der Stab an den Geber zurück (bei einer Bitte an den Bittenden; vorher kommt das nächste Mitglied eines Fächers). Endet die Leitung ohne gültige Zeile, geht der Stab an die Person, nicht wieder an die Leitung. `bewerteBesitzerNachricht` liefert, ob eine Nachricht der Person eine neue Wurzel beginnt (außer sie beantwortet eine offene Frage); `ermittleSammelAusloeser` sagt, wann ein Fächer gesammelt wird (alle im Endzustand oder Frist abgelaufen, nie nach Not-Aus oder nach dem Stoppen des Eltern-Fadens).

## Der Faden: wer die Regeln aufruft

Ein Faden ist eine Unterhaltung der Art `faden` (Team statt Bot, mit Zettel). Jeder Schritt darin ist ein Lauf unter einem Auftrag; alle Aufträge eines Schreibens hängen an einer Wurzel. Der Weg einmal durch:

| Nr. | Wo                                       | Was geschieht                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `apps/web/src/lib/faden/anlegen.ts`      | `POST /api/teams/:id/faeden`: Tor-Aktion `faden.anlegen` mit dem Abdruck des Zettels, dann `repo.faeden.anlegen`. Die Abnahme-Art kommt aus dem Team.                                                                                                                                                                                                                                                                    |
| 2   | `apps/web/src/lib/faden/senden.ts`       | Deine Nachricht: `bestimmeAntworter` und `bewerteBesitzerNachricht` entscheiden, wer antwortet und ob eine neue Wurzel beginnt. Danach in EINER Transaktion: Nachricht, alter Baum `abgebrochen` (Grund `besitzer_uebernimmt`), neue Wurzel, Lauf, Warteschlange.                                                                                                                                                        |
| 3   | `packages/agents/src/run/kontext.ts`     | Der Lauf im Faden: Verlauf über `baueRaumVerlauf` mit Autor je Beitrag, `untrustedInput` als ODER aus Lauf, Wurzel und Faden, Fakten aus `packages/agents/src/run/auftrag-fakten.ts` und `messeAuftragsGrenzen`.                                                                                                                                                                                                         |
| 4   | `packages/agents/src/run/schleife.ts`    | Im Faden bietet der Lauf keine Werkzeuge an; der Abschluss-Grund des Motors wird in derselben Transaktion gespeichert, die den Lauf schließt. `saveLiveStep` erkennt die Zeilen genau einmal auf `stream.text` (`packages/agents/src/faden/zeilen.ts#zeilenFuerAntwort`) und speichert sie in `messages.zeilen` in derselben Transaktion wie `finalize`.                                                                 |
| 5   | `packages/agents/src/faden/weiter.ts`    | Nach dem Lauf, im Handler des Workers (`apps/worker/src/lauf.ts`): liest nur die gespeicherten Wünsche (`messages.zeilen`, nie neu erkennen); je Zeile genau eine Entscheidung des Tors: `@Name:`/`Zurück an` als `auftrag.uebergeben` (Art `uebergabe`/`rueckgabe`, auch verbotene Wege → `deny`), `Fertig:` als `auftrag.melden`; dann `ermittleNaechstenSchritt`, Folge-Lauf, Stab an dich oder `wartet_auf_abnahme`. |
| 6   | `packages/agents/src/faden/nachholen.ts` | Im Aufräum-Takt des Workers (`apps/worker/src/worker.ts`): Fäden, deren Lauf seit über einer Minute beendet ist, ohne dass es weiterging, werden mit demselben Schritt fortgesetzt.                                                                                                                                                                                                                                      |
| 7   | `apps/web/src/lib/faden/kopf.ts`         | `GET /api/unterhaltungen/:id/faden`: Stand, Staffelstab und „unterbrochen“ – gerechnet aus derselben Abfrage (`repo.faeden.unterbrochene`), mit der der Worker nachholt.                                                                                                                                                                                                                                                 |
| 8   | `apps/web/src/lib/faden/stoppen.ts`      | `POST /api/unterhaltungen/:id/stoppen`: der ganze Baum dieses Fadens endet (Grund `besitzer_stoppt`), der Stab geht an dich; andere Fäden laufen weiter.                                                                                                                                                                                                                                                                 |
| 8a  | `apps/web/src/lib/faden/abnahme.ts`      | `POST /api/unterhaltungen/:id/abnehmen` (`auftrag.abnehmen`: offene Unter-Aufträge abbrechen, Wurzel `fertig`) und `POST …/zurueckgeben` (`auftrag.zurueckgeben`: Grund als Nachricht, neuer Lauf der Leitung unter derselben Wurzel, auch einer fertigen; kein neuer Auftrag). Beides nur ohne aktiven Lauf.                                                                                                            |
| 8b  | `apps/web/src/lib/faden/zeilen.ts`       | `ladeVerlauf` liefert je Antwort `zeilen`: gespeicherter Wunsch plus Beleg der Entscheidung (gefunden über `zeilenAktionId`); `ChatSeite.tsx` zeigt sie mit `ErkannteZeilen` (`packages/ui/src/faden/Zeilen.tsx`), darüber `AbnahmeLeiste.tsx`.                                                                                                                                                                          |
| 9   | `apps/web/src/lib/notaus/notaus.ts`      | Not-Aus: Transaktion 1 schaltet den Schalter (Trigger erhöht die Epoche), Transaktion 2 bricht die offenen Aufträge aller Fäden ab (Grund `notaus`).                                                                                                                                                                                                                                                                     |

Entscheidungen auf diesem Weg:

- **Der Folge-Lauf entsteht in einer einzigen bedingten Anweisung** (`packages/db/src/repo/auftraege.ts#folgeAnlegenBedingt`): Not-Aus aus **und** gleiche Epoche **und** Wurzel offen **und** Empfänger nicht pausiert stehen in der `insert … select`-Anweisung selbst. Geprüft-dann-geschrieben gäbe ein Fenster, in dem der Not-Aus dazwischenkommt; den Teil-Index „ein aktiver Lauf je Auftragsbaum“ gibt es zusätzlich.
- **Die Kennung der Entscheidung ist abgeleitet, nicht gespeichert** (`packages/shared/src/id.ts#abgeleiteteId` über Antwort und Zeilennummer). Läuft `fadenWeiter` nach einem Absturz ein zweites Mal, entsteht dieselbe Kennung, und es bleibt bei genau einem Folge-Lauf. Eine eigene Spalte hätte eine Migration gebraucht, die diese Aufgabe nicht anfasst.
- **`fadenWeiter` läuft im Handler, nie im Lauf.** Solange der Lauf offen ist, lehnt das Tor jede Übergabe mit `lauf_aktiv` ab.
- **„Unterbrochen“ wird gerechnet, nicht gespeichert** (`apps/web/src/lib/faden/kopf.ts`): Es gibt keinen zweiten Ort, der vom Stand der Aufträge abweichen könnte, und die Anzeige nennt genau die Fäden, die der Worker gleich fortsetzt.
- **Was das Tor nicht erlaubt, gilt als „keine Zeile“**: Der Stab geht dann zurück, statt dass der Faden stockt (`packages/agents/src/faden/weiter.ts#fadenWeiter`). Ausnahme: Lehnt das Tor eine Übergabe der Leitung wegen G-43 ab (Limit `auftraege_je_mitglied` verletzt), geht der Stab an dich und der Faden steht auf `wartet_auf_abnahme`, die Wurzel auf `wartet_auf_dich`.
- **`untrustedInput = true` sperrt `@Name:`/`Zurück an` und `Fertig:` gleichermaßen** (Deckel D-02 und D-03, Code `nach_fremden_inhalten`, [Das Tor und die Regeln](tor.md)): Beide Zeilen gelten dann als „keine Zeile“, unabhängig von jeder sonstigen Regel. Der Rahmen-Text weist den Bot darauf hin (`packages/agents/src/prompt.ts#SATZ_ZEILEN`), damit er stattdessen in einem Satz meldet, was er gefunden hat.
- **Zeilen werden mit der Antwort gespeichert, nicht im Handler erkannt.** Würde der Handler neu erkennen, könnte ein zwischen Ende und Handler umbenanntes Mitglied einen anderen Bot treffen. Spalte `messages.zeilen` (Migration `packages/db/drizzle/0022_zeilen.sql`): nur zusammen mit dem Abschluss (`status` von `streaming` weg) setzbar, danach unveränderlich (Trigger `paibot_messages_unveraenderlich`).
- **Rahmen-Text nur, wenn eine Übergabe gehen kann** (`packages/agents/src/run/rahmen.ts#zeilenRahmen`, `packages/agents/src/prompt.ts#SATZ_ZEILEN`): im Faden, Bot ist die Leitung, Zusammenarbeit `leitung_fuehrt`, Tiefe und Anzahl des Baums frei. Der Wortlaut ist vom Projekt freigegeben; `{{mitglieder}}` sind die Namen ohne die Leitung.
- **Eine Rückkehr ist keine neue Ebene** (`packages/agents/src/raum/grenzen.ts#tiefeImBaum`): Leitung und Mitglieder bilden einen Stern. Ohne die Regel stieße schon die dritte Übergabe eines Fadens an die Tiefe 3.
- **„Fertig:“ schließt offene Vorfahren als fertig**, nicht als abgebrochen – etwa den Rückkehr-Auftrag, unter dem die Leitung schrieb.
- **Bitte und „Frage an dich:“ sind in diesem Stand kein Wunsch mit Wirkung** (`zeileInDieserStufe` → `spaeter`): kein Tor, kein Auftrag, fester Hinweis `faden.zeile.naechste_stufe` unter der Antwort.

## Datenmodell und Migrationen

Keine eigenen Tabellen. Migration `packages/db/drizzle/0022_zeilen.sql` ergänzt `messages.zeilen jsonb` (Typ `GespeicherteZeilen` in `packages/db/src/schema/unterhaltungen.ts`: `fassung`, `grund`, `unklar`, `wuensche[]` mit Art, Zeile, Ziel, bereinigtem Zettel, `fertigWenn`, `weg`), CHECK `messages_zeilen_nur_antwort` und den ersetzten Trigger. Die Raum-Regeln bekommen ihre Eingaben als Werte; die Liste der Aufträge für `packages/agents/src/raum/zaehlen.ts` ist ein Typ (`AuftragsEintrag`), keine Tabelle. Der Faden benutzt die Tabellen aus Migration `packages/db/drizzle/0020_auftraege.sql` – `auftraege`, `faeden`, die neuen Spalten an `messages` und `runs` – über `packages/db/src/repo/faeden.ts` und `packages/db/src/repo/auftraege.ts` ([Datenbank für Aufträge](auftraege.md)).

## Schnittstellen

| Art      | Name                        | Datei                                 |
| -------- | --------------------------- | ------------------------------------- |
| Funktion | `erkenneZeilen`             | `packages/agents/src/raum/zeilen.ts`  |
| Funktion | `bestimmeAntworter`         | `packages/agents/src/raum/regeln.ts`  |
| Funktion | `ermittleNaechstenSchritt`  | `packages/agents/src/raum/regeln.ts`  |
| Funktion | `bewerteBesitzerNachricht`  | `packages/agents/src/raum/regeln.ts`  |
| Funktion | `ermittleSammelAusloeser`   | `packages/agents/src/raum/regeln.ts`  |
| Funktion | `zaehleAuftraegeJeMitglied` | `packages/agents/src/raum/zaehlen.ts` |
| Funktion | `zaehleBitten`              | `packages/agents/src/raum/zaehlen.ts` |
| Funktion | `zaehleBreite`              | `packages/agents/src/raum/zaehlen.ts` |

Dazu für den Faden:

| Art      | Name                                                                                                  | Datei                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Funktion | `fadenWeiter`                                                                                         | `packages/agents/src/faden/weiter.ts`                                 |
| Funktion | `fadenNachholen`                                                                                      | `packages/agents/src/faden/nachholen.ts`                              |
| Funktion | `ladeFadenLage`                                                                                       | `packages/agents/src/faden/lage.ts`                                   |
| Funktion | `auftragFakten`                                                                                       | `packages/agents/src/run/auftrag-fakten.ts`                           |
| Route    | `POST /api/teams/:id/faeden` (`fadenAnlegen`, `faden.anlegen`)                                        | `apps/web/src/lib/faden/anlegen.ts`                                   |
| Route    | `POST /api/unterhaltungen/:id/nachrichten` im Faden                                                   | `apps/web/src/lib/faden/senden.ts`                                    |
| Route    | `GET /api/unterhaltungen/:id/faden` (`fadenKopf`, ohne Tor)                                           | `apps/web/src/lib/faden/kopf.ts`                                      |
| Route    | `POST /api/unterhaltungen/:id/stoppen` (`auftrag.abbrechen`)                                          | `apps/web/src/lib/faden/stoppen.ts`                                   |
| Aktion   | `auftrag.uebergeben` (Übergabe und Rückgabe eines Bots)                                               | `packages/agents/src/faden/weiter.ts`                                 |
| Aktion   | `auftrag.melden` (`Fertig:`)                                                                          | `packages/agents/src/faden/weiter.ts`                                 |
| Route    | `POST /api/unterhaltungen/:id/abnehmen` (`auftrag.abnehmen`)                                          | `apps/web/src/lib/faden/abnahme.ts`                                   |
| Route    | `POST /api/unterhaltungen/:id/zurueckgeben` (`auftrag.zurueckgeben`, Eingabe `{ grund }`)             | `apps/web/src/lib/faden/abnahme.ts`                                   |
| Route    | `GET /api/belege?auftragId=…&wurzelId=…` (Filter je Auftrag/Baum; Seite `/belege?auftrag=…&wurzel=…`) | `packages/db/src/repo/belege.ts`, `apps/web/src/lib/belege/filter.ts` |

Alle Routen stehen in `apps/web/src/lib/routen.ts`. Eigene Ereignisse kommen nicht dazu; ein Lauf im Faden schreibt dieselben wie ein Lauf im Chat.

## Sicherheit

- Maßstab ist, was die Person in der Anzeige sieht: Die Anzeige blendet HTML aus (`packages/ui/src/chat/Markdown.tsx`), darum macht HTML in einer Antwort die ganze Antwort wirkungslos (`packages/agents/src/raum/zeilen.ts#enthaeltHtml`).
- Zeilen werden nur auf dem gespeicherten End-Text einer normal beendeten Antwort erkannt; der Aufrufer muss Lauf-Status und Abschluss-Grund mitgeben (`abschluss`). Fehlt die Angabe, gibt es keine Wünsche.
- Namen werden nie geraten: gleiche Namen sind mehrdeutig, ähnlich aussehende Zeichen treffen niemanden (`packages/agents/src/raum/zeilen.ts#suche`, `packages/agents/src/raum/namen.ts#aehnlichkeitsForm`).
- Gezählt wird aus der Liste der Aufträge, nie aus einem Zähler am Knoten; eine neue `@Name:`-Übergabe der Leitung zählt wie eine Rückgabe (`packages/agents/src/raum/zaehlen.ts#zaehleAuftraegeJeMitglied`). Bitten und vom Server angelegte Aufträge (`rueckkehr`, `sammeln`, `rueckmeldung`) zählen nicht mit.
- Beiträge anderer Bots gehen als gekennzeichnete, zitierte Beiträge mit Namen ans Modell, mit Lauf-Kennung und Kennzeichen „enthält fremden Text“ (`packages/agents/src/raum/verlauf.ts#baueRaumVerlauf`).
- Der Besitzer-Akteur kommt in den Dateien unter `packages/agents/src/raum/` nicht vor; sie rufen das Tor nicht auf.

Für den Faden kommt dazu:

- **Kein Werkzeug im Faden** (`packages/agents/src/run/schleife.ts`): Ein Lauf im Faden bietet dem Modell keine Werkzeuge an, auch wenn der Bot welche hätte.
- **Das Kennzeichen „aus fremden Inhalten“ geht nie verloren:** Der Lauf übernimmt es als ODER aus dem gespeicherten Wert des Laufs, „belastet“ der Wurzel und „belastet“ des Fadens (`packages/agents/src/run/kontext.ts`); die Datenbank nimmt „belastet“ nie zurück.
- **Der Not-Aus wirkt über die Epoche**, nicht nur über den Schalter: Nach dem Aufheben startet kein Auftrag von vorher mehr (`apps/web/src/lib/notaus/notaus.ts`, Trigger `runs_auftrag`).
- **Eine Entscheidung je Zeile:** Die abgeleitete Kennung sorgt dafür, dass ein zweiter Durchlauf nach einem Absturz dieselbe Entscheidung trifft und keinen zweiten Lauf anlegt. Zwei Abfragen vor dem Tor halten das ein: Steht der Folge-Auftrag zu dieser Kennung schon, geschieht nichts (`repo.auftraege.zuEntscheidung`); steht nur der Entscheidungs-Beleg, wird nicht erneut entschieden, sondern der Folge-Lauf aus der beurkundeten Entscheidung angelegt (`repo.belege.entscheidungZu`, `packages/agents/src/faden/weiter.ts#einmalEntscheiden`). Ohne die zweite Abfrage liefe jeder Nachhol-Versuch in den eindeutigen Index `belege_aktion_einmal`, und der Faden käme nie wieder in Gang.
- **Stoppen trifft nur einen Faden**, der Not-Aus alle (`apps/web/src/lib/faden/stoppen.ts`, `apps/web/src/lib/notaus/notaus.ts`).

## Tests

| Test                                                                                 | Prüft                                                                                                                                    |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agents/src/raum/zeilen.test.ts`                                            | feste Zeilen: Spalte 0, Code, Zitat, Liste, HTML, Bidi, Zeilentrenner, `＠`/`：`, Namen, Zettel-Länge, Widersprüche, Möglichkeiten, Wege |
| `packages/agents/src/raum/regeln.test.ts`                                            | Antworter mit Leitung, Staffelstab, Nachricht der Person, Sammeln                                                                        |
| `packages/agents/src/raum/zaehlen.test.ts`                                           | Zähl-Fakten je Mitglied, Bitten, Breite                                                                                                  |
| `packages/agents/src/raum/erwaehnungen.test.ts`                                      | Erwähnungen in Nachrichten der Person                                                                                                    |
| `packages/agents/src/raum/verlauf.test.ts`                                           | Verlauf mit fremden Beiträgen                                                                                                            |
| `packages/agents/src/raum/grenzen.test.ts`, `packages/agents/src/raum/kreis.test.ts` | Fakten zu Grenzen und Kreis                                                                                                              |

Für den Faden:

| Test                                                                                                                               | Prüft                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agents/src/faden/weiter.test.ts`                                                                                         | Folge-Lauf nur bei ausgeschaltetem Not-Aus, gleicher Epoche, offener Wurzel und nicht angehaltenem Empfänger; Stab zurück an dich; nach einem Absturz genau ein Folge-Lauf; Video-Faden mit Rückgabe und Fertig; G-43 nach zwei Rückgaben bzw. drei `@Name:`; Beleg je Zeile; verbotene Wege `deny`; Bitte ohne Auftrag; Umbenennen zwischen Ende und Handler |
| `packages/agents/src/faden/zeilen.test.ts`, `packages/db/src/auftraege.test.ts`                                                    | Zeilen nur aus normal beendeter Antwort, `unklar` bei Abbruch/Länge; Spalte nur mit dem Abschluss setzbar, danach unveränderlich                                                                                                                                                                                                                              |
| `packages/agents/src/prompt.test.ts`, `packages/agents/src/run/rahmen.test.ts`                                                     | Rahmen-Text nur, wenn eine Übergabe gehen kann                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/lib/faden/abnahme.test.ts`, `apps/web/src/lib/faden/abnahme-leiste.test.ts`, `apps/web/src/lib/faden/zeilen.test.ts` | Abnehmen/Zurückgeben mit Beleg, auch fertige Wurzel; Leiste je Stand; Anzeige der Zeilen mit Beleg, Grenzen nur als Vorschlag                                                                                                                                                                                                                                 |
| `apps/web/src/app/%5Fkomponenten/abnahme.test.ts`                                                                                  | Vorschau der Zeilen und der Abnahme rendert ohne Abruf; erlaubt, abgelehnt, unklar, Grenzen als Vorschlag, nie „freigeben“                                                                                                                                                                                                                                    |
| `packages/agents/src/faden/nachholen.test.ts`                                                                                      | Nachholen im Takt: nur Fäden ohne aktiven Lauf, deren letzter Lauf seit über einer Minute beendet ist; Absturz zwischen Entscheidungs-Beleg und Folge-Auftrag → genau ein Folge-Lauf                                                                                                                                                                          |
| `packages/agents/src/run/faden-lauf.test.ts`, `packages/agents/src/run/kontext.test.ts`                                            | Lauf im Faden: Raum-Verlauf mit Autor, Kennzeichen bleibt, keine Werkzeuge, Fakten des Auftrags                                                                                                                                                                                                                                                               |
| `packages/agents/src/run/auftrag-fakten.test.ts`                                                                                   | Fakten `conversationKind`, `botHatAuftrag`, `auftragArt` und die Grenzen des Baums                                                                                                                                                                                                                                                                            |
| `packages/agents/src/run/schleife.test.ts`                                                                                         | Abschluss-Grund des Motors wird mit dem Lauf gespeichert, auch wenn er scheitert oder abgebrochen wird                                                                                                                                                                                                                                                        |
| `apps/web/src/lib/faden/senden.test.ts`                                                                                            | ohne `@` die Leitung, mit `@A @B` nacheinander, nur ungültige Namen → niemand mit festem Hinweis; neue Wurzel bzw. Antwort auf eine offene Frage                                                                                                                                                                                                              |
| `apps/web/src/lib/faden/stoppen.test.ts`, `apps/web/src/lib/faden/notaus.test.ts`                                                  | Stoppen je Faden (ganzer Baum, andere Fäden laufen weiter); Not-Aus mit Haltepunkt zwischen den beiden Transaktionen                                                                                                                                                                                                                                          |
| `apps/web/src/lib/faden/kopf.test.ts`                                                                                              | Kopf des Fadens: Stand, Stab, gerechnete Unterbrechung samt festem Hinweis                                                                                                                                                                                                                                                                                    |
| `apps/web/src/lib/chat/aktionen.test.ts`                                                                                           | „Neu erzeugen“ im Faden wird abgelehnt                                                                                                                                                                                                                                                                                                                        |
| `apps/worker/src/lauf.test.ts`, `apps/worker/src/worker.test.ts`                                                                   | `fadenWeiter` im Handler nach dem Lauf, `fadenNachholen` im Aufräum-Takt                                                                                                                                                                                                                                                                                      |
| `tools/e2e/src/e2e.mjs`                                                                                                            | Schritte „Faden“, „Übergaben“, „Abnahme“: Leitung → Ideen → Entwurf → Lektorat mit Rückgabe und Fertig, Zurückgeben, G-43 und Abnehmen, unklare Antworten – im Produktions-Build mit echtem Worker                                                                                                                                                            |

Ausführen:

```bash
pnpm --filter @paibot/agents exec vitest run src/raum src/faden src/run
pnpm --filter @paibot/web exec vitest run src/lib/faden
pnpm e2e
```

## Bekannte Schwächen

- **Kein Fächer:** Der Fächer (mehrere Mitglieder auf einmal) und das Sammeln der Ergebnisse fehlen noch, `wartendeFaecher` ist in `packages/agents/src/faden/weiter.ts` fest leer.
- **Die Chat-Ansicht fasst die Antworten eines Fadens als Fassungen zusammen:** `/chat/<Faden>` (`apps/web/src/app/(app)/chat/ChatSeite.tsx`) zeigt nur die letzte Antwort samt ihren erkannten Zeilen; die übrigen liegen hinter „Fassung n von n“. Eine eigene Faden-Ansicht ist geplant; `ladeVerlauf` liefert die Zeilen schon für jede Antwort.
- **Kein Fakt `wunschKanal`:** Tor-Fassung 5 kennt ihn nicht (strenges Schema); es gibt nur den Text-Kanal, im Beleg ist er damit implizit.
- **Abnahme-Art „durch dich“ ohne eigene Stufe:** `Fertig:` setzt den Faden auf `fertig`, unabhängig von der Abnahme-Art des Fadens.
- **Belege je Baum** filtern nach `action.target.auftragId`; Lauf-Belege (`lauf.*`) tragen keinen Auftrag im Ziel und fehlen im Filter.
- **Kaum Oberfläche:** Fäden lassen sich nur über die Routen anlegen und stoppen; lesen, abnehmen und zurückgeben geht unter `/chat/<Faden>`. Der Baustein `packages/ui/src/faden/Kopf.tsx` zeigt bisher nur die Vorschau unter `/_komponenten/faden`; die Bilder der Anwender-Doku zu Zeilen und Abnahme stammen aus der Vorschau `/_komponenten/abnahme` (`apps/web/src/app/%5Fkomponenten/abnahme/vorschau.tsx`, dieselben Bausteine wie im Chat, Beispiel-Daten).
- **Die Beleg-Kette zeigt den Wiederanlauf nicht:** Scheitert die Übergabe nach der Entscheidung, schreibt das Tor einen Ergebnis-Beleg „Fehler“ (`packages/gate/src/gate.ts`). Der zweite Anlauf nimmt die beurkundete Entscheidung und geht am Tor vorbei; einen zweiten Ergebnis-Beleg kann er nicht anhängen, weil über `(action_id, entry_type)` ein eindeutiger Index liegt (`packages/db/drizzle/0006_regeln_und_belege.sql`). In der Kette steht danach „erlaubt, dann Fehler“, obwohl der Folge-Lauf am Ende entstanden ist; dass er entstand, steht in den Ereignissen des Auftrags und in `run.queued`.
- **Der Abschluss-Grund steht am Lauf, nicht an der Nachricht** (`runs.finish_reason`, `packages/db/src/schema/unterhaltungen.ts`). Wer Zeilen einer Antwort erkennen will, muss den Lauf dazu laden.
- HTML wird mit einfachen Mustern gefunden, nicht mit dem Markdown-Parser der Anzeige: Jedes `<` vor einem Buchstaben, `/`, `!` oder `?` außerhalb von Code zählt, auch in Fließtext wie `a<b`; ein mit Backslash entwertetes `\<b>` zählt ebenfalls. Das ist streng und sicher, kann aber eine harmlose Antwort verwerfen.
- Antworten mit `\r\n` ergeben keine Wünsche, auch wenn ein Anbieter sie so liefert.
- Beim Bereinigen des Zettels fallen auch Zeichen wie der Zero-Width-Joiner weg; zusammengesetzte Emoji im Zettel werden dadurch getrennt.
- Die Zählung kennt nur die Statuswerte, die in `packages/agents/src/raum/zaehlen.ts` als Endzustand stehen; ein anderer Wert gilt als offen.
- Das Schlüsselwort ist case-sensitiv und ohne Normalisierung: `Zurück` mit zerlegtem „ü“ (U+0075 U+0308) ist keine Zeile.
