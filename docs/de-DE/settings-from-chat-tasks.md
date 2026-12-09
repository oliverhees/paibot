<!-- Übersetzt aus docs/settings-from-chat-tasks.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Einstellungen aus dem Chat, Produkthilfe und verzögertes Laden von Werkzeugen

[English](../settings-from-chat-tasks.md)

Ziel: Ein Bot kann PaiBot auf Wunsch für seinen Nutzer verwalten (sein eigenes Modell,
seine Anweisungen, Stimme und sein Profil sowie risikoarme Nutzereinstellungen), beantwortet Fragen
zu PaiBot aus der echten Doku, und das Modell sieht eine kleine Werkzeugliste, die den
Rest bei Bedarf lädt. Jeder Schritt wird vorher und nachher mit Evals zur Werkzeugwahl gemessen.

## Warum

- Nutzer bitten Bots, ihr Modell zu wechseln, ihre Anweisungen neu zu schreiben, sich
  umzubenennen und Benachrichtigungen zu ändern. Modellwechsel gelingen heute nie: Der
  Bot sagt, er könne das nicht, oder rät, welches Modell er nutzt. Das Flotten-Modellwerkzeug schlägt
  oft fehl, weil Nutzer Modelle ungenau benennen.
- `propose_instructions_update` schafft einen zweiten Weg, den das Modell immer wieder verfehlt:
  `update_bot` lehnt direktes Schreiben von Anweisungen regelmäßig ab und sagt dem Modell,
  es solle stattdessen einen Vorschlag machen. Freigabemodi decken Nutzer, die prüfen wollen, schon ab.
- Fragen zu PaiBot selbst (wo eine Einstellung ist, wie eine
  Integration funktioniert) führen zu Websuchen, geratenen Schritten in der Oberfläche oder gar keiner Antwort.
- Ein Lauf nutzt eine Handvoll Werkzeuge, aber jeder Modellaufruf trägt jede Werkzeug-
  Definition mit. Einige Werkzeuge werden fast nie aufgerufen.

## Vorbilder (was wir übernehmen)

- T3 Code: ein Werkzeug je Einstellungsbereich, das liest und schreibt (Felder weglassen zum
  Lesen, Felder übergeben zum Ändern); Autorisierung auf dem Server; Prompt-Regel "never
  switch unasked"; NDJSON-Eval-Fälle mit `calls`, `notCalls`, `order`,
  `maxCalls`, aufgeteilt in Schutzfälle (muss handeln) und Kontrollfälle (normale Arbeit, darf
  keine Produktwerkzeuge anfassen).
- OpenBot (nightly-labs): ~14 sichtbare Werkzeuge über einem Katalog von ~115 Werkzeugen, über
  `tool_search` / `tool_describe` / `tool_call`; ein Byte-Budget in der CI für den sichtbaren
  Werkzeugtext; ein Änderungswerkzeug `update_profile`, das Zugriffe nie erweitern darf.
- OpenMausBot: Brücke `find_tool` / `use_tool` (BM25, die besten 3 mit Schemas,
  angeheftete Werkzeuge immer gelistet, dieselben Prüfungen wie bei einem direkten Aufruf); Golden Files legen
  die Liste der überbrückten Werkzeuge fest; Profiländerungen gelten sofort, mit einer Rückgängig-Karte;
  Läufe, die der Besitzer nicht angestoßen hat, warten auf Freigabe.
- opencode: ein eingebauter `opencode`-Skill, der die Doku indiziert und sie vor dem
  Antworten abruft; der Werkzeugkatalog im Prompt ist durch ein Token-Budget begrenzt.
- Claude Code: Skills als eine Zeile gelistet, der Inhalt wird bei Bedarf geladen; verzögerte Werkzeug-
  Schemas hinter einem Suchwerkzeug. Natives `defer_loading` gibt es nur bei Anthropic. PaiBot
  braucht deshalb eine anbieterneutrale Brücke (es kann den nativen Weg später im
  Anthropic-Adapter nutzen, hinter derselben Schnittstelle).

## Entscheidungen

- Ein Schreibweg für die eigenen Einstellungen eines Bots: `update_bot`. Ein Aufruf ohne
  Felder gibt die aktuellen Einstellungen und erlaubten Werte zurück. Mit Feldern ändert er sie.
