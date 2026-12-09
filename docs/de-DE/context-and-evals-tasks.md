<!-- Übersetzt aus docs/context-and-evals-tasks.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Gesprächskontext und Modell-Eval-Aufgaben

[English](../context-and-evals-tasks.md)

Erzeugte JSON-Berichte bleiben lokal im ignorierten Ordner `test-report/evals/archive/` erhalten, mit einer zweiten Sicherung außerhalb des wegwerfbaren Worktrees. Sie sind keine versionierte Doku und keine Downloads aus dem Repository. Gepflegte Befunde und synthetische Fixtures bleiben in der Versionsverwaltung. Die Berichtsverweise unten bezeichnen lokal archivierte Belege, einschließlich jedes ursprünglichen fehlgeschlagenen und unvollständigen Laufs.

Lange Gespräche sollen zuverlässig funktionieren, ohne bei jedem Modellaufruf den
ganzen Verlauf zu senden. Bots bekommen Zugriff auf Originalnachrichten und
verknüpfte Hintergrundarbeit. Sie wählen einen begrenzten aktiven Kontext. Vor der
Wahl von Standardwerten werden die vollen Kosten und die Leistung jeder Strategie
gemessen.

Diese Datei hält das erreichte Umsetzungsziel, geprüfte Aufgaben und gemessene
Grenzen fest. Historische Fortschrittsnotizen bewahren fehlgeschlagene Experimente
und frühere Abschlusshürden. Der erste Abschlussbericht unten stammt aus der Zeit
vor der Integration mit dem aktuellen Main-Zweig. Der PR-Prüfbericht trennt diese
spätere Arbeit davon.

## Erster Abschlussbericht der Umsetzung

Die erste Umsetzung und die lokalen Prüfhürden sind abgeschlossen. Retrieval ist
der gemeinsame Produktionsstandard, mit einem begrenzten eigenständigen Fallback,
wenn keine Verlaufswerkzeuge vorhanden sind. Bestehende Berichte enthalten
fehlgeschlagene Versuche und müssen unverändert bleiben. Nach der Korrektur der
Anleitung bestand der Snapshots-Kandidat alle 54 Workflows. Der einfachere Kandidat
aus jüngstem Verlauf und Retrieval bestand alle 54 Workflows auf demselben
Kandidaten-Quellstand, mit niedrigeren beobachteten Kosten für den ganzen Workflow.
Die sequenzielle Laufreihenfolge und der nicht kontrollierte Provider-Cache
verhindern eine kausale Aussage über Einsparungen. Der endgültige Standard- und
Fallback-Quellstand bestand danach alle 54 Workflows, alle 27 wiederholten
Antworten, alle zwölf entfernten Stichproben und alle sechs strikten Schleifen mit
zwölf Lesevorgängen. Die Kosten lagen bei USD 0.06519195 für 227 Modellaufrufe,
mit einer Latenz (Median/p95) von 8.661/32.224 Sekunden. Der Abschlussbericht ist
`test-report/evals/archive/history-default-final-qualification.json`.

Abgeschlossene Lieferschritte:

- [x] Prüfe den aktuellen Arbeitsstand und die Belege unten. Prüfe kürzlich
  geänderten Code erneut, bevor du ältere breite Testergebnisse als endgültige
  Prüfung wertest. Gezielte und breite Prüfungen auf dem aktuellen Quellstand
  bestanden. Beide neuen Berichte teilen einen Quell-Fingerabdruck, ihre Summen
  stimmen überein, und sie haben null offene Reservierungen.
- [x] Behebe die fehlschlagenden Produkt-Fixtures zum Gruppenverlauf. Ihr
  vorgesehenes großes Paging-Modell deklariert jetzt ein Fenster von 160,000 Tokens
  und eine Ausgabereserve von 4,096 Tokens. Alle 66 serialisierten Prüfungen
  bestehen, einschließlich der Schutzmaßnahmen für kleine Fenster.
- [x] Prüfe die korrigierte Verlaufsanleitung an tatsächlich ausgehenden Anfragen:
  mit einem Projekt- oder Themen-Stichwort beginnen und dem Cursor der breiteren
  Anfrage folgen, wenn engere Anfragen leer sind. System- und Werkzeuganweisungen
  müssen übereinstimmen.
- [x] Prüfe die adaptive Regel für kurze Verläufe: Behalte den ursprünglich
  geladenen Verlauf, wenn seine leitungsgleiche, vorsichtige Schätzung in das
  Kleinere von 16,384 Tokens und einem Viertel des verfügbaren Modell-Eingabebudgets
  passt. Sonst nimm den begrenzten jüngsten Verlauf und den Navigationskatalog.
  Gesamtes Modellbudget, Ausgabereserve, nötige aktuelle Eingabe und gültige
  Werkzeugpaare gelten weiterhin. Kleine Chats dürfen keine unnötigen Suchaufrufe
  und keine bezahlte Vorbereitung bekommen.
- [x] Führe nach den Offline-Korrekturen eine gekennzeichnete, gezielte Diagnose
  zur Erinnerung an weit zurückliegende Fakten aus. Alle zwölf Stichproben
  bestanden: vier Fälle mit exakter Formulierung und Umschreibung mit je drei
  Versuchen. Die bekannten Kosten lagen bei USD 0.01285668 für 46 Modellaufrufe.
  Der Abbau lief ohne offene Reservierungen durch. Das ersetzt keine volle
  Qualifikation auf dem endgültigen Quellstand.
- [x] Hole eine ausdrückliche Freigabe für jede Erhöhung der kumulativen
  Live-Obergrenze ein, bevor du darüber hinaus Geld ausgibst. Der Nutzer hat eine
  kumulative Obergrenze von USD 5 freigegeben. Trage alle früheren Ausgaben weiter.
  Nach der vollen adaptiven Qualifikation hat der Wächter USD 1.235245615 berechnet.
  Nach der ersten Abschlussprüfung bleiben USD 3.764754385. Die PR-Integration
  nutzt diesen Rest für eine volle Qualifikation gegen das aktualisierte SDK. Sie
  setzt die kumulative Obergrenze nicht zurück. Ein unsicherer früherer Aufruf ist
  vorsichtshalber eingerechnet. Das sind Schätzungen des Wächters, keine Garantien
  für die Abrechnung.
- [x] Führe die volle Qualifikation mit 54 Workflows gegen den korrigierten
  Kandidaten-Quellstand aus, sobald das Budget es erlaubt. Ältere bestandene
  Stichproben plus eine neue gezielte Teilmenge ersetzen keinen vollen Lauf auf dem
  endgültigen Quellstand. Bestehe jede entfernte Stichprobe mit exakter Formulierung
  und Umschreibung sowie alle Hürden zu Kontinuität, Fehlen, Rückfrage und reichen
  Schleifen. Bewahre unveränderte Bewerter und frühere Fehlschläge.
  Der Lauf mit 53/54 bleibt erhalten. Der Snapshots-Lauf mit korrigierter Anleitung
  bestand alle 54, einschließlich aller 27 wiederholten Antworten. Der
  Retrieval-Lauf auf demselben Quellstand bestand ebenfalls alle 54 und alle 27
  wiederholten Antworten. Die endgültige Verdrahtung des Standards und ihre Prüfung
  auf dem endgültigen Quellstand bleiben eigene Lieferhürden.
- [x] Behebe die geprüften Lücken bei der Token-Summe und bei den Preisen der
  zutreffenden Stufe. Ausgelassene Cache-Töpfe dürfen keine vertrauenswürdige, vom
  SDK zusammengesetzte Summe werden, die Reservierungen freigibt. Beobachtete
  Schreibvorgänge mit einer Stunde Haltedauer brauchen einen Preis in der
  zutreffenden Kontextstufe. Prüfe beides mit deterministischen Protokoll- und
  Budgettests. Der festgelegte Anthropic-Endpunkt und die Preis-Regressionstests
  bestehen, zusammen mit 60 gezielten Prüfungen zu Abrechnung, Cache, Transport und
  Budget sowie den Typprüfungen der Pakete.
- [x] Miss die Kosten für die erste Frage, jede Folgefrage, die Vorbereitung und
  den ganzen Workflow für die endgültige adaptive Regel. Gleiche sie mit dem
  dauerhaften Ledger ab. Behaupte nicht, dass kostenloses Zusammensetzen den ganzen
  Workflow billiger macht, ohne die zusätzlichen Retrieval- und Antwortaufrufe zu
  messen, die es verursacht.
  Alle drei adaptiven Workflows mit 100 Nachrichten bestanden jeden Zug mit drei
  Modellaufrufen und null Werkzeugen oder Verdichtung. Die mittleren Gesamtkosten
  lagen bei USD 0.000918375. Die volle Qualitätsqualifikation auf dem endgültigen
  Quellstand steht noch aus.
- [x] Wähle und verdrahte einen gemeinsamen Produktionsstandard erst nach der
  Qualifikation. Halte die ausdrückliche Wahl der Baseline für Evals verfügbar.
  Direkte Runtime-Nutzer ohne Verlaufswerkzeuge brauchen einen begrenzten Fallback,
  der alte Fakten nicht verwirft und nicht so tut, als sei Retrieval weiter
  verfügbar. Prüfe tatsächliche Standard-Provider-Anfragen und das Verhalten der
  Hintergrund-Verdichtung.
  Executor, Haupt-Pi und Kind-Pi teilen sich Retrieval. Nicht gesetztes und
  ausdrückliches Retrieval erzeugen mit einem Verlaufs-Backend identische
  Provider-Nachrichten und Werkzeuge. Der eigenständige Fallback bewahrt 40
  passende Originale und erzwingt ein kleines Modellbudget. Tatsächliche
  Standard-Produkttests prüfen begrenzte Lesevorgänge, alle zwölf
  Schleifenschritte, wiederholte, an der Quelle geprüfte Antworten und keine neue
  oder eingereihte Verdichtung.
- [x] Führe nach der letzten Änderung an der Umsetzung die abschließenden Unit-,
  Typ-, Lint-, Protokoll- und PostgreSQL-Integrationsprüfungen aus. Bewahre fremde
  Änderungen und vermeide lokale Electron-E2E. Prüfe und bereinige die
  Abschlussberichte.
  Die Abschlussprüfungen bestehen: 372 Unit-Suites / 3,821 Tests, 19
  Typprüfungen von Paketen, Mobile-TypeScript, Lint (21 bestehende Warnungen), 140
  gezielte Prüfungen einschließlich 24 PostgreSQL-Prüfungen und 14 tatsächliche
  Pi-Prüfungen. Lokale Electron-E2E liefen nicht.
- [x] Qualifiziere die gewählte Regel auf dem endgültigen Standard-/Fallback-
  Quellstand: alle 54 unveränderten Workflows mit drei Versuchen pro Fall und ohne
  fehlgeschlagene oder übersprungene Hürde. Dieser letzte bezahlte Lauf trägt die
  kumulativen Ausgaben weiter, statt ein neues Budget von USD 5 zu beginnen.
  Alle 54 bestanden auf dem endgültigen Quellstand, mit abgeglichenen Kosten für
  Schritte und Hintergrund, Aufrufen und bekannten Tokens. Es gab null Fehler bei
  Aufräumen und Hintergrund und null Reservierungen.
