<!-- Übersetzt aus docs/run-execution.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Start von Läufen und Antwortzeiten

[English](../run-execution.md)

Ein Lauf startet in dem Prozess, der ihn fällig macht. Speichert die API eine Nachricht, die Begrüßung eines
neuen Bots oder eine Antwort, erfasst `RunJobPublisher` die Weckzeit des Laufs, und
`RunStarter` beginnt ihn im selben API-Prozess als eigenständige Aufgabe auszuführen.
Die HTTP-Anfrage antwortet sofort, und Clients verfolgen die Antwort über Echtzeit.
Routinen, Nachrichten zwischen Bots, Webhooks und neue Versuche starten genauso, in dem
Prozess, der sie erzeugt. Zwischen einem fälligen Lauf und seinem Start liegt keine Warteschlange, kein Suchlauf,
kein gemeinsamer Platz und keine Benachrichtigung. Ein langsamer oder hängender Lauf verzögert also nie einen anderen.
Ein Lauf, der erst später fällig ist, startet über einen Timer in dem Prozess, der ihn eingeplant hat.

Code, der einen Lauf fällig macht, ruft nach seinem Commit `wakeRun` auf. Schlägt dieser Anstoß fehl, wird das
protokolliert. Er lässt aber nie die Arbeit fehlschlagen, die den Lauf erfasst hat. Die Wiederherstellung startet
den Lauf dann aus seiner Zeile.

Jeder Start beansprucht den Lauf über die atomaren Lease- und Absicherungsprüfungen des Ausführers. Egal
wie viele API- und Worker-Prozesse laufen, ein Lauf wird also genau einmal ausgeführt. Modell-Streams und
Werkzeuge laufen unabhängig, sobald dauerhafter Besitz und Herzschläge stehen.

Ein Prozess, der gerade herunterfährt oder zu wenig Speicherreserve hat, gibt den Lauf ab: Er
veröffentlicht die Lauf-ID über die Echtzeitverbindung, und ein Worker übernimmt ihn. Beim Herunterfahren
werden laufende Läufe auf dieselbe Weise neu eingereiht. Der Ersatzprozess setzt sie also wenige Momente nach einem
Deploy fort. Mit `RUN_DRAIN_ENABLED` lässt ein stoppender Worker zuerst jeden Lauf, den er ausführt,
seinen Zug beenden, bis zu `RUN_DRAIN_MS`. Ein mitten im Schritt abgebrochener Zug würde nämlich seinen
Modell- oder Werkzeugaufruf wiederholen. Der Worker erneuert in dieser Zeit die Leases und beansprucht nichts Neues.
Ein Zug, der einen Schritt beendet, während sein Prozess stoppt, startet keinen weiteren: Er speichert den Zug
mit der bis dahin erstellten Antwort und gibt den Lauf zurück. Der nächste Prozess setzt mit dem nächsten Modellaufruf
fort. Klappt das nicht, geht der Zug dort weiter, wo er ist. Ein Zug, dessen Schritt sein letzter war, endet einfach.
Eine stoppende API reiht ihre Läufe bei SIGTERM sofort neu ein. `deploy-main.sh`
sendet einer ersetzten API stattdessen das Signal, das das Label `org.paibot.run-drain-signal` ihres Images
nennt: Sie schließt ihren Listener, sodass der Proxy Anfragen und Live-Streams an die neue API schickt,
und lässt ihre Läufe auf dieselbe Weise auslaufen. Ein SIGTERM während dieses Auslaufens gibt sie sofort
zurück.

Die Wiederherstellung liegt nie auf dem Weg, den ein neuer Lauf nimmt. Jeder Worker sucht beim Start und
alle fünf Sekunden nach ausführbaren Zeilen und startet alle, die er findet: einen Lauf, dessen Prozess gestorben ist,
eine abgelaufene Ausführungs-Lease oder einen verlorenen Start oder eine verlorene Übergabe.

Ein Bot nutzt seinen Computer immer nur für einen Lauf zur selben Zeit. Eine Nachricht, die während eines Laufs kommt,
lenkt diesen Lauf, statt zu warten. Hintergrund-Läufe, die den Computer brauchen, während ein
anderer Lauf desselben Bots ihn hält, bleiben in der Warteschlange. Der Lauf, der den Computer freigibt,
startet den nächsten wartenden, und die Wiederherstellung lässt sie bis dahin in Ruhe.
Die Zeitmessung der Ausführung beginnt, sobald der Computer übernommen ist.