- Anweisungen werden direkt geschrieben. Änderungen behalten ihren Verlauf und lassen sich rückgängig machen.
  Läufe, die nicht der Besitzer gestartet hat (andere Bots, Routinen, externe Nachrichten), behalten
  die bestehende Sperre bis zur Freigabe durch den Besitzer für Änderungen am Bot selbst.
- Ein Bot erweitert seine eigenen Rechte nie aus dem Chat: Zugangsdaten, abgeschaltete Werkzeuge,
  Flottenverwaltung, Kommunikation über Spaces hinweg, Computer-Modus und Freigabe-
  Einstellungen bleiben nur in der Oberfläche. Export und Leeren sind keine Einstellungen.
- Nutzereinstellungen aus dem Chat umfassen nur risikoarme Vorlieben. E-Mail, Passwort,
  Anmeldung, Abrechnung, Löschen und Freigaberegeln sind ausgenommen.
- Einstellungen ändern sich nur, wenn der Nutzer darum bittet. Eine Prompt-Zeile sagt das, Evals
  setzen es durch.
- Produktfragen nutzen einen eingebauten Hilfe-Skill, kein neues Werkzeug.

## Aufgaben

### 1. Eval-Suite zur Werkzeugwahl (zuerst die Ausgangsmessung)

- [ ] Eine Suite `tool-choice` in `packages/testkit` ergänzen (`pnpm test:evals --suite
      tool-choice`). Jeder Fall: optionale frühere Züge, Prompt, Zustand von Bot und Nutzer
  und Erwartungen an Aufrufe eingebauter Werkzeuge: `calls` (Werkzeug und Argument-
  Matcher), `notCalls`, `order`, `maxCalls`. Strukturierte Aufrufe deterministisch
  bewerten; den bestehenden Bewerter nur für die Bedeutung der Antwort nutzen.
- [ ] Die Aufrufe eingebauter Werkzeuge eines Laufs (Name und Argumente) als
  Beleg erfassen und die Bytes und Token der Werkzeug-Definitionen je Aufruf aufzeichnen.
- [ ] Fälle, nur synthetisch, Schutz- und Kontrollfälle, über jede Werkzeugfamilie, nicht
  nur Einstellungen: Einstellungen (Modell nach ungenauem Namen, Anweisungen, Name, Avatar,
  Benachrichtigungen, Denken, Stimme; "which model are you?" darf nur lesen,
  "you're slow" darf das Modell nicht wechseln), Produkthilfe (wo ist X,
  eine Integration verbinden), Gedächtnis, Dateien, Shell, Web, Zeitpläne,
  Notizblock, Tickets, Skills, Flotte, Geheimnisse, ask_user/message_user und
  ein einfaches Gespräch, das nichts aufrufen darf. Ziel: 60+ Fälle.
- [ ] `--cases-file <path>` lädt weitere Fälle im selben Format aus einer lokalen
  Datei außerhalb von git, für den privaten zurückgehaltenen Satz, der aus der
  Produktion umformuliert ist. Committe sie nie und auch nichts, was wörtlich aus Nutzerdaten stammt.
- [ ] Die Ausgangsmessung mit Claude Haiku 5.5 über OpenRouter aufzeichnen (3 Durchläufe) und den
  Bericht im ignorierten `test-report/evals/` ablegen.

### 2. Bot-Einstellungen aus dem Chat

- [x] `propose_instructions_update` und seine Freigabe-Verdrahtung entfernen; `update_bot`
  nimmt `instructions` für das eigene Profil des Bots an.
- [x] `update_bot` ohne Felder gibt die aktuellen Einstellungen und erlaubten
  Werte zurück (verbundene Modelle, Denkstufen). Stimmen brauchen einen Anbieteraufruf.
  Sie werden deshalb nur gelistet, wenn `voice` übergeben wird und auf nichts passt.
- [x] `model` (aus ungenauen Namen gegen verbundene Modelle aufgelöst; ein klares
  Ergebnis "connect a provider first", wenn nichts passt), `thinking`, `voice`,
  `readAloud` ergänzen. Dieselbe API-Prüfung wie in den Einstellungen.
  Dieselbe Auflösung in `set_child_bot_model` nutzen. `memoryScope` bleibt
  in den Einstellungen: Geteiltes Gedächtnis erweitert, was der Bot liest und offenlegt.