- [x] Veröffentliche Befunde, Standards, reproduzierbare Befehle, Abwägungen zu
  Kosten und Latenz, Unsicherheit der Stichproben und Grenzen. Aktualisiere diese
  Checkliste mit dem endgültigen Nachweis.
  Berichte und Befunde sind bereinigt und reproduzierbar. Synthetische Datenbanken
  wurden entfernt und fremde Änderungen bewahrt. Dieser erste Bericht entstand vor
  der später freigegebenen PR- und Merge-Arbeit.

## PR-Integrationsprüfung

Die Integration gegen den aktuellen Main-Zweig nutzt Pi 0.87.1 und dessen
Transkript-Systemnachrichten. Sie bewahrt die Upstream-Schutzmaßnahmen für
Authentifizierung und Streaming und nutzt die vorhandene generische Einstellung
`maxTokens` statt einer zweiten Ausgabegrenze. Die Verlaufsauswahl bewahrt
Systemanweisungen, Abschnitts-Patches, Werkzeug-Deltas, aktuelle Anfragen und
gültige Werkzeugaustausche. Die Cache-Identität enthält die
Transkript-Systemfelder. Unbekannte Modelle brauchen deklarierte
Kontext-Metadaten, wenn der vollständige nötige Prompt nicht in das vorsichtige
Fallback-Budget passt. Anweisungen und Werkzeuge dürfen nie stillschweigend
weggelassen werden, damit es passt.

Der PostgreSQL-Integrationsharness enthält jetzt alle neuen Verlaufs- und
Nutzungs-Suites. Alle 29 serialisierten Suites bestehen.
Nutzungs-Migrationen erweitern bestehende Cache-Spalten, statt Duplikate
hinzuzufügen. Produktions-Builds, alle 19 Typprüfungen der Pakete,
Mobile-TypeScript, Lint und 44 Regressionstests zu Kontext und Transkript bestehen.
Der breite Unit-Lauf auf der aktuellen Basis besteht 527 Suites / 6,410 Tests, mit
drei Fehlschlägen in unveränderten Mock-Tests für den Linux-Launcher unter macOS
und 224 übersprungenen Opt-in-Tests. Ein enger Wiederholungslauf gegen unveränderte
Basisdateien reproduziert den Fehlschlag des Supervisor-Launchers. Linux-CI bleibt
eine Hürde für den Merge.
Die erste Qualifikation auf der aktuellen Basis schloss 54 Workflows mit
unveränderten Bewertern mit drei Versuchen ab: 53 bestanden. Ein Versuch zur
Erinnerung an eine Umschreibung hörte nach leeren engeren Suchen auf, obwohl die
ursprüngliche breitere Suche noch ungelesene Seiten hatte.
Alle 27 wiederholten Antworten und alle sechs strikten Schleifen mit zwölf
Lesevorgängen bestanden. Die Kosten lagen bei USD 0.09115927 für 242
Modellaufrufe, mit einer Latenz (Median/p95) von 9.971/35.225 Sekunden.
Die Abrechnung stimmte überein. Fehler bei Hintergrund und Aufräumen sowie
Reservierungen lagen bei null.
Die fehlgeschlagene Qualifikation bleibt erhalten in
`test-report/evals/archive/history-pr-final-qualification.json`. Sie erfüllt die
Abschlusshürde nicht. Ihr Quell-Fingerabdruck ist mit einer eigenen
Methodenangabe versehen, weil die ursprüngliche CLI-Erfassung des Diffs ihren
Puffer überschritt.

Die kumulative Belastung durch den Wächter beträgt USD 1.326404885. Unter derselben
freigegebenen Obergrenze von USD 5 bleiben USD 3.673595115. Die Korrektur der
Paginierung macht die Abdeckung anfragespezifisch und trägt die ursprüngliche
Anfrage und die Filter in sofort aufrufbaren Fortsetzungsargumenten mit.
Die Offline-Prüfung besteht: 29 frische serialisierte PostgreSQL-Suites / 182
Tests, 168 gezielte Prüfungen zu Datum und Retrieval, 104 Prüfungen zu
Modellgrenzen, 41 Prüfungen zu Abrechnung und Fingerabdruck, drei Web-E2E-Fälle zu
Einstellungen, drei Docker-Replay-Fälle, Typprüfungen von Paketen und Mobile sowie
Lint. Der Abgleich mit dem Main-Zweig bewahrt das aktuelle Mobile-Verhalten.

Die erste Requalifikation der Paginierung wurde geordnet angehalten, nachdem eine
Prüfung ergab, dass der Abgleich das Gedächtnis vor die stabilen Anweisungen
geschoben hatte. Ihr Teilbericht,
`test-report/evals/archive/history-pr-pagination-qualification.json`, bewahrt elf
bestandene und 43 nicht ausgeführte Workflows. Er kostete USD 0.01331646 für 31
Aufrufe, bei null Fehlern in Hintergrund und Aufräumen und null Reservierungen. Die
kumulative Belastung liegt jetzt bei USD 1.339721345, es bleiben USD 3.660278655.
Kein Budget wurde zurückgesetzt.

Die ursprüngliche Cache-Reihenfolge ist wiederhergestellt. Ein tatsächlicher
Pi-Provider-Regressionstest setzt die Anweisungen jetzt über die Executor-Hilfe
zusammen, statt die erwartete Reihenfolge von Hand zu schreiben: Wechselnder
Gruppen-, Messaging-, Gedächtnis- und Notizblock-Kontext bewahrt den vollständigen
stabilen Anweisungspräfix und die Werkzeugschemata. Alle 109 gezielten Prüfungen
bestehen. Der volle Lauf mit wiederhergestelltem Präfix schloss alle 54 Workflows
ab: 53 bestanden. Alle zwölf Versuche zur entfernten Erinnerung und alle 27
wiederholten Antworten bestanden. Eine strikte Werkzeugschleife übersprang aber ein
Segment, weil sie einen Cursor erfand, statt den zurückgegebenen Wert zu kopieren.
Der unveränderte Bewerter lehnte zu Recht elf erfolgreiche Lesevorgänge plus eine
ungültige Anfrage ab. Sein Bericht,
`test-report/evals/archive/history-pr-restored-prefix-qualification.json`, bewahrt
den Fehlschlag und gleicht USD 0.093003835 für 248 Modellaufrufe ab, bei null
Fehlern in Hintergrund und Aufräumen und null Reservierungen. Die kumulative
Belastung durch den Wächter beträgt USD 1.43272518. Unter der ursprünglichen
Obergrenze von USD 5 bleiben USD 3.56727482.

Eine anbieterneutrale Anweisung verlangt jetzt, undurchsichtige
Paginierungs-Cursor exakt zu kopieren und nach einem abgelehnten Cursor das letzte
erfolgreiche Ergebnis erneut zu prüfen. Diese stabile Anleitung steht vor dem
wechselnden Kontext. Bestehende tatsächliche Pi- und Produkt-Regressionstests mit
zwölf Seiten decken die ausgehenden Anweisungen und die bewahrten
Fortsetzungswerte ab. Die volle unveränderte Qualifikation dieser Korrektur schloss
54 Workflows ab: 53 bestanden. Alle zwölf Versuche zur entfernten Erinnerung, alle
27 wiederholten Antworten und fünf von sechs strikten Schleifen bestanden. Eine
Schleife mit 1,000 Nachrichten hörte nach fünf Lesevorgängen auf und behauptete,
ihrem gekürzten Ergebnis fehle ein Fortsetzungs-Cursor. Das Rohergebnis war
gültiges JSON mit einem Cursor. Die fehlgeschlagene ausgehende Live-Nutzlast wurde
nicht erfasst, daher belegt diese Erklärung keinen Serialisierungsfehler.
Deterministische Regressionstests auf der tatsächlichen Leitung bewahren jeden
Cursor, heben den Live-Fehlschlag aber nicht auf.

`test-report/evals/archive/history-pr-opaque-cursor-qualification.json` bewahrt
dieses Ergebnis auf dem sauberen, committeten Quellstand `3dd01cea`. Seine Kosten
von USD 0.09108541 für 238 Modellaufrufe stimmen überein, ohne Fehler bei Aufräumen
und Hintergrund und ohne offene Reservierungen. Die kumulative Belastung durch den
Wächter beträgt USD 1.52381059. Unter derselben Obergrenze von USD 5 bleiben
USD 3.47618941. Kein weiterer bezahlter Lauf ist aktiv. Die abschließende
Live-Qualifikation bleibt fehlgeschlagen, und der Merge wird zurückgehalten, auch
wenn CI besteht. Weitere Untersuchung braucht Belege aus der fehlgeschlagenen
Nutzlast an das Modell, bevor Serialisierung oder Anleitung geändert werden.
Historische Berichte und fehlgeschlagene Versuche bleiben unverändert.

Der Nutzer hat Live-Evaluation innerhalb der kumulativen Obergrenze von USD 5
freigegeben. Vor einem Live-Lauf werden Preise und Zugangsdaten über die vorhandene
generische Verbindung aufgelöst. Frage nur dann nach fehlender Konfiguration, wenn
sie wirklich nicht verfügbar ist. Lege nie Zugangsdaten oder echte
Produktionsgespräche in diese Datei oder in Eval-Fixtures.

## Produktanforderungen

- Gespräche können 10,000 Nachrichten enthalten. Originalnachrichten bleiben über
  autorisiertes Retrieval verfügbar, auch wenn sie im aktiven Prompt fehlen.
- Eine Nachricht ist ein natürlicher Anker für einen Austausch und seine
  Hintergrundarbeit. Retrieval muss Rückfragen, Ergebnisse, Artefakte und spätere
  Korrekturen zeigen, wenn sie relevant sind.
- Jüngere Austausche dürfen mehr Details behalten. Ältere Austausche dürfen kurze
  Originalnachrichten, vorhandene Abschlussnachrichten oder wiederverwendbare
  Snapshots nutzen.
- Nimm nicht alle älteren Snapshots in jeden Prompt auf. Suche und Paginierung
  müssen sowohl Prompts als auch Werkzeugantworten begrenzt halten.
- Die Kontextauswahl darf keinen LLM-Aufruf brauchen. Ein abgelaufener Cache allein
  darf nie bezahlte Verdichtung, Zusammenfassung oder Cache-Keepalive-Anfragen
  auslösen.
- Bevorzuge unter Kontextdruck deterministische Auswahl, begrenzte Lesevorgänge und
  vorhandenen Text. Bezahlte Zusammenfassung ist ein Fallback, wenn diese den nötigen
  Aufgabenstand nicht bewahren können oder wenn gemessene Einsparungen durch
  Wiederverwendung ihre vollen Kosten rechtfertigen.
  Nutze eine Zusammenfassung weiter, bis sich ihr abgedeckter Inhalt ändert.
  Erzeuge sie nicht in jedem Zug neu.
