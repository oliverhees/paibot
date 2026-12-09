<!-- PaiBot: eigene Seite, keine Übersetzung. -->

# Belege für das Aktivitätsprotokoll

## Wofür

PaiBot schreibt schon ein Aktivitätsprotokoll: wer welche folgenreiche Aktion ausgeführt, erlaubt oder abgelehnt hat (siehe [Aktivitätsprotokoll](self-host-audit-log.md)). Die Belege legen von jedem dieser Ereignisse eine Abschrift in eine eigene Kette. Jeder Beleg trägt eine Prüfsumme, die Prüfsumme des Belegs davor und eine Signatur.

Damit kannst du später zeigen, dass die Belege seit ihrer Aufnahme nicht verändert, entfernt oder eingeschoben wurden, sofern du einen Anker außerhalb der Datenbank aufbewahrt hast (siehe Grenzen). Dafür exportierst du die Kette und prüfst die Datei mit einem Befehl, auch auf einem anderen Rechner und ohne Datenbank.

Die Belege sind für Betreiber einer eigenen Installation. Sie sind aus, bis du sie einrichtest. Laufen sie, zeigt das [Aktivitätsprotokoll](#in-der-app) der App, ob die Kette hält.

## So benutzt du es

Alle Befehle laufen im PaiBot-Ordner:

```bash
pnpm --filter @paibot/belege belege <befehl>
```

1. **Schlüssel erzeugen:** `belege schluessel` gibt eine Zeile `BELEGE_SIGNING_KEY=…` aus. Bewahre sie wie ein Passwort auf.
2. **Einrichten:** `belege einrichten` legt in der PaiBot-Datenbank die Tabelle `paibot_belege.belege`, die Sperre und eine eigene Datenbank-Rolle an. Der Befehl braucht `BELEGE_ADMIN_DATABASE_URL` und `BELEGE_DATABASE_URL` (siehe Einstellungen). Er lässt sich gefahrlos wiederholen.
3. **Empfänger starten:** `belege starten` nimmt die Ereignisse an. Er läuft, bis du ihn beendest, und gehört wie die übrigen Dienste in deinen Prozess-Manager.
4. **Weiterleitung einschalten:** Setze beim PaiBot-Server `AUDIT_LOG_WEBHOOK_URL=http://127.0.0.1:4790/belege` und `AUDIT_LOG_WEBHOOK_AUTHORIZATION=Bearer <BELEGE_TOKEN>` und starte ihn neu.
5. **Exportieren:** `belege export /pfad/kette.jsonl` schreibt die ganze Kette in eine Datei und gibt den **Anker** aus. Eine vorhandene Datei wird nicht überschrieben.
6. **Anker aufbewahren:** Lege den Anker außerhalb des Servers ab, zum Beispiel im Passwort-Manager oder in einem Ticket. Nur mit ihm fällt auf, wenn am Ende der Kette Belege fehlen oder die ganze Kette ersetzt wurde.
7. **Prüfen:** `belege pruefen /pfad/kette.jsonl --anker '<anker>'` (oder `--anker anker.json`). `belege anker /pfad/kette.jsonl` prüft die Datei und gibt ihren aktuellen Anker aus.

Ergebnis des Prüfbefehls:

| Exit-Code | Bedeutung                                                      |
| --------- | -------------------------------------------------------------- |
| 0         | Kette gültig                                                   |
| 1         | Kette ungültig; der Befehl nennt den ersten fehlerhaften Beleg |
| 2         | Aufruf, Datei oder Anker fehlerhaft                            |
| 4         | Die Datei enthält Belege einer neueren Fassung; nicht prüfbar  |

## In der App

Öffne **Einstellungen, Organisation**, dann das Menü in der Kopfzeile und **Aktivitätsprotokoll**. Laufen die Belege, zeigt die Seite:

- **Einen Kasten oben.** Grün „Belegkette gültig“ mit der Zeit der letzten Prüfung (und für den Betreiber der Zahl der Belege). Zu „gültig“ gehört immer ein Hinweis: Ohne einen aufbewahrten Anker fällt nicht auf, wenn am Ende der Kette Belege fehlen oder die ganze Kette ersetzt wurde; bewahre den Anker deshalb getrennt vom Server auf. Rot „Belegkette gebrochen bei Beleg N“, wenn ein Beleg nicht mehr passt (verändert, entfernt oder vertauscht); vergleiche dann mit einem älteren Export und deinem Anker. Grau „Belege sind nicht eingerichtet“, wenn die Weiterleitung aus ist, „Noch keine Belege“, solange die Kette leer ist, und „Die Belege sind gerade nicht erreichbar“, wenn der Beleg-Dienst nicht antwortet.
- **Ein Häkchen „Belegt“ an jedem Eintrag,** der einen Beleg hat. Ein Eintrag ohne Häkchen ist keine Warnung: Neue Ereignisse bekommen ihren Beleg ein bis anderthalb Minuten später.
- **Einen Knopf „Belege exportieren“ für den Betreiber.** Er lädt die ganze Kette als Datei herunter und zeigt danach den **Anker**. Kopiere ihn und bewahre ihn getrennt vom Server auf (siehe Grenzen). Den Knopf sieht nur eine Adresse aus `PAIBOT_ADMIN_EMAILS`, weil die Kette die Kennungen aller Organisationen enthält. Box und Häkchen sieht jeder, der das Aktivitätsprotokoll lesen darf; ein Mitglied sieht Häkchen nur an den eigenen Einträgen.

![Einstellungen, Organisation, Aktivitätsprotokoll mit gültiger Belegkette, dem exportierten Anker und Häkchen an den Einträgen](../assets/screenshots/de/audit-receipts-log.webp)

Die App prüft die Kette nicht selbst. Der Beleg-Dienst prüft sie und merkt sich das Ergebnis fünf Minuten lang (`BELEGE_PRUEFABSTAND_SEKUNDEN`); ein veränderter Beleg fällt also innerhalb weniger Minuten auf, nicht sofort. Der Kasten nennt die Zeit der Prüfung. Das Exportieren steht im Aktivitätsprotokoll als `audit_receipts.exported`.

## Einstellungen

| Variable                          | Wofür                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `BELEGE_DATABASE_URL`             | Verbindung des Empfängers, mit eigenem Benutzer und Passwort. Dieser Benutzer darf nur lesen und anhängen.  |
| `BELEGE_ADMIN_DATABASE_URL`       | Nur für `einrichten`: ein Benutzer, der Rollen anlegen darf. Er wird Besitzer der Tabelle.                  |
| `BELEGE_TOKEN`                    | Geheimnis der Weiterleitung, mindestens 32 Zeichen. Gleicher Wert wie in `AUDIT_LOG_WEBHOOK_AUTHORIZATION`. |
| `BELEGE_SIGNING_KEY`              | Signaturschlüssel aus `belege schluessel`.                                                                  |
| `BELEGE_PORT`, `BELEGE_HOST`      | Adresse des Empfängers, Standard `127.0.0.1:4790`.                                                          |
| `BELEGE_PRUEFABSTAND_SEKUNDEN`    | Wie lange der Empfänger das Ergebnis der vollen Prüfung behält, 1 bis 86400 Sekunden. Standard 300.         |
| `AUDIT_LOG_WEBHOOK_URL`           | Schalter beim PaiBot-Server: Ohne diese Variable kommt nichts in die Kette.                                 |
| `AUDIT_LOG_WEBHOOK_AUTHORIZATION` | `Bearer ` und dein `BELEGE_TOKEN`.                                                                          |

Ein Token erzeugst du zum Beispiel mit `openssl rand -hex 32`.

## So funktioniert es

- Der PaiBot-Server schickt neue Ereignisse ein bis anderthalb Minuten nach dem Schreiben an den Empfänger, die ältesten zuerst. Schlägt das fehl, schickt er sie später noch einmal.
- Der Empfänger nimmt nur Aufrufe mit dem richtigen Token an. Mit demselben Token liest der PaiBot-Server den Status, fragt, welche Ereignisse einen Beleg haben, und holt den Export; die App verbindet sich nie selbst mit der Beleg-Datenbank, und den Empfänger findet der PaiBot-Server über `AUDIT_LOG_WEBHOOK_URL`.
- Ein Ereignis, das schon in der Kette steht, ergibt keinen zweiten Beleg.
- In den Beleg kommen nur: Kennung des Ereignisses, Art der Aktion, Ergebnis, Art und Kennung des Akteurs, Art und Kennung des Ziels, Organisation, Zeit und eine Prüfsumme des ganzen Ereignisses. **Nicht** in den Beleg kommen IP-Adressen, Browser-Angaben, E-Mail-Adressen, Namen und Inhalte.
- Der erste Beleg der Kette nennt den öffentlichen Schlüssel. Jeder weitere Beleg nennt die Prüfsumme seines Vorgängers und ist mit dem Schlüssel signiert.
- Die Datenbank verhindert jedes Ändern, Löschen und Leeren der Tabelle, solange der Besitzer die Sperre nicht abschaltet. Die Rolle des Empfängers darf nur lesen und anhängen. `belege einrichten` übernimmt einen schon bestehenden Benutzer nur, wenn es ihn selbst angelegt hat und er keine Mitgliedschaften, eigenen Objekte oder fremden Rechte hat.
- Belege werden nicht automatisch gelöscht.

## Grenzen

- Die Kette zeigt, ob Belege **nach ihrer Aufnahme** verändert, entfernt oder eingeschoben wurden. Sie zeigt nicht, ob PaiBot jede Aktion gemeldet hat: Was das Aktivitätsprotokoll nicht aufzeichnet (zum Beispiel reine Lese-Aufrufe), steht auch nicht in der Kette.
- Ein Ereignis kommt erst ein bis anderthalb Minuten nach der Aktion in die Kette, bei Störungen später. Wer in dieser Zeit Schreibrechte auf das Aktivitätsprotokoll hat, kann das Ereignis vorher ändern.
- Ohne aufbewahrten Anker fällt nicht auf, wenn Belege am Ende fehlen oder jemand mit Zugriff auf den Schlüssel die ganze Kette neu geschrieben hat.
- Wer den Signaturschlüssel hat, kann alle Belege nach der Stelle des letzten Ankers neu schreiben. Die Prüfung mit diesem Anker meldet dann trotzdem „gültig“. Bewahre deshalb regelmäßig neue Anker auf und den Schlüssel getrennt von der Datenbank.
- Läuft der Empfänger länger nicht als die Aufbewahrungsfrist des Aktivitätsprotokolls (`AUDIT_EVENT_RETENTION_DAYS`, Standard 365 Tage), löscht PaiBot Ereignisse, bevor sie ankommen. Die Aufbewahrung beachtet den Stand der Weiterleitung nicht. Überwache das Server-Log auf `audit.event.forward_failed`.
- Wer in die Tabelle `audit_event_forwardings` schreiben darf, kann den Stand der Weiterleitung vorstellen und so Ereignisse überspringen.
- Mit `BELEGE_HOST` auf einer anderen Adresse als `127.0.0.1` geht das Bearer-Token unverschlüsselt über das Netz. Stelle `https` davor oder lass den Empfänger auf `127.0.0.1`.
- Wer die Datenbank als Superuser oder Besitzer der Tabelle bedient, kann die Sperre abschalten oder die Tabelle entfernen. Die Prüfung mit dem Anker zeigt das danach, verhindert es aber nicht.
- Es gibt einen Schlüssel je Kette. Ein Schlüsselwechsel ist noch nicht möglich; der Empfänger startet nicht mit einem anderen Schlüssel.
- Die Weiterleitung hat nur ein Ziel. Wenn du das Aktivitätsprotokoll schon an ein SIEM schickst, geht nicht beides zugleich.
- Ohne `https` nimmt der PaiBot-Server nur `localhost` als Ziel an. Läuft der Empfänger in einem anderen Container, braucht er eine `https`-Adresse.
- Die rechtliche Bewertung (zum Beispiel Aufbewahrung und Datenschutz) ist nicht geprüft.

## Fehlerbehebung

| Meldung oder Zeichen                                     | Ursache und Lösung                                                                                                                                                                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `… ist nicht gesetzt` beim Start                         | Die genannte Variable fehlt.                                                                                                                                                                                                            |
| `BELEGE_SIGNING_KEY passt nicht zur Kette`               | Der eingestellte Schlüssel ist nicht der, mit dem die Kette begann. Den ursprünglichen Schlüssel wieder eintragen.                                                                                                                      |
| Im Server-Log `audit.event.forward_failed`, `status 401` | `AUDIT_LOG_WEBHOOK_AUTHORIZATION` ist nicht genau `Bearer ` plus `BELEGE_TOKEN`.                                                                                                                                                        |
| `status 409` im Server-Log                               | Eine bekannte Ereignis-Kennung kam mit anderem Inhalt. Im Empfänger-Log steht `belege.abweichend`. Nichts wurde angehängt; geh der Ursache nach.                                                                                        |
| `status 400` im Server-Log                               | Ein Ereignis hat eine unerwartete Form, oft nach einem Update. Nichts geht verloren, der Server schickt es erneut. Melde es.                                                                                                            |
| Server-Log nennt `TypeError` oder `ECONNREFUSED`         | Der Empfänger läuft nicht oder unter einer anderen Adresse.                                                                                                                                                                             |
| `einrichten`: anderer Benutzer nötig                     | `BELEGE_DATABASE_URL` und `BELEGE_ADMIN_DATABASE_URL` brauchen verschiedene Benutzer.                                                                                                                                                   |
| `Kette ungültig ab Beleg N`                              | Ab Beleg N stimmt Inhalt, Signatur oder Verkettung nicht. Mit einem älteren Export und dem Anker vergleichen.                                                                                                                           |
| Kasten „Die Belege sind gerade nicht erreichbar“         | Der Empfänger läuft nicht, läuft unter einer anderen Adresse als `AUDIT_LOG_WEBHOOK_URL`, oder `AUDIT_LOG_WEBHOOK_AUTHORIZATION` ist nicht genau `Bearer ` plus `BELEGE_TOKEN`. Im Server-Protokoll steht `audit.receipts.unreachable`. |