- [x] Rückgängig für Änderungen aus dem Chat: Anweisungen behalten ihren Verlauf; Modell,
  Denken, Stimme und Vorlesen posten eine Karte "Einstellungen aktualisiert", deren Rückgängig
  die vorigen Werte nur zurückschreibt, solange die geänderten noch gelten.
- [x] Prompt: Einstellungen nur ändern, wenn der Nutzer darum bittet; die Selbsteinrichtung beim Onboarding
  (Name, Beschreibung, Anweisungen) bleibt.
- [x] Eval: Schutzfälle für Einstellungen bestehen; Kontrollfälle zeigen keine ungefragten Änderungen.

### 3. Nutzereinstellungen aus dem Chat

- [x] `update_preferences`: Zeitzone und Marketing-E-Mails für den Nutzer, der
  den Lauf gestartet hat, nur in Läufen angeboten, die er gestartet hat. Lesen durch Weglassen der
  Felder. Stimm- und Modellvorlieben bleiben draußen: Beide hängen an einer
  Verbindung und deren Katalog, nicht an einem einfachen Wert.
- Das Farbschema bleibt draußen: Es ist gerätelokal (Darstellungsvorliebe in `@paibot/ui-tokens`),
  keine Kontoeinstellung.
- [ ] Eval-Fälle für jede Vorliebe und für abgelehnte (E-Mail, Abrechnung).

### 4. Produkthilfe-Skill

- [ ] Eingebauter `paibot`-Skill: ein Verzeichnis der Produktthemen mit Links zur
  veröffentlichten Doku (`/docs/*.md`, `llms.txt`), geladen über `skill_read`, mit
  der Anweisung, die Seite vor dem Antworten abzurufen. Eine Katalogzeile,
  bis er genutzt wird. Muss für selbst gehostete Installationen funktionieren (Doku-URL aus der Konfiguration).
- [ ] Eval: Fälle mit Produktfragen lesen den Skill und antworten aus der Doku
  (Bewerter, versionierte Rubrik), statt zu raten oder im Web zu suchen.

### 5. Verzögertes Laden von Werkzeugen

- [x] Anbieterneutrale Brücke: Ein Kernsatz (~12-15 Werkzeuge, nach Nutzung gewählt)
  bleibt gelistet; der Rest ist über `find_tool` (gibt die besten Treffer mit vollständigen Schemas zurück)
  und `use_tool` erreichbar (läuft durch genau dieselbe Sperre, dieselben Freigaben und dieselbe Prüfspur
  wie ein direkter Aufruf). Die Beschreibung von `find_tool` listet die Namen versteckter Werkzeuge nach Bereich
  (ohne Schemas). `find_tool` nimmt genaue `names` (Nachschlagen) oder eine `query` (deterministische
  Schlüsselwort- bzw. BM25-Rangfolge über Name, Beschreibung und Parameternamen, die besten 3). Die Werkzeugliste ändert sich
  nie mitten im Lauf, damit der Prompt-Cache erhalten bleibt.
- [x] Evals: Seltene Aufgaben finden das richtige Werkzeug und nutzen es dann; häufige Aufgaben rufen nie
  `find_tool` auf; `use_tool` wird nie für ein nicht geladenes oder unbekanntes Werkzeug aufgerufen.
- [x] Die Anzeige der Werkzeugaktivität zeigt das echte Werkzeug, nicht `use_tool`.
- [x] Deterministischer Test, der die sichtbare Werkzeugliste und ein Byte-Budget für den
  Werkzeugtext festlegt; er lässt die CI fehlschlagen, wenn sie wächst.
- [ ] Die ganze Suite zur Werkzeugwahl und die bestehende Produkt-Suite erneut ausführen; Bestehensquote,
  Werkzeugaufrufe je Lauf, Token und Kosten mit der Ausgangsmessung vergleichen.
  Nur ausliefern, wenn die Bestehensquote hält.

## Rahmenbedingungen

- Öffentliches Repo: Fälle sind synthetisch; keine Produktionstexte, Namen, IDs oder Kennzahlen
  in Code, Fällen, Commits oder PRs.
- Evals bleiben freiwillig und standardmäßig offline; echte Läufe nur über die CLI.
- Das Backend ist für Prüfung und Autorisierung zuständig; Werkzeuge rufen dieselben Dienste auf wie
  die Einstellungsseiten.
- Getrennte PRs: (1) Eval-Suite und Ausgangsmessung, dann (2) bis (4) parallel, dann (5).