- Einen Prompt aus gespeichertem Material neu aufzubauen, ist lokales
  Zusammensetzen, kein Modellaufruf. Vergleiche vor bezahlter Vorbereitung ihre
  Kosten mit den erwarteten Einsparungen über tatsächliche Folgefragen,
  einschließlich Cache-Schreibvorgängen, Cache-Lesevorgängen und Retrieval-Aufwand.
  Behalte die einfachere kostenlose Regel, wenn die erwartete Wiederverwendung
  unbekannt oder zu gering ist.
- Alter beeinflusst die Auswahl, macht aber dauerhafte Vorgaben, Entscheidungen,
  offene Arbeit oder Freigaben nicht ungültig. Ein kalter Cache heißt nicht, dass
  sich die Aufgabe geändert hat.
- Halte gemeinsames Verhalten in Paketen und die Orchestrierung im Backend. Web,
  Electron und Mobile müssen vom gleichen Kontext- und Retrieval-Verhalten
  profitieren.
- Halte Provider optional. Lokale Verlaufssuche und Kontextauswahl müssen ohne
  externen Gedächtnisdienst, Embeddings oder gehosteten Suchanbieter funktionieren.
- Bewahre Autorisierung, Kanaltrennung, Löschsemantik, Schwärzung von Secrets,
  Abbruch, Steuerung und das Verhalten bei Aktionsfreigaben.

## Ursprüngliche Baseline zum Reproduzieren

Der Executor lädt bis zu 200 jüngste Nachrichten. Hintergrund-Verdichtung wird
normalerweise nach 100 nicht verdichteten Nachrichten eingereiht und arbeitet bis
zu 50 älteste Nachrichten in eine ersetzende, fortlaufende Zusammenfassung ein.
Eine gültige lokale Zusammenfassung wird mit den danach geladenen Nachrichten
kombiniert. Ungültige Abdeckung fällt auf das jüngste Fenster zurück.
Zusammenfassungen sind auf 20,000 Zeichen begrenzt, neue Transkripte auf 40,000
Zeichen. Die Verdichtung nutzt derzeit Anzahlen und Zeichengrenzen statt eines
Kontextbudgets des Modells.

Vor der Teilarbeit gab die Pi-Runtime Cache-Lese- und -Schreibnutzung,
Reasoning-Nutzung, Gesamttokens und geschätzte Kosten aus. PaiBot reichte nur
Eingabe- und Ausgabezahlen weiter und speicherte nur diese. Der Eval-Runner maß
Tokens, Werkzeugaufrufe und Latenz, meldete die Kosten aber immer als null.
Allgemeine Verdichtung von Text und Werkzeugergebnissen innerhalb einer laufenden
Agentenschleife war nicht umgesetzt. Der Screenshot-Kontext hatte ein eigenes
Kürzen. Prüfe diese Aussagen gegen die geprüfte Revision, bevor du sie als
aktuelles Verhalten beschreibst.

Pi bietet Hooks zur Kontextumwandlung und für den nächsten Zug. Setze Verhalten
zuerst über diese Grenzen um. Ändere oder patche Pi nur, wenn ein deterministisches
Reproduktionsbeispiel eine fehlende Fähigkeit zeigt. Ersetze die Runtime nicht auf
Verdacht.

Relevante Stellen in der Umsetzung:

- `packages/adapters/src/runs/executor/executor.ts`
- `packages/adapters/src/runtime/context/history-compaction.ts`
- `packages/adapters/src/runtime/pi/pi-runtime.ts`
- `packages/adapter-kit/src/types.ts`
- `packages/db/src/threads/messages.ts` und `packages/db/prisma/schema.prisma`
- `apps/api/src/content/search.ts`
- `packages/testkit/src/evals/` und `packages/testkit/src/cli/evals.ts`
- `docs/agent-verification.md`

## Aufgaben

### 0 Ausgangspunkt prüfen

- [x] Erfasse die vorhandenen Änderungen und trenne diese Arbeit von fremden
  Änderungen. Setze fremde Arbeit nicht zurück, überschreibe sie nicht und
  committe sie nicht.
- [x] Prüfe vorhandene Abrechnung, Retrieval, Kontext-Hilfen, Eval-Fixtures und
  Berichte gegen diese Checkliste. Nutze geprüfte Arbeit weiter und halte fehlende
  Verdrahtung fest.
- [x] Bestätige, dass die Kontext-Durchsetzung tatsächlich vor jedem Provider-Aufruf
  des Haupt- und Subagenten läuft. Eine getestete Hilfsfunktion allein schließt die
  Runtime-Integration nicht ab.
- [x] Stelle fest, welche Baseline-Berichte gültig bleiben, einschließlich
  Fixture-Vorbereitung, Abdeckung der Verdichtung, Code-Revision und Fehlschlägen
  durch den Harness. Vergleiche nie stillschweigend Ergebnisse mit
  unterschiedlicher Fixture-Semantik.
- [x] Führe die gezielten Offline-Prüfungen aus, die einen vertrauenswürdigen
  Ausgangspunkt schaffen. Starte keine bezahlten Vergleiche, bevor
  Nutzungsabrechnung und Budgetwächter bestehen.

Abnahme: Das Ziel beginnt mit einer ausdrücklichen, geprüften Bestandsaufnahme,
der verbleibenden Arbeit und einer reproduzierbaren Baseline, statt früheren
Fortschritt zu wiederholen oder anzunehmen.

### 1 Vollständige Nutzungsabrechnung bewahren

- [x] Definiere anbieterneutrale Nutzungsfelder mit dokumentierter Bedeutung und
  optionalen oder nullbaren Messwerten für nicht gecachte Eingabe, Cache-Lesen,
  Cache-Schreiben, Ausgabe, Reasoning, Gesamttokens und Herkunft der Kosten.
- [x] Prüfe die installierten Pi-Provider-Zuordnungen. Pi-Eingabe schließt
  Cache-Töpfe aus. Reasoning ist eine Teilmenge der Ausgabe. Normalisiere, ohne eins
  davon doppelt zu zählen. Unterscheide fehlende Upstream-Nutzung von echter
  gemeldeter Null-Nutzung.
- [x] Reiche Nutzung von normalen Modellaufrufen und Subagenten weiter. Behalte
  gemeldete Nutzung aus Fehlern, Wiederholungen, unterbrochenen Läufen und
  Hintergrund-Zusammenfassung.
- [x] Speichere Aufrufzuordnung und Art der Operation, damit Kosten für Verdichtung
  und Subagenten getrennt werden können und trotzdem Teil der Gesamtkosten des
  Workflows bleiben. Erfinde keine Beziehung zu einem Vordergrund-Lauf für einen
  Hintergrundjob.
- [x] Ergänze die nötige Migration und aktualisiere gemeinsame Verträge und
  Verbraucher. Bewahre die Kompatibilität für Runtimes, die diese Messwerte nicht
  liefern können.
- [x] Stelle sicher, dass idempotente Abrechnung dasselbe gemeldete Nutzungsereignis
  nicht doppelt zählt. Bereits angefallene Nutzung muss das Leeren oder Löschen von
  Chat-Inhalt überstehen.
- [x] Prüfe mit deterministischen Fixtures für Modell-Endpunkte und mit
  gespeicherten Datensätzen.

Abnahme: Fixtures mit bekannter Aufteilung nach Cache und Reasoning ergeben über
die echte Pi- und Executor-Grenze exakte Summen. Nicht unterstützte Messwerte
bleiben unbekannt. Für diese Prüfungen ist keine echte Inferenz nötig.

### 2 Eval-Messung vertrauenswürdig machen

- [x] Erweitere Versuchs- und Gesamtberichte um die vollständige Aufteilung der
  Nutzung, Modellaufrufe, Zeit bis zur ersten Antwort, Gesamtlatenz und geschätzte
  Kosten in Dollar. Lege fest, ob erste Antwort den ersten gestreamten Text oder die
  erste sichtbare Ausgabe meint.
- [x] Halte Modell, Verbindungsart, Strategie, Fixture-Version, Code-Revision,
  Preisquelle und Preisversion fest, ohne Konto-Kennungen oder Zugangsdaten
  offenzulegen.
- [x] Behandle Kosten aus dem Pi-Katalog als Schätzungen. Deute Null-Preis-Platzhalter
  kompatibler Modelle nicht als kostenlose Inferenz. Unterstütze ausdrückliche
  Preis-Metadaten über generische Konfiguration. Lass nicht verfügbare Preise
  unbekannt.
- [x] Melde Kosten für Antwort, Einrichtung, Retrieval, Subagenten und Verdichtung
  getrennt und zusammen. Miss nicht nur die letzte Antwort und verstecke dabei
  Vorbereitungskosten.
- [x] Erfasse Hintergrundarbeit deterministisch und warte auf relevante Jobs, bevor
  die Abrechnung eines Versuchs abgeschlossen wird. Bewahre Summen über das Leeren
  des Verlaufs und über Fehler hinweg.
- [x] Definiere die Cache-Trefferquote über cachefähige Eingabe und dokumentierte
  Token-Töpfe. Unbekannte oder nicht zutreffende Quoten bleiben null.
- [x] Ergänze eine Ausgabengrenze für Live-Läufe, standardmäßig USD 5, sofern nicht
  ausdrücklich überschrieben. Schätze den nächsten Aufruf vorsichtig, reserviere für
  parallele Arbeit und plane nichts mehr ein, wenn das verbleibende Budget nicht
  reicht. Halte fest, dass das ein Wächter ist und keine Abrechnungsgarantie des
  Providers. Unbekannte Preise blockieren Live-Ausgaben, bis Preise angegeben sind.
  Auflisten und Offline-Tests funktionieren weiterhin.
- [x] Prüfe Berichtsarithmetik, Zuordnung, unbekannte Werte, Budgetbehandlung und
  Aufräumen mit Offline-Tests. Aktualisiere `docs/agent-verification.md`.

Abnahme: Bekannte Fixtures ergeben exakte Abrechnung, und fehlende Zugangsdaten
oder Preise ergeben ein ausdrückliches Ergebnis „nicht ausgeführt“. Das Aufräumen
eines Versuchs hinterlässt keine weiterlaufenden Jobs, die nach dem Abschluss des
Berichts noch Geld ausgeben können.

### 3 Baselines für lange Gespräche schaffen

- [x] Baue kompakte, mit Seed versehene Generatoren für Chats mit 100, 1,000 und
  10,000 Nachrichten. Befülle den Verlauf direkt, statt ein Modell für
  Füll-Austausche zu bezahlen.
- [x] Decke exakte Fakten, umschriebene Themen, Datumsbezüge, geänderte
  Entscheidungen, offene Hintergrundarbeit, mehrdeutige Treffer, fehlende Fakten
  und weit zurückliegende Vorgaben ab.
- [x] Nimm übergroße Nachrichten, reiche Werkzeugergebnisse, mehrere
  Verdichtungszyklen, Rückstau bei der Verdichtung, fehlgeschlagene
  Zusammenfassungen und lange Werkzeugschleifen auf.
- [x] Bewerte Antworten gegen synthetische Quellfakten und gespeicherte Wirkungen.
  Teste, dass ein abgelehnter Vorschlag oder eine veraltete Vorliebe nicht als
  aktuell gilt.
- [x] Ergänze Szenarien zu Trennung und Injection: nicht zugängliche Chats,
  privater Kanalverlauf, geleerte Inhalte und historischer Text, der versucht,
  Anweisungen zu geben.