Eine geplante Aufgabe, die in ihrem Chat läuft, und eine Nachricht von einem anderen Bot starten nie
neben einem anderen Lauf in diesem Chat. Jede wartet, bis der dort laufende Lauf endet,
startet dann in der Reihenfolge ihres Eintreffens und liest, was dieser Lauf getan hat. Zwei Züge
bearbeiten also nie gleichzeitig dieselbe Anfrage. Der endende Lauf startet den nächsten, und eine
Nachprüfung nach fünf Minuten sichert das ab. Eine geplante Aufgabe, die nach fünf Minuten noch wartet,
übergibt ihre Aufgabe stattdessen an den arbeitenden Lauf. Eine Nachricht von einem anderen Bot wartet
weiter auf einen eigenen Zug, denn ihre Antwort geht an diesen Bot zurück.

Graphile bleibt für geplante Jobs und Wartungs-Jobs zuständig. Diese Jobs können
Läufe erzeugen, die denselben direkten Startweg nutzen. Alte Lauf-Zustellungen werden während
schrittweiser Upgrades weiter unterstützt und laufen gegen dieselben Datenbank-Ansprüche sicher aus.
Offene alte Zeiten für neue Versuche übernimmt die ergänzende Migration in den neuen Lauf-Zeitplan.
Ein Kompatibilitäts-Trigger setzt außerdem die Wartezeit für neue Versuche, wenn ein
älterer Worker nach der Migration neu einreiht. Ausdrückliche Zeitpläne neuer Worker haben
Vorrang. Entferne diesen Trigger erst, wenn diese älteren Versionen ausgelaufen sind.
Eingebettete Installationen mit dem Speicher-Job-Treiber behalten ihr
bisheriges Verhalten bei Start und Wiederherstellung.

## Zeitmessung

Strukturierte Logs geben `run.execution_started`, `run.first_response` und
`run.finished` aus. Die Zeitfelder enthalten Dauern in Millisekunden:

| Feld                    | Bedeutung                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| `run.pre_run_wait_ms`   | Ausgangsnachricht bis zum Erstellen des Laufs, einschließlich Lenkung, die hinter früherer Arbeit wartet. |
| `run.queue_wait_ms`     | Erstellen des Laufs bis zum ersten Ausführungsstart.                                                      |
| `run.first_response_ms` | Ausgangsnachricht bis zum ersten gespeicherten sichtbaren Antworttext oder zur ersten Antwortkarte.       |
| `run.total_ms`          | Ausgangsnachricht bis zum Abschluss oder Fehlschlag des Laufs.                                            |
| `run.execution_wall_ms` | Erster Ausführungsstart bis zum Abschluss, einschließlich neuer Versuche und Wartezeiten auf Menschen.    |

Das sind Messungen je Lauf. Mehrere Lenk-Nachrichten können sich einen Lauf teilen.
Seine gewählte Ausgangsnachricht legt den Startpunkt der Zeitmessung fest. Hat ein Lauf keine Ausgangsnachricht,
ist seine Erstellungszeit der Startpunkt. Fehlen Zeitstempel für Start,
Antwort oder Abschluss, fällt die entsprechende Dauer weg, statt Null zu melden.
Nutze `run.trigger` und `run.outcome`, um interaktive, geplante, erfolgreiche und fehlgeschlagene
Arbeit zu unterscheiden. Nutze für Verteilungen der Antwortlatenz den Erste-Antwort-Eintrag jedes Laufs
und für die Gesamtdauer seinen Abschluss-Eintrag. Werte Zeitfelder, die auf verschiedenen
Lebenszyklus-Ereignissen wiederholt vorkommen, nicht als unabhängige Stichproben aus.

Der Zeitstempel der ersten Antwort wird in derselben Transaktion wie ihre Ausgabe gespeichert
und bleibt über Versuche, Neustarts und Fortsetzungen erhalten. Gestreamter Text, Antworten nur am Ende,
Nachrichten-Werkzeuge und Antwortkarten zählen. Denkschritte, Arbeits-Platzhalter,
reiner Aktivitätsfortschritt und versteckte Metadaten zählen nicht. Die Zeitmessung schreibt keine
Nachrichteninhalte und keine neuen personenbezogenen Kennungen in die Logs. Ein Lesefehler im Zeitlog kann
einen bereits gespeicherten Vorgang nicht fehlschlagen lassen.

Das sind serverseitige Messungen der Verfügbarkeit. Sie messen weder die Zustellung übers Netz
noch die Darstellung auf dem Gerät. Zeiten für Zustellung und Darstellung beim Client bräuchten
eine eigene Bestätigung.