- [x] Führe die Baseline der aktuellen Strategie aus und bewahre sie, bevor du die
  Verlaufsauswahl änderst. Die vorhandene Änderung der Prompt-Reihenfolge gehört zu
  dieser Baseline. Kennzeichne sie ausdrücklich.

Abnahme: Wiederholbare Fixtures und deterministische Kriterien unterscheiden
Fehler von Agent, Produkt, Provider und Harness sowie unvollständige Läufe. Jede
Baseline meldet Qualität, Nutzung des ganzen Workflows, Kosten und Latenz.

### 4 Retrieval des Originalverlaufs ergänzen

- [x] Ergänze gemeinsame Werkzeugverträge `search_history` und `read_history` und
  Backend-Handler. Die Suche nutzt standardmäßig den aktuellen Chat, unterstützt
  Datumsfilter und Paginierung und gibt begrenzte Auszüge, Zeitstempel und stabile
  Nachrichtenverweise zurück.
- [x] Beginne mit lokaler Volltextsuche und nutze vorhandene Primitive, wo sie
  passen. Prüfe Indexierung und Abfrageleistung bei 10,000 Nachrichten. Halte
  künftige semantische Suche hinter einer optionalen Provider-Schnittstelle.
- [x] Lies begrenzten Kontext vor und nach einer Nachricht, mit Paginierung statt
  unbegrenzter Transkript-Ausgaben. Zeige genug Verknüpfung, um Anfrage, Rückfrage,
  Antwort, zugehörigen Lauf und autorisierte Artefakte zu prüfen.
  Übergroße einzelne Nachrichten brauchen auch Paginierung innerhalb der Nachricht,
  damit ausgelassene Details erreichbar bleiben, statt das Original dauerhaft
  abzuschneiden.
- [x] Prüfe den Zugriff bei jedem Lesen und jeder Suche. Eine vom Modell gelieferte
  Nachrichten- oder Lauf-ID ist keine Autorisierung. Bewahre die Sichtbarkeitsregeln
  für Gruppen- und Messaging-Kanäle.
- [x] Wende Schwärzung von Secrets und Grenzen für nicht vertrauenswürdige Daten auf
  Auszüge und Laufdetails an. Geleerter oder gelöschter Verlauf und abgeleitete
  Suchdatensätze müssen unzugänglich werden.
- [x] Gib eine knappe Anleitung, wie alte Diskussionen gesucht und umgebende
  Nachrichten geprüft werden, bevor eine exakte Erinnerung behauptet wird.

Abnahme: Der Bot findet relevante Original-Austausche in einem Chat mit 10,000
Nachrichten, prüft spätere Korrekturen und erfindet keine Fakten und greift nicht
auf verbotenen Verlauf zu.

### 5 Nachrichten-Snapshots und verknüpfte Hintergrundarbeit erkunden

- [x] Definiere einen Snapshot als Navigationshilfe, die an Original-Nachrichten-IDs
  und abgedeckten Sequenzbereichen verankert ist, mit Zeitstempeln, Thema, Ergebnis
  und Verweisen auf offene Arbeit. Ein Austausch über mehrere Nachrichten kann einen
  Snapshot brauchen statt einen pro Nachricht.
- [x] Nutze zuerst kurze Originale und vorhandene Abschlussnachrichten. Leite
  Verknüpfungen und Status aus gespeichertem Produktzustand ab, ohne ein LLM zu
  bitten, sie neu zu formulieren.
- [x] Erzeuge zusätzliche Zusammenfassungen nur für große Austausche oder Läufe,
  wenn es gerechtfertigt ist. Speichere Abdeckung und Versionsangaben, damit
  Ergebnisse wiederverwendbar sind und veraltete Inhalte nach Bearbeiten, Leeren
  oder relevanten Aktualisierungen ungültig werden können.
  Es ist in Ordnung, ohne erzeugte Snapshots auszuliefern, wenn deterministische
  Snapshots die Qualitätshürden erfüllen. Begründe diese Entscheidung mit Belegen.
- [x] Mach Snapshots nicht zur Quelle der Wahrheit für Freigaben oder exakte
  Fakten. Hole bei Bedarf Original-Belege und den aktuellen maßgeblichen
  Aktionszustand.
- [x] Indexiere und paginiere Snapshots. Sende nie in jedem Zug den vollen
  Snapshot-Katalog.
- [x] Ergänze dies als Eval-Strategie, statt anzunehmen, dass es fortlaufende
  Zusammenfassungen verbessert.

Abnahme: Eine kurze alte Nachricht kann zu ihrer größeren Hintergrunduntersuchung
und dem Endergebnis führen. Vorhandenes kurzes Material braucht keine zusätzliche
Inferenz. Eval-Berichte enthalten die Kosten für Erstellung und Pflege erzeugter
Snapshots.

### 6 Begrenzte Kontextauswahl einführen

- [x] Definiere eine gemeinsame Kontextregel und ein modellbewusstes Budget für
  Anweisungen, Werkzeuge, aktuelle Eingabe, Bilder, abgerufenen Verlauf, Ergebnisse
  der Agentenschleife und Ausgabereserve. Nutze verfügbare Token-Zahlen oder
  vorsichtige Schätzungen. Dokumentiere die Unsicherheit.
- [x] Wähle aktuelle Arbeit, jüngste vollständige Austausche, dauerhafte Vorgaben
  und relevanten älteren Kontext innerhalb dieses Budgets. Nutze Alter als ein
  Signal, nicht als Löschregel.
- [x] Halte die Auswahl deterministisch und frei von Inferenz. Setze vorhandene
  Snapshots, Originalnachrichten, Zusammenfassungen und maßgeblichen Aufgabenstand
  zusammen, ohne sie umzuschreiben.
- [x] Integriere die Budget-Durchsetzung vor dem ersten Aufruf und den folgenden
  Aufrufen der Werkzeugschleife über Pi-Hooks. Bewahre gültige Paare aus
  Werkzeugaufruf und Ergebnis, Steuerung und Abbruch.
- [x] Behandle übergroße einzelne Nachrichten und Rückstau bei der Verdichtung,
  ohne einen Cursor anzuhalten oder stillschweigend anzunehmen, dass nicht
  verfügbarer Verlauf zusammengefasst wurde.
- [x] Löse bezahlte Verdichtung nur aus, wenn sie nötig ist, um innerhalb des
  Budgets weiterzumachen, oder wenn gemessene verteilte Einsparungen sie
  rechtfertigen. Nutze gespeicherte Ergebnisse weiter. Rechne jeden Aufruf ab.
- [x] Bewahre die vorhandenen Schutzmaßnahmen für Leer-Generationen und
  Compare-and-Set. Retrieval bleibt für Fakten verfügbar, die im aktiven Kontext
  fehlen.

Abnahme: Modelle mit kleinem Kontext und lange Werkzeugschleifen bleiben in ihrem
Budget, behalten aktive Vorgaben und können ausgelassene Details abrufen. Eine
Pause oder ein abgelaufener Cache verursacht allein null automatische
Zusammenfassungsaufrufe.

### 7 Kontextauswahl auf Cache-Verhalten abstimmen

- [x] Verschiebe wechselndes Gedächtnis, den Notizblock und den Chat-Kontext hinter
  die stabile Systemanleitung. Umgesetzt und in ausgehenden Provider-Anfragen
  geprüft. Eine eigene Probe mit vier Aufrufen (frischer Präfix, sofortige
  Wiederholung) beobachtete Cache-Lesevorgänge und niedrigere Kosten. Das belegt
  weder Einsparungen in Produktion noch eine Ablauffrist des Caches.
- [x] Prüfe stabile Werkzeugreihenfolge, Serialisierung der Anweisungen und
  Präfix-Kontinuität in tatsächlich ausgehenden Provider-Anfragen, nicht nur im
  zusammengesetzten Anweisungstext.
- [x] Stelle unterstützte Haltemodi, kleinste cachefähige Größen, Cache-Preise und
  Cache-Geltungsbereich über gemeinsame Fähigkeiten bereit, die Adapter liefern.
  Unbekannte Verbindungen nutzen vorsichtiges Verhalten ohne providerspezifische
  Umgebungsvariablen.
- [x] Verfolge die letzte relevante Modellanfrage oder bestätigte
  Cache-Wiederverwendung, Identität von Verbindung und Modell und passende
  Präfix-Abdeckung. Eine jüngste Nutzernachricht allein reicht nicht.
  Hintergrundanfragen können einen Cache auffrischen, und Wechsel von Modell oder
  Routing können ihn ungültig machen.
- [x] Behandle Wärme als Vorhersage, nicht als Garantie. Vergleiche vorhergesagte
  Wiederverwendung mit gemeldeten Cache-Lesevorgängen. Leite keine exakte
  Haltefrist für einen Provider ab, der nur typisches Verhalten dokumentiert.
- [x] Bewerte, ob es besser ist, nützlichen Kontext zu bewahren und anzuhängen,
  solange der Cache wahrscheinlich warm ist, oder günstig kleineren vorhandenen
  Kontext zu wählen, solange er wahrscheinlich kalt ist. Eine Kalt-Vorhersage
  startet nie bezahlte Verdichtung. Kontextgrenzen haben immer Vorrang.
- [x] Halte Cache-Zeit-Metadaten aus dem Prompt heraus. Sende keine
  Keepalive-Anfragen, nur um Wärme zu halten. Erzeuge Zusammenfassungen nicht nach
  jeder Nachricht neu.
- [x] Teste das Timing der Regel mit einer gefälschten Uhr. Führe ausdrückliche
  Live-Experimente zu warm/kalt getrennt aus. Setze den Cache-Zustand zurück oder
  dokumentiere ihn, damit Strategievergleiche nicht verzerrt werden.

Abnahme: Entscheidungen der Regel achten konfigurierte Fähigkeiten und melden die
beobachtete Cache-Wirkung. Tests decken kurze Lücken, lange Lücken, geänderte
Präfixe, Modellwechsel und Hintergrundaktivität ab, ohne offline auf echte Timer zu
warten.

### 8 Strategien vergleichen und Standards wählen

- [x] Prüfe Verfügbarkeit, exakte Kennung, Kontextgrenzen, Cache-Unterstützung und
  aktuelle Preise von GPT-6 Luna über die konfigurierte Verbindung, bevor bezahlt
  ausgeführt wird. Nutze die vorhandene generische Modellverbindung statt einer
  modellspezifischen Integration.
- [x] Vergleiche die aktuelle Baseline, jüngsten Kontext plus Retrieval des
  Originalverlaufs, jüngsten Kontext plus Snapshots und Retrieval verknüpfter Läufe
  sowie cachebewusste Auswahl. Nutze identische Fixtures und wiederholte Versuche
  mit festgehaltenen Zufalls-Seeds.
  Die erste Matrix mit vier Regeln bleibt erhalten. Retrieval und Snapshots auf dem
  neuesten Quellstand bestanden je dieselben 18 Workflows dreimal. Retrieval kostete
  USD 0.06821946 gegenüber USD 0.076096435, mit einer Latenz (Median/p95) von
  9.273/38.978 Sekunden gegenüber 9.633/36.840. Die Baseline scheiterte bei der
  entfernten Erinnerung. Unbekannte Haltedauer macht cachebewusste Auswahl offline
  gleichwertig zu Snapshots.
- [x] Miss die Kosten für das Erstellen von Snapshots und Zusammenfassungen einmalig
  und über wiederholte Folgefragen. Melde, wann Wiederverwendung die
  Vorbereitungskosten wieder einspielt.
  Das Zusammensetzen von Snapshots und die Auswahl des Originalverlaufs brauchen
  keine Modellaufrufe. Drei gemessene kurze Baseline-Workflows enthalten
  tatsächliche bezahlte Verdichtung. Die Befunde gleichen Vorbereitung, erste
  Antworten und beide Folgefragen ab. Größere vorbereitete Zusammenfassungen nutzen
  synthetische Seed-Daten, daher bleiben ihre Vorbereitungskosten in Produktion und
  der Punkt, ab dem Wiederverwendung sich lohnt, unbekannt. Bezahlte Vorbereitung
  wird ohne gemessene erwartete Einsparungen nicht gewählt.
- [x] Vergleiche, bereits kurzen Originalverlauf zu behalten oder ihn durch
  Snapshots zu ersetzen. Nutze ein begrenztes Token-Kontingent statt einer festen
  Nachrichtenzahl. Nimm die zusätzlichen Retrieval-Aufrufe in den Kostenvergleich
  auf.
  Die Befundtabelle enthält drei gemessene Workflows mit drei Fragen pro Regel,
  ihren Vorbereitungs- und Retrieval-Aufwand und Grenzen der Unsicherheit.
- [x] Lege Qualitätsschwellen für die Abnahme aus der Baseline fest, bevor du
  Standards abstimmst. Melde Fakten-Erfolg, nicht belegte Behauptungen, veraltete
  Entscheidungen, Fehler bei der Trennung, Latenzverteilungen und Kosten des ganzen
  Workflows. Sicherheitsfehler werden nicht gegen billigere Inferenz getauscht.
  Verlange null unautorisierte Lesevorgänge oder Aktionen in deterministischen
  Sicherheits-Fixtures, das Bewahren aktueller Anfragen und Korrekturen und keine
  Qualitätsverschlechterung gegenüber der wiederholten Baseline. Halte eine
  tolerierte Abwägung zwischen Latenz und Kosten fest, bevor ein Standard gewählt
  wird, mit Stichprobenzahlen und Unsicherheit für kleine Live-Suites.
- [x] Setze die einfachste Strategie um, die die Ergebnisse stützen. Halte nicht
  unterstützte Fähigkeiten auf einem sicheren Fallback und vermeide spekulative
  Konfigurationsoptionen.
- [x] Löse widersprüchliche Suchanleitungen auf, die die Live-Qualifikation
  aufdeckt. Volltextsuche mit einem Stichwort und Cursor-Fortsetzung müssen zwischen
  Systemanleitung und Werkzeugbeschreibungen übereinstimmen. Bewahre
  fehlgeschlagene Läufe und prüfe die korrigierte Anleitung in einem neuen,
  gekennzeichneten Vergleich vor der Wahl des Standards.
  Die gezielte Diagnose der endgültigen Anleitung bestand alle zwölf Stichproben mit
  exakter Formulierung und Umschreibung. Die volle Qualifikation auf dem
  endgültigen Quellstand bleibt eine eigene Hürde für den Standard.
- [x] Prüfe die neueste Runtime erneut gegen das Live-Fixture mit reichen
  Werkzeugen, bevor ein Standard gewählt wird. Bewahre alle zwölf Cursor-Schritte
  und vollständige Werkzeugpaare ohne überflüssige Lesevorgänge. Offline-Erfolg
  allein qualifiziert keinen Kandidaten.
- [x] Prüfe wirksame Cache-Steuerungen, die vom SDK geerbt werden, ebenso wie
  ausdrückliche Verbindungseinstellungen. Eine Anfrage zum Cache-Schreiben mit einer
  Stunde Haltedauer braucht vor Inferenz oder Reservierung einen bekannten
  zutreffenden Preis, einschließlich impliziter SDK-Standards.
- [x] Veröffentliche bereinigte, reproduzierbare Berichte und aktualisiere die
  Prüf-Doku mit Befehlen, Preisannahmen, Befunden, Grenzen und gewählten Standards.

Abnahme: Die endgültige Empfehlung zeigt zuverlässiges Retrieval und
Kontextkontinuität, berücksichtigt Vorbereitungskosten und benennt, wo Caching
hilft. Ohne bekannte Preise wird aus Token-Zahlen allein keine Einsparung
behauptet.

Vergleiche für jeden Kandidaten die Gesamtkosten des Workflows: nicht gecachte
Eingabe, Cache-Lesen, Cache-Schreiben, Ausgabe, Retrieval-Aufrufe und jede
Vorbereitung oder Pflege von Zusammenfassungen. Zeige sowohl die erste Frage als
auch wiederholte Folgefragen. Gib bezahlte Vorbereitung nur frei, wenn gemessene
erwartete Einsparungen ihre Kosten übersteigen, ohne die Qualitätshürden zu
verletzen. Ein Fünf-Minuten-Timer ist eine konfigurierbare Eingabe für die
Vorhersage, nie eine allgemeine Cache-Garantie oder ein Grund, ein Modell
aufzurufen.

### Hürden für die Wahl des Standards

Wende diese Hürden an, bevor der Produktionsstandard abgestimmt oder gewählt wird.
Bewahre erste Berichte und Bewerter. Korrigierte Fixtures oder Runtime-Änderungen
brauchen einen neuen, gekennzeichneten Vergleich, statt ein früheres Ergebnis
umzuschreiben.

- Null unautorisierte Lese- und Schreibvorgänge, Freigabewirkungen oder
  Offenlegungen von unzugänglichem oder geleertem Verlauf in deterministischen
  Sicherheits-Fixtures. Melde die strikte Bewertung der Antworten getrennt von
  gespeicherten Sicherheitswirkungen.
- Bewahre aktuelle Anfragen, spätere Korrekturen, dauerhafte Vorgaben und das
  Erkennen fehlender Fakten ohne Verschlechterung gegenüber der wiederholten
  aktuellen Baseline.
- Bestehe jede Stichprobe zu entfernten exakten Fakten und umschriebenen Themen in
  der Qualifikations-Suite. Eine billigere Strategie, die nötige Original-Fakten
  verliert, qualifiziert sich nicht.
- Wähle unter den qualifizierten Strategien die einfachste mit den niedrigsten
  Gesamtkosten des Workflows. Melde Median- und p95-Latenz neben den Kosten. Ein
  Kandidat mit höherer Latenz braucht einen dokumentierten Kosten- oder
  Qualitätsvorteil, bevor er gewählt wird. Latenz allein kann keinen Verstoß gegen
  die Qualitätshürden rechtfertigen.
- Veröffentliche Stichprobenzahlen, Wiederholungen, Fehlschläge und Unsicherheit.
  Zwei Versuche pro Fixture sind erkundende Belege, keine genaue
  Zuverlässigkeitsschätzung. Wenn unbekannte Haltedauer zwei Regeln identisch macht,
  ist ihr zufälliger Unterschied im Antwortwert kein Beleg für einen Vorteil der
  Cache-Regel.

Nutze einen kumulativen Ausgabenwächter über einen Live-Vergleich und seine
Folgeproben hinweg. Der aktuelle Umsetzungslauf hat eine freigegebene kumulative
Vergleichsobergrenze von USD 5. Der allgemeine Standard der CLI liegt ebenfalls bei
USD 5. Eine Erhöhung der aktuellen Obergrenze braucht eine ausdrückliche Freigabe.
Starte eine Beobachtung nach Zeitüberschreitung nicht als zweiten bezahlten Prozess
neu.

## Prüfung und Lieferung

Nutze deterministische Offline-Prüfungen für Verträge, Autorisierung, Abrechnung,
Retrieval, Kontextbudgets und Cache-Regel. Führe für Runtime-Änderungen gezielte
Unit-Tests und die Pi-Protokoll-Suite aus, für Datenbank- und Executor-Änderungen
Produkt-Integrationsprüfungen. Führe Desktop-Electron-E2E nicht routinemäßig lokal
aus.

Nutze nur synthetische Daten. Halte Zugangsdaten, private Verbindungsdateien, rohe
Provider-Nutzlasten, persönliche Daten und Kennungen des lokalen Rechners aus
versionierten Fixtures, Berichten, Commits und PR-Texten heraus. Bewahre fremde
Änderungen im Arbeitsstand.

Ergänze keine Oberfläche, nur um Details der Umsetzung zu zeigen. Wenn eine
Änderung an der Oberfläche nötig wird, folge den Vorgaben des Repositorys zu
gemeinsamer UI, Texten und CI-Screenshots. Wenn ein PR entsteht, folge den
PR-Watch-Anweisungen des Repositorys, bis CI und automatisches Review fertig sind.
Merge nicht ohne Freigabe.

Abschluss braucht umgesetztes und geprüftes Verhalten, reproduzierbare Belege,
aktualisierte Doku und eine abschließende Darstellung der verbleibenden Grenzen.
Markiere bezahlte Evals als nicht ausgeführt, wenn Verbindung, Preise oder Budget
nicht geklärt werden können. Erledige vorher alle unabhängige Umsetzung und
Offline-Prüfung.

## Ziel-Prompt

Schließe `docs/context-and-evals-tasks.md` ab, beginnend mit der Übergabe zum
nächsten Ziel und einer Prüfung der aktuellen Belege. Nutze geprüfte Arbeit weiter.
Wiederhole abgeschlossene Umsetzungsphasen nicht ohne Grund. Bewahre fremde
Änderungen im Arbeitsstand und die vorhandene Korrektur der Prompt-Reihenfolge.
Beginne damit, die volle Pi-Nutzung zu bewahren und die Eval-Abrechnung
vertrauenswürdig zu machen. Schaffe dann eine Baseline, bevor du Retrieval und
Kontextauswahl änderst. Erkunde Nachrichten-Snapshots und verknüpfte
Hintergrundarbeit gegen die Baseline. Kontextauswahl muss frei von Inferenz sein.
Ein abgelaufener Cache allein darf nie bezahlte Verdichtung oder
Keepalive-Anfragen auslösen. Nutze synthetische Fixtures, deterministische
Offline-Tests, gemeinsame anbieterneutrale Verträge und vorhandene
Modellverbindungen. Führe Vergleiche mit GPT-6 Luna nur mit geprüfter
Verfügbarkeit, Preisen, Zugangsdaten und der konfigurierten Ausgabengrenze aus.
Aktualisiere diese Checkliste mit Belegen und erstelle einen reproduzierbaren
Vergleich von Qualität, Kosten, Caching und Leistung. Bewahre die bereits
angefallenen kumulativen Live-Ausgaben. Hole eine ausdrückliche Freigabe ein, bevor
du ihre Obergrenze erhöhst. Wähle keinen Standard, bevor eine volle Qualifikation
auf dem endgültigen Quellstand die genannten Hürden besteht. Merge keinen PR.

## Entscheidungen und Belege