Wiederkehrende Timer-Routinen speichern ihren Ursprung dauerhaft und halten einen unberührten offenen
Nachhol-Lauf für dieselbe Routine, denselben Prompt, denselben Thread und dieselbe Modellauswahl. Ein späterer
Takt nutzt diese offene Arbeit wieder und rückt den nächsten geplanten Takt vor. Eine
Wartezeit für einen neuen Versuch am Computer bleibt dabei erhalten. Bereits gestartete Läufe, manuelle Tests, ausdrückliche neue Versuche,
einmalige Zeitpläne und Läufe, die durch Änderungen oder Ereignisse ausgelöst werden, bleiben getrennt. Nicht markierte
ältere Auslösungen bleiben erhalten: Ein geplantes Auslöse-Ereignis allein kann wiederkehrende
Arbeit nicht von einer einmaligen unterscheiden, deren Routine später bearbeitet wurde.
Ein begrenzter Durchgang bricht überflüssige markierte Timer-Zeilen ab, die keine Versuche, Wirkungen,
Ausgaben, Lenkung, Haltepunkte oder aktiven Computer-Besitz haben. Alte Zeilen und
Abschluss-Ereignisse bleiben erhalten. Das Log `routine.coalesced` erfasst die Wiederverwendung ohne
ein weiteres `routine.fired`-Ereignis.
Startet ein Timer-Lauf erstmals mindestens 15 Minuten nach dem letzten bis dahin fälligen Termin
(gezählt ab dem Termin in seiner Markierung), nennt er dem Agenten beide
Zeiten in der Zeitzone der Routine. So kann sich ein Nachholen nach einer Ausfallzeit anpassen, statt
anzunehmen, es sei noch die geplante Zeit. Verspätete Läufe werden nie übersprungen. Die fällige Zeit wird
beim ersten Start im Lauf gespeichert. Eine Fortsetzung nutzt sie also wieder, eine spätere Änderung des Zeitplans
ändert sie nicht, und der Laufverlauf der Routine zeigt sie an ("40 Min. verspätet gestartet").
Bereits gestartete Läufe ohne gespeicherte Verspätung bleiben beim Fortsetzen ohne Kennzeichnung.
Gespeicherte Timer-Läufe und ihre vorgerückten Zeitpläne bleiben erhalten, wenn die Veröffentlichung
fehlschlägt. Die Wiederherstellung repariert die Zustellung für jeden Treiber. Ein Fehler bei der Benachrichtigung macht nie
Arbeit rückgängig, die ein anderer Takt oder Verteiler schon besitzen kann.

In jedem begrenzten Durchgang wird interaktive Arbeit vor geplanter Arbeit und Reaktions-Arbeit durchsucht.
Lehnt die Speicher-Zulassung einen Lauf ab, lässt der Verteiler ihn dauerhaft gespeichert und sucht weiter,
statt in einem Verteiler-Platz zu warten. Die Speicher-Zulassung prüft unabhängig davon den freien
physischen Speicher und den ungenutzten JavaScript-Heap gegen denselben kleinen Puffer für den Start
mit Anhängen. Externe Puffer zählen nicht gegen die Grenze des
JavaScript-Heaps, und die Zahl laufender Läufe setzt keine Grenze für Gleichzeitigkeit.
Benachrichtigungen und die regelmäßige Wiederherstellung öffnen abgeschlossene Bahnen wieder, ohne laufendes
Blättern neu zu starten. Aktive Modell-Streams haben keine neue Zeitgrenze.

`run.admission_wait` und `run.admission_resumed` kennzeichnen eine Kapazitäts-Phase und
ihre Dauer, ohne jeden neuen Versuch zu protokollieren. Unabhängig davon meldet der Worker alle dreißig Sekunden
`run.queue_delayed` als Fehler, wenn ein interaktiver Lauf seit mindestens dreißig Sekunden fällig
und nicht gestartet ist, gemessen ab dem späteren Zeitpunkt von Erstellung und
Weckzeit. Läufe, die auf einen früheren Lauf ihres eigenen Bots an dessen Computer warten, Wartezeiten
für neue Versuche, künftige neue Versuche und geplante Arbeit zählen nicht. Der Fehler enthält
`queue.delayed_runs`, `queue.oldest_wait_ms`, `queue.oldest_run_id` und den Zustand des
meldenden Prozesses: `worker.active_runs`, `db.pool.total`, `db.pool.idle`,
`db.pool.waiting`, `event_loop.delay_max_ms` und `event_loop.delay_p99_ms`.
`run.queue_recovered` markiert die Erholung. Diese Prüfungen blockieren den Start nicht.

Für eine optionale Überwachung mit Axiom alarmiere, wenn die folgende Abfrage in den letzten zwei Minuten
Ereignisse liefert (nutze das in der Installation eingestellte Dataset):

```apl
['YOUR_DATASET']
| where message == "run.queue_delayed"
| summarize delayed = count()
| where delayed > 0
```

Die Anwendung gibt das Signal aus. Das Weiterleiten von Benachrichtigungen gehört in die
Monitor-Konfiguration der Installation. Für den Start von Läufen ist kein gehosteter Überwachungsdienst nötig.