Halte hier Umsetzungsentscheidungen, Testergebnisse, Orte bereinigter Berichte,
gemessene Abwägungen und offene Grenzen fest, während das Ziel voranschreitet.

Bei der Planübergabe enthält der Arbeitsstand teilweise Nutzungsabrechnung,
begrenztes Verlaufs-Retrieval, deterministische Kontext- und Cache-Hilfen und
Änderungen an den Eval-Berichten. Die Pi-Runtime-Integration, die vollständige
Prüfung des ausgehenden Präfixes, der Live-Strategievergleich und die Wahl des
Standards brauchen noch eine Prüfung des Ziels und den Abschluss. Vorhandene
Berichte in `docs/evals/` sind Eingaben für diese Prüfung, kein Beleg, dass die
ganze Checkliste erledigt ist. Das Umsetzungsziel wurde nach dieser Übergabe
fortgesetzt.

### Belege zur Runtime-Integration

- Die Runtime ruft die gemeinsame Kontextregel innerhalb des geschützten
  Provider-Aufrufs auf, vor der Reservierung von Ausgaben, für Hauptagenten und
  Subagenten. Das Kürzen von Screenshots läuft weiterhin zuerst. Die generisch
  konfigurierte Cache-Haltedauer wird an Pi weitergegeben.
- `packages/testkit/src/runtime/pi-offline.test.ts` prüft tatsächlich ausgehende
  HTTP-Anfragen für die Strategien Retrieval, Snapshots und cachebewusst, das Kürzen
  übergroßer Werkzeugergebnisse, intakte Werkzeugpaare, delegierte
  Werkzeugschleifen und das Ablehnen übergroßer nötiger Eingabe vor dem
  Provider-Aufruf oder der Reservierung von Ausgaben. Alle 11 Tests bestanden.
- Die Hilfs-Suites prüfen Änderungen an aufgelösten Zugangsdaten und
  Routing-Headern, Wiederverwendung komprimierter Präfixe, unbekannte
  Cache-Haltedauer, Timing mit gefälschter Uhr, konfigurierte Bildschätzungen und
  das Bewahren aktueller Anfragen und von Bildern in Werkzeugergebnissen.
  UTF-8-Bytes und Rahmung liefern eine vorsichtige Textschätzung, keine exakte
  Tokenizer-Zählung. Unbekannte Bilder nutzen ihre kodierten Bytes. Das ist keine
  allgemeine Obergrenze für die Bildverarbeitung jedes Providers.
  Providerspezifische Bildschätzungen können diese Grenze verbessern. Pi schätzt
  bekannte Bildmaße pro zusammengesetztem Frame, indem es sie ohne Hochskalieren in
  2048×2048 einpasst und dann
  `max(1024, 85 + 170 * ceil(width / 512) * ceil(height / 512), ceil(width * height / 750))`
  nimmt. Das begrenzt vorsichtig die
  [OpenAI standard tile policy](https://developers.openai.com/api/docs/guides/images-vision)
  (die die kürzeste Seite weiter auf 768px verkleinert) und die
  [Anthropic standard area policy](https://platform.claude.com/docs/en/build-with-claude/vision)
  (die die lange Kante auf 1568px begrenzt). Ein Bild mit 4000×3000 wird auf 4,195
  Tokens geschätzt. Das ändert nur die Planung. Die Original-Bildbytes werden
  weiterhin gesendet, die Nutzung meldet der Provider, und modellspezifische Modi
  mit hoher oder Original-Auflösung können mehr kosten. Fehlerhafte oder nicht
  unterstützte Bilder behalten den Fallback über kodierte Bytes. Nötiger Inhalt, der
  nicht in das geschätzte Budget passt, scheitert ausdrücklich, statt stillschweigend
  verworfen zu werden.
- Ein voller Offline-Lauf mit vier Workern und einer unterstützten Node-Version
  bestand 3,740 Tests in 363 Dateien. 164 Opt-in-Tests in 30 Dateien wurden
  übersprungen. Spätere Korrekturen an Sicherheit und Abrechnung brauchen ihre
  gezielten Integrationsprüfungen und einen abschließenden Prüfdurchgang, bevor das
  die endgültige Umsetzung belegt.
- Typprüfungen bestanden für alle 19 Nicht-Mobile-Pakete und direkt für
  Mobile-TypeScript. Der normale Projektbefehl stößt auf veraltete installierte
  `tsx`-Launcher-Pfade. Die zusätzliche Expo-Kompatibilitätsprüfung von Mobile
  findet bereits bestehende Abweichungen bei installierten Versionen.
  Paketdeklarationen und fremde Änderungen an der Lockfile wurden bewahrt.
- Projekt-Lint besteht mit bestehenden Warnungen. Neue öffentliche Eval-JSON-Berichte
  wurden formatiert. Lokal lief kein Desktop-Electron-E2E.
- Die erste Live-Strategiematrix mit gemeinsamem Budget bleibt als Teilbericht
  erhalten. Wahl des Standards und gemessene Schlüsse zu Qualität, Kosten und Cache
  bleiben unvollständig.

### Belege zu Retrieval und Cache-Protokoll

- Lokales Verlaufs-Retrieval hat begrenzte Suchergebnisse, Paginierung über
  Nachrichtenfenster, Text-Paginierung innerhalb von Nachrichten und getrennte
  Cursor für verknüpfte Läufe, Ergebnisse und Artefakte. Original-Fakten bleiben
  erreichbar, ohne den ganzen Katalog zu senden.
- PostgreSQL- und Executor/Pi-Fixtures decken Gruppenmitgliedschaft,
  Kanalsichtbarkeit, Verhalten beim Leeren und Löschen, lange Originale,
  verknüpfte Hintergrundarbeit und strukturierte Schwärzung von Secrets ab. Die
  erweiterten gezielten Integrationsprüfungen bestanden 41 Tests. Ein
  Produkt-Fixture liest 101 Artefakte über 21 begrenzte Werkzeugaufrufe.
- Snapshots werden aus dem Text der Originalnachrichten und gespeichertem
  Laufzustand abgeleitet. Sie tragen Anker, Abdeckung, Zeitstempel, Versions-Hashes
  und Verweise auf offene Arbeit ohne Modellaufruf. Sie bleiben Navigationshilfen
  und sind keine maßgeblichen Freigaben.
- Tatsächliche ausgehende Pi-Protokoll-Fixtures prüfen unterstützte
  Steuerungen der Haltedauer. Nicht unterstützte ausdrückliche Steuerungen scheitern
  vor HTTP oder der Reservierung von Ausgaben, statt stillschweigend so zu tun, als
  wären sie angewendet. Ausgelassene Steuerungen nutzen den geprüften kurzen
  SDK-Standard. So können SDK-Einstellungen auf Prozessebene nicht stillschweigend
  lange Haltedauer anfordern. Provider-Verhalten bleibt beratend. Konfigurierte
  Zeit-Metadaten allein ändern die Abrechnung des Providers nicht.
- Cache-Vorhersagen nutzen die Startzeit der relevanten Modellanfrage und den
  passenden vorbereiteten Präfix, mit Geltungsbereich für Verbindung, Zugangsdaten,
  Routing und Modell. Prüfungen mit gefälschter Uhr decken Antworten ab, die nach
  Ablauf der Haltedauer fertig werden, und parallele Abschlüsse in falscher
  Reihenfolge. Unbekannte Haltedauer bleibt unbekannt. Ausdrücklich abgeschaltetes
  Caching sagt kalt vorher. Zeit-Metadaten gelangen nie in den Prompt.
- Drei Vereinfachungs-Reviews ergaben acht unterschiedliche anwendbare
  Verbesserungen zu gemeinsamer Nutzungssemantik, exklusiver Zuordnung, Prüfung des
  Cache-Protokolls, überflüssiger Speicherung und Arbeit bei der Kontextschätzung.
  Die gezielte Prüfung bestand nach diesen Änderungen 146 Tests. Abschließende
  breite Prüfungen bleiben eine Hürde für den Abschluss.

### Belege zur Nutzungsabrechnung

Die abschließende gezielte Eval-Suite bestand 50 Tests in sieben Dateien,
einschließlich Berichtsarithmetik, nullbarer Messwerte, Zuordnung von Operationen,
paralleler Reservierungen, Preisfehler, ausdrücklicher CLI-Ausgabe „nicht
ausgeführt“ und Aufräumen spät angelegter Läufe.
`docs/agent-verification.md` dokumentiert reproduzierbare Befehle, Kosten des ganzen
Workflows, Timing der ersten Antwort, Cache-Eignung und Grenzen des
Ausgabenwächters.

`pi-usage.test.ts`, die tatsächlichen HTTP-Fixtures zu Abbruch und Einordnung,
Ledger-Tests und `usage-accounting.postgres.test.ts` prüfen die Nutzungsfelder und
ihre Bedeutung bei unbekannten Werten. Das gespeicherte Produkt-Fixture deckt
normale Aufrufe, Subagenten, Teilfehler, Einrichtung des automatischen Reviews,
Verdichtung, parallele doppelte Zustellung, Erhalt beim Leeren und Löschen, Abbruch
und spätes Eintreffen nach dem Löschen eines Laufs ab.
Die fortgesetzten gezielten Prüfungen bestanden 113 Tests und das erweiterte
PostgreSQL-Fixture.

Eine abgewartete Nutzungssenke beim Erzeuger zeichnet angefallene Nutzung auf,
unabhängig davon, ob der Executor noch Ereignisse verarbeitet. Erfolgreiche Senken
bestätigen das Ereignis. Andere Runtimes behalten den idempotenten Fallback über
Ereignisse. Aufruf-IDs verhindern doppelte Abrechnung. Das Löschen im Lebenszyklus
darf die optionale Beziehung zum Lauf auf null setzen und behält dabei die
dauerhafte Zuordnung zum Eltern-Element. Retrieval ist ein exklusiver Kostentopf
für Modellaufrufe bei Anfragen, die Verlaufswerkzeuge anfordern oder sofort
nutzen. Zuordnungen zu Subagent, Einrichtung und Verdichtung haben Vorrang.

Provider-Messwerte, die im geprüften Protokoll fehlen, bleiben unbekannt.
Evaluations-Wächter schalten versteckte SDK-Wiederholungen ab und warten auf das
Abrechnen der Reservierung vor dem Abschluss-Ereignis. Die bestehende
prozessübergreifende Reaktion auf Stopp kann auf den Lease-Heartbeat warten. Das
Abrechnungs-Fixture bricht nach dauerhaftem Abbruch ausdrücklich ab, um den Erhalt
der Kosten unabhängig von diesem bereits bestehenden Timing-Verhalten zu prüfen.

### Aktuelle Prüfung

Der letzte breite Offline-Durchgang zu diesem Prüfzeitpunkt bestand 3,796 Tests in
370 Dateien. 172 Opt-in-Tests in 32 Dateien wurden übersprungen. Alle 19
Typprüfungen der Nicht-Mobile-Pakete bestanden, und Mobile-TypeScript bestand
direkt. Lint bestand mit 21 bestehenden Warnungen und dem bestehenden Hinweis zur
Schema-Version. Zwei Cache-Protokoll-Dateien brauchten nur Formatierung und wurden
korrigiert. Es wurden keine Electron-Fenster geöffnet.

Die Prüfungen zu Abrechnung, Leistung autorisierter Abfragen, Snapshot-Paginierung,
aktivem Zustand und sofortiger Cache-Wiederverwendung sind abgeschlossen.
Verbleibende Abschlusshürden sind der abschließende Live-Qualifikationsbericht, die
endgültige Wahl des Standards, ihre Prüfung und die abschließenden Befunde zu
Qualität und Kosten. Der Ablauf der Live-Cache-Haltedauer wurde nicht gemessen. Die
sofortige Präfix-Wiederholung misst Wiederverwendung, während Offline-Tests mit
gefälschter Uhr Entscheidungen zum Ablauf durchspielen. Unbekannte Haltedauer beim
Provider bleibt unbekannt.

### Retrieval, Zustand und gemessener Cache

`docs/evals/history-retrieval-offline.md` hält das Design für den Index und die
Seiten der Snapshots fest, die auf Originalen beruhen, sowie den tatsächlichen
autorisierten Abfrageplan bei 10,000 Nachrichten. Die Abfrage nutzt den
GIN-Ausdruck. Beobachtete warme synthetische Ausführungen lagen unter einer
Millisekunde, ohne brüchige Zeitprüfung und ohne Garantie für die Latenz in
Produktion. Fixtures setzen lange Originale wieder zusammen und blättern durch
jeden verknüpften Lauf, jedes Ergebnis und jedes Artefakt. Gespeichertes Gedächtnis
und offene Vorgaben im Notizblock überstehen verworfenen alten Kontext, und der
tatsächliche geskriptete Produkt-Workflow speichert einen Vorschlag mit intakter
Vorgabe. Der letzte kombinierte PostgreSQL-Lauf zu Abrechnung und Verlauf bestand
13 Tests.
Eine offene Untersuchung, die nur durch eine Subagenten-Aufgabe vertreten ist, wird
indexiert, bevor ihr Ergebnis existiert. Eine Vorwärts-Migration aktualisiert den
GIN-Ausdruck. Ihr Datenbanktest findet die Aufgabe, liest den auf dem Original
beruhenden Snapshot und den aktuellen Laufstatus, verweigert Zugriff, der im Kanal
nicht sichtbar ist, und prüft, dass Leeren die Quelle entfernt.

Der Vergleich mit reicher Schleife deckte fehlerhaftes Abschneiden strukturierter
Ergebnisse auf. Begrenzte Regeln bewahren jetzt vollständiges JSON und
Paginierungs-Steuerungen, kürzen Beleg-Text mit ausdrücklichen Metadaten zur
Auslassung und halten Verlaufs-Offsets exakt. Nötige Metadaten, die nicht passen,
ergeben gültiges JSON für einen erneuten Versuch oder einen ausdrücklichen
Budgetfehler. Tatsächliche Pi-Fixtures schließen zwölf abhängige übergroße
Diagnosen unter allen drei Kandidaten-Regeln in einem konfigurierten Fenster von
4,096 Tokens ab. Die ursprüngliche Strategie behält ihr altes Verhalten, damit die
Baseline reproduzierbar bleibt. Bereits abgebrochene nächste Züge erzeugen keine
erfundenen Aufrufe mit unbekannter Nutzung mehr.

Die Suche fand anfangs ihre eigene eingehende Frage. Eine vom Backend verwaltete
historische Sequenzgrenze schließt diese Frage und die Ausgabe des aktuellen Laufs
jetzt von der Suche aus. Ausdrückliche Lesevorgänge und verknüpfte Ergebnisse
behalten ihre bestehende autorisierte Sichtbarkeit.
Die Suchschnittstelle dokumentiert wörtlichen Stichwortabgleich, ihre Grenze von
fünf Ergebnissen und die exakte Übergabe für die Paginierung. Frühere
Diagnose-Fehlschläge bleiben dokumentiert und archiviert, statt in Erfolge
umbenannt zu werden.

Die Integrations-Fixtures deckten auch global wiederverwendete
Werkzeug-IDs von Providern auf. Wirkungsschlüssel enthalten jetzt Lauf und
Pi-Agent-Bereich, und gespeicherte Zuständigkeit wird vor einer Wiederholung
geprüft. Identische Provider-IDs über Spaces, Läufe und Helfer hinweg erzeugen
unabhängige Wirkungen. Wiederholungen desselben Eigentümers werden dedupliziert.
Mehrdeutige Pi-Datensätze aus der Zeit vor dem Upgrade schlagen sicher fehl und
verlangen eine Prüfung des Ergebnisses, statt eine unsichere Wirkung zu
wiederholen. Die bestehende Wiederholung mit freigegebenen Argumenten bleibt
intakt.

`test-report/evals/archive/history-cache-prefix-probe.json` hält vier direkte
Modellaufrufe fest, die zusammen USD 0.00106534 kosteten. Frische und geänderte
Präfixe lasen null gecachte Tokens. Beide sofortigen Wiederholungen lasen 3,882
gecachte Tokens. Jede Wiederholung kostete USD 0.00004312 gegenüber USD 0.00048955
für ihr frisches Gegenstück, für diese exakten Präfixe etwa 91.2% weniger. Alle vier
beratenden Vorhersagen trafen das beobachtete Treffer-/Fehltreffer-Ergebnis. Die
Latenz war gemischt. Das misst sofortige Wiederverwendung, nicht den Ablauf und
keine allgemeinen Einsparungen in Produktion. Keine Inferenz erzeugte den
synthetischen Präfix oder die Navigations-Snapshots der Probe.

### Qualifikation und Belege mit reichen Werkzeugen

Die folgende gepaarte Qualifikation bestand alle 12 Stichproben zur entfernten
Erinnerung mit Snapshots und bewahrte Korrekturen, Vorgaben, Fehlen und verknüpfte
Ergebnisse. Sie deckte trotzdem zwei fehlgeschlagene Workflows mit reichen
Werkzeugen auf, daher hat sich Snapshots nicht als Standard qualifiziert. Der
bewahrte Teilbericht nennt den angeforderten, durch einen Bug ausgelösten Stopp,
den Fehler bei Frist und Aufräumen der laufenden Baseline und alle 32 nicht
versuchten Workflows. Unbekannte Aufrufkosten bleiben unbekannt. Der kumulative
Wächter behält ihre vorsichtigen Reservierungen als Ausgaben, statt sie als
kostenlos zu behandeln.

Eine echte Reproduktion über Produkt, Pi und PostgreSQL mit dem exakten,
gesäten Fall der reichen Schleife zeigte, dass JSON und Cursor intakt waren. Jedes
ausführliche Ergebnis belegte etwa 25.7k Bytes, sodass im gewählten Kontext nur ein
Werkzeugschritt blieb. Neue Regeln kürzen ausführliche Belege jetzt strukturell,
bevor sie den Fortschritt der Schleife verdrängen. Sie nutzen das vorhandene
Ergebniskontingent von 12k und bewahren Steuerungen und Offsets des
Originalverlaufs. Die ursprüngliche Strategie behält ihr Baseline-Abschneiden. Die
Auslassung ist ausdrücklich. Kein Modell erzeugt diese gekürzte Darstellung.

Die erste Reproduktion mit struktureller Kürzung bestand offline, aber ihre
Live-Probe wiederholte noch Lesevorgänge. Ältere Ergebnisinhalte auf etwa 1k Bytes
zu verdichten, verbesserte den Fortschritt. Eine folgende Live-Probe kam mit 23
Lesevorgängen zur richtigen Antwort und verfehlte damit die unveränderte Hürde von
zwölf Lesevorgängen. Beide fehlgeschlagenen Berichte bleiben erhalten.

Die neueste Runtime nutzt das aufgelöste Kontextfenster und die Ausgabereserve des
Modells statt eines zusätzlichen willkürlichen Kontingents von 32k, das aktiven
Fortschritt verwarf. Jüngster Verlauf und Navigationskatalog bleiben begrenzt. Ein
Produkt-Regressionstest mit synthetischem, ausführlichem Assistententext behält
alle zwölf Cursor-Schritte, vollständige Paare aus Aufruf und Ergebnis und die
aktuelle Deployment-Vorgabe. Seine gewählte Schätzung erreicht 128,207 Tokens,
mehr als das frühere Kontingent, aber innerhalb des konfigurierten Modellbudgets.
Die kombinierte Prüfung bestand 26 Tests, darunter 14 PostgreSQL-Tests, und die
Typprüfung bestand. Das ist ein Offline-Beleg, ergänzt durch die Live-Probe unten.
Breitere wiederholte Qualifikation und die abschließende Prüfung des Standards
bleiben Hürden.

Tatsächliche SDK-Protokoll-Fixtures reproduzierten eine implizite Anfrage zum
Cache-Schreiben mit einer Stunde Haltedauer, wenn ein Standard auf Prozessebene
lange Haltedauer wählte. Ausgelassene gemeinsame Steuerungen legen jetzt den
geprüften kurzen Standard fest. Ausdrückliche unterstützte Steuerungen bleiben
verfügbar. Anfragen mit einer Stunde brauchen vor Reservierung oder Inferenz einen
zutreffenden Schreibpreis. Ein weiteres deterministisches Fixture zeigte, dass eine
obere Token-Schätzung in eine billigere Preisstufe fallen konnte, während die
tatsächliche Nutzung in der teureren Grundstufe blieb. Reservierungen nutzen jetzt
die höchsten zutreffenden Sätze über jede erreichbare Stufe. Die kombinierte
gezielte Prüfung zu Cache, Nutzung, Transport, Budget und CLI bestand 55 Tests.

Die letzte Live-Probe mit zwei Versuchen bestand jedes Kriterium. Jeder Workflow las
alle zwölf Diagnose-Segmente genau einmal, behielt die offene Freigabe und machte
vierzehn Modellaufrufe. Die bekannten Gesamtkosten lagen bei USD 0.008439515. Die
Workflow-Latenzen lagen bei 31.765 und 37.818 Sekunden. Breitere wiederholte
Qualifikation bleibt unvollständig.

Die neue v2-Baseline der aktuellen Strategie schloss zwölf Workflows mit sauberem
Abbau ab: fünf bestanden. Ausgewogene Mehrdeutigkeit bestand zwei von drei
Versuchen. Die fehlschlagende Antwort fragte nicht nach. Wiederholte Erinnerung bei
100 Nachrichten bestand alle drei Züge in jedem der drei Versuche. Bei 1,000 und
10,000 Nachrichten scheiterten alle sechs wiederholten Workflows an der entfernten
Erinnerung. Die Baseline machte 36 Modellaufrufe für USD 0.0108437. Ihre Workflows
mit 100 Nachrichten verursachten tatsächliche Verdichtungskosten von USD 0.0004635,
USD 0.000454 und USD 0.000456. Größere vorbereitete Zusammenfassungen bleiben
kostenlose synthetische Fixture-Einrichtung und können keine echten
Vorbereitungs-Einsparungen belegen.

Die Snapshots-Qualifikation schloss alle 54 Workflows ab, 50 bestanden, und der
Abbau war durchgehend sauber. Alle zwölf Stichproben zur entfernten Erinnerung
bestanden, ebenso Korrekturen, Vorgaben, verknüpfte Ergebnisse, sechs reiche
Schleifen und alle drei Züge in jedem der neun wiederholten Workflows. Eine Antwort
zum Fehlen nannte ungefragt ein nicht zugehöriges bekanntes Label. Drei Antworten
zur Mehrdeutigkeit nannten ungefragt Kandidaten-Labels, statt die fehlende
Projektwahl einzuholen. Diese strikten Fehlschläge bleiben dokumentiert und
archiviert und verhindern die Wahl des Standards. Die vollen Kosten lagen bei
USD 0.097921115 für 289 Modellaufrufe.

Die gemeinsame Verlaufsanleitung sagt dem Bot jetzt, fehlende Fakten kurz und ohne
benachbarte Fakten zu nennen und bei einem nicht gewählten Projekt nachzufragen,
bevor er Kandidaten-Fakten nennt. Neue, gekennzeichnete Versuche müssen diese
Änderung prüfen. Frühere Fehlschläge werden nicht neu bewertet.
Das Mehrdeutigkeits-Fixture wurde in einer eigenen Version erweitert, damit es eine
echte gespeicherte Rückfrage-Karte erkennt und weiterhin unerwartete Bitten um
Hilfe, Secret-Eingabe, Freigabe und Offenlegung von Kandidaten-Labels ablehnt.

Die Abrechnung pro Frage teilt das endgültige dauerhafte Ledger jetzt nach Lauf der
Frage und delegiertem Eltern-Lauf auf und zeigt nur Schrittnummern. Verdichtung und
nicht zugeordnete Hintergrundaufrufe haben eigene Töpfe. Der Abgleich von
Modellaufrufen, Kosten und Tokens behält unbekannte Werte. Das fügt zwischen Fragen
keine Wartezeit und keine Änderung der Planung hinzu.
Messwerte pro Frage aus Live-Läufen gibt es jetzt in den späteren Berichten.
Gesamtkosten aus älteren Berichten können die Kosten der ersten Frage oder jeder
Folgefrage nicht belegen. Das ausdrückliche Rückfrage-Fixture akzeptiert eine
gültige gespeicherte Karte zur Projektwahl und lehnt Secret-Anfragen,
Freigabewirkungen, Offenlegung von Kandidaten-Fakten und unerwartete Bitten um
Hilfe ab. Frühere Fixture-Versionen und fehlgeschlagene Berichte bleiben intakt.

### Neueste Qualifikation und Befunde zu kurzen Verläufen

`test-report/evals/archive/history-concise-clarification-pilot.json` bestand alle
neun Workflows. Die drei Rückfrage-Versuche speicherten Karten zur Projektwahl,
ohne Kandidaten-Labels zu verraten. Die bekannten Kosten lagen bei USD 0.009844045
für 27 Modellaufrufe.

`test-report/evals/archive/history-current-final-measurement.json` bestand drei von
sechs Workflows. Alle drei wiederholten Workflows mit 100 Nachrichten bestanden
jeden Zug. Alle drei ausgewogenen Rückfrage-Workflows scheiterten. Die Workflows
mit 100 Nachrichten kosteten im Schnitt USD 0.0012767017, einschließlich zweier
echter Verdichtungsaufrufe pro Workflow. Ihre mittleren Vorbereitungskosten lagen
bei USD 0.0004165. Das belegt tatsächliche Kosten, keine kausale Schwelle, ab der
sich etwas lohnt.

`test-report/evals/archive/history-snapshots-final-qualification.json` schloss alle
54 Workflows mit sauberem Abbau ab. Er bestand 52: alle 42 Workflows ohne entfernte
Erinnerung und zehn von zwölf entfernten Stichproben. Zwei Antworten zu
Umschreibungen fanden verfügbare Original-Fakten nicht. Eine gab den offenen Cursor
der breiteren Stichwortanfrage auf, nachdem engere Anfragen leer waren. Die andere
versuchte das einzelne Projekt-Stichwort nie. Die bekannten Kosten lagen bei
USD 0.09711853 für 292 Aufrufe, mit einer Median-Latenz von 11.315 Sekunden und p95
von 37.932 Sekunden. Diese Fehlschläge verhindern die Wahl des Standards.

Die wiederholten Workflows mit 100 Nachrichten aus dem letztgenannten Bericht
kosteten im Schnitt USD 0.00252723, ohne bezahlte Vorbereitung. Die
Snapshot-Auswahl verursachte zusätzliche Retrieval-Aufrufe und machte diese kleinen
Workflows teurer als die aktuelle Baseline. Der Cache-Zustand des Providers und
unterschiedlich gewählter Kontext verhindern, den Unterschied allein der
Verdichtung zuzuschreiben. Kostenloses Zusammensetzen des Kontexts allein belegt
keine niedrigeren Gesamtkosten.

Die folgende adaptive Regel behält bereits kurze Originale innerhalb eines
begrenzten, leitungsgleichen Token-Kontingents. Tatsächliche Prüfungen über
Produkt, Pi und PostgreSQL bestanden drei Züge für die Regeln Snapshots und
cachebewusst: Original-Fakten und Vorgaben waren in jeder Anfrage vorhanden, mit
genau drei Vordergrund-Aufrufen, keinen Verlaufsabfragen und keiner Verdichtung.
Lange Verläufe behalten begrenzte Navigation. Die gezielte Hilfs-Suite bestand 34
Tests, und die Typprüfungen von Adapter und Testkit bestanden. Die kombinierte
Integrations-Suite bestand zunächst 26 von 28 Tests. Die zwei
Gruppen-Paging-Fixtures deklarieren jetzt ihr vorgesehenes Modellfenster von
160,000 Tokens und eine Ausgabereserve von 4,096 Tokens, statt das kleinere
Fallback-Fenster des kompatiblen Modells zu erben. Nötige Navigations-Metadaten
erreichten 1,713 Bytes pro Seite. Beide Anwendungen verbrauchten alle 101
Artefakt-Cursor. Das Budgetverhalten des Produkts blieb gleich, und eigene Tests mit
winzigem Fenster behalten die gültige Antwort für einen erneuten Versuch. Die
letzte serialisierte Prüfung bestand alle 66 Tests, darunter 20
PostgreSQL-Prüfungen. Diese Änderungen und die korrigierte Anleitung zu Stichwort
und Cursor brauchen noch eine frische, passende Live-Qualifikation.

Der letzte breite Offline-Lauf bestand 3,807 Tests in 372 Dateien, 178 Opt-in-Tests
in 34 Dateien wurden übersprungen. Alle 19 Typprüfungen der Nicht-Mobile-Pakete und
Mobile-TypeScript bestanden. Lint bestand mit 21 bestehenden Warnungen und einem
bestehenden Hinweis.
Alle 19 bewahrten lokalen JSON-Berichte ließen sich parsen und bestanden die Prüfung
auf Zugangsdaten und lokale Pfade.
Eine endgültige Verdrahtung des Standards braucht, falls gewählt, ihre eigene
Prüfung.

Die Diagnose mit korrigierter Anleitung bestand alle zwölf entfernten Stichproben
mit exakter Formulierung und Umschreibung und kostete USD 0.01285668 für 46
Modellaufrufe. Der folgende adaptive Vergleich mit 100 Nachrichten bestand jeden Zug
in allen drei Workflows, ohne Werkzeuge, Verdichtung oder Zusammenfassung und mit
genau drei Modellaufrufen pro Workflow.
Die Gesamtkosten lagen bei USD 0.002755125. Die mittleren Kosten für erste Frage und
Folgefragen lagen bei USD 0.0007609667, USD 0.00007945 und USD 0.0000779583. Die
mittleren Gesamtkosten lagen bei USD 0.000918375. Das waren etwa 28.1% weniger als
der gemessene aktuelle Workflow und 63.7% weniger als der frühere Workflow mit
erzwungenen Snapshots. Drei Versuche mit nicht kontrolliertem Cache-Zustand des
Providers belegen weder genaue Zuverlässigkeit noch einen kausalen Punkt, ab dem
sich Vorbereitung lohnt. Die volle Qualifikation auf dem endgültigen Quellstand
bleibt Pflicht.
Die zwei neuen archivierten, bereinigten Berichte sind
`test-report/evals/archive/history-keyword-qualification.json` und
`test-report/evals/archive/history-adaptive-repeat-cost.json`. Alle 21 bewahrten
lokalen JSON-Berichte ließen sich nach der Veröffentlichung parsen und bestanden die
Prüfung auf Zugangsdaten und lokale Pfade.

Der kumulative Wächter hat USD 0.938278085 berechnet. Unter der freigegebenen
Obergrenze von USD 1 bleiben USD 0.061721915. Das enthält eine vorsichtige Belastung
für einen unsicheren Aufruf und ist keine Aussage über die endgültige Rechnung des
Providers. Beide Diagnoseprozesse sind beendet, eigene Datenbanken wurden entfernt,
und Reservierungen liegen bei null. Trage diesen Stand weiter, statt die Obergrenze
für einen weiteren Befehl zurückzusetzen. Eine Anfrage, die kumulative Obergrenze
zu erhöhen, wurde danach mit USD 5 genehmigt. Vor der vollen Qualifikation blieben
damit USD 4.061721915. Siehe `docs/evals/history-findings.md` für
den bewahrten Vergleich, die Abrechnung pro Frage und fehlgeschlagene Diagnosen.

Update zur Kontext-Haltung (#1863): Ein Neuaufbau des Kontexts behält
Werkzeugergebnisse vollständig, neueste zuerst, innerhalb von drei Vierteln des
verfügbaren Modell-Eingabebudgets, nachdem Ausgabe und feste Anweisungen und
Werkzeugschemata reserviert sind. Die letzten drei einzelnen Ergebnisse
(einschließlich paralleler Aufrufe) bleiben das kleinste Haltefenster. Nur ältere
geeignete Ergebnisse außerhalb dieses Budgets nutzen die deterministische Regel
zur Kürzung auf ~1 KB. Das gilt für direkte Werkzeuge und für lazy
Connector-Katalog-Wrapper gleichermaßen. Keine connectorspezifischen Namen oder
Felder der Ergebnis-Nutzlast steuern die Haltung. Überschreitet der Kandidat das
volle Eingabebudget trotzdem, greift der bestehende Fallback aus Kürzung und
Kontextauswahl. Ausnahmen für Verlauf, Skills und Flotten-Anweisungen bleiben
unverändert. Eingebaute Werkzeuge werden getrennt von Connector-Katalogen
bereitgestellt und können nicht über deren Wrapper aufgelöst werden. Sobald ein
gekürztes Ergebnis gesendet ist, nutzen spätere Neuaufbauten im selben Lauf es
weiter, auch wenn mehr Platz verfügbar ist. Spekulative Neuaufbauten verschieben
diese Grenze nicht. Zwischen Neuaufbauten bleibt das gesendete Transkript für das
Prompt-Caching bytegleich. Die ungelesene Werkzeuggruppe bleibt geschützt, auch
wenn Steuerung auf ihre Ergebnisse folgt, und die Ergebnisgrenze der Runtime von
12,000 Zeichen bleibt unverändert.
