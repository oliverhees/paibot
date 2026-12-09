<!-- Übersetzt aus docs/self-host-phone-calls.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Telefonanrufe

[English](../self-host-phone-calls.md)

Ein Bot kann für seine Nutzerin oder seinen Nutzer bei einer Firma anrufen, zum Beispiel bei der Support-Hotline einer Bank, und das Gespräch selbst führen. Er navigiert durch das Telefonmenü, wartet in der Warteschleife, spricht mit der Person, die abhebt, und berichtet danach. Jeder Anruf braucht die Freigabe des Nutzers, jedes Mal neu. Der Anruf erscheint im Thread als Live-Karte mit Status und Transkript. Während der Anruf läuft, kann der Nutzer über die Karte der KI im Gespräch schreiben, zum Beispiel um ihre Rückfragen zu beantworten. Wenn der Anruf endet, liest der Bot das Ergebnis und macht im Thread weiter.

Der Bot beginnt jeden Anruf mit dem Hinweis, dass er ein KI-Assistent ist, der im Auftrag des Nutzers anruft, und dass das Gespräch transkribiert wird. Er gibt nur die Fakten weiter, die der Nutzer freigegeben hat.

Das Gespräch nutzt die eigene Sprachverbindung des Nutzers. Sie muss Sprache in Echtzeit unterstützen (zuerst OpenAI). Wer die Nummer des Nutzers anruft, hört eine kurze Ansage, danach wird aufgelegt.

## Ein Deployment einrichten

Setze dieselbe Telefonie-Konfiguration für die API und den Worker.

| Einstellung                  | Wert                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `TELEPHONY_PROVIDER`         | `twilio` für Twilio. Leer lassen, um Telefonanrufe auszuschalten.                      |
| `TELEPHONY_ACCOUNT_ID`       | Twilio Account SID (`AC...`).                                                          |
| `TELEPHONY_API_KEY`          | Twilio API Key SID (`SK...`).                                                          |
| `TELEPHONY_API_SECRET`       | Das Secret dieses API-Schlüssels.                                                      |
| `TELEPHONY_WEBHOOK_SECRET`   | Der Auth Token des Kontos. PaiBot prüft damit die Signaturen von Twilio.               |
| `TELEPHONY_SPACE_IDS`        | `*` für alle Spaces oder eine Liste von Space-IDs. Leer lassen für keinen Zugriff.     |
| `TELEPHONY_MAX_NUMBERS`      | Wie viele Nummern das Deployment höchstens gleichzeitig besitzen darf. Standard: `50`. |
| `TELEPHONY_DAILY_CALLS`      | Wie viele Anrufe jeder Nutzer in beliebigen 24 Stunden führen darf. Standard: `10`.    |
| `TELEPHONY_MAX_CALL_MINUTES` | Wie lange ein Anruf höchstens dauern darf. Standard: `60`.                             |

Trenne Space-IDs mit Kommas. Der Zugriff für die ganze App gilt auch für Spaces, die erst nach dem Deployment angelegt werden.

Twilio muss die API über eine öffentliche HTTPS- und WSS-Adresse erreichen: die öffentliche Adresse der API oder, falls gesetzt, die öffentliche Eingangsadresse (siehe [Webhooks in einem privaten Netzwerk](./self-host-webhooks.md)). PaiBot gibt Twilio diese Routen selbst mit, in der Twilio-Konsole musst du dafür also nichts einstellen:

| Route                           | Wofür                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------- |
| `POST /api/phone-calls/events`  | Statusmeldungen zum Anruf. Wird abgelehnt, wenn die Twilio-Signatur nicht stimmt. |
| `POST /api/phone-calls/inbound` | Nimmt Anrufe auf die Nummern des Deployments an.                                  |
| `WS /api/phone-calls/media`     | Der Ton des Anrufs. Jeder Anruf hat sein eigenes geheimes Token.                  |

### Twilio einrichten

1. Lege ein Twilio-Konto an und stelle es auf ein bezahltes Konto um. Mit einem Testkonto kannst du nur Nummern anrufen, die du bestätigt hast.
2. Kopiere Account SID und Auth Token aus der Konsole.
3. Erstelle einen Standard-API-Schlüssel und kopiere seine SID und sein Secret.
4. Erlaube unter „Voice geographic permissions“ nur die USA und Kanada. Das ist die Absicherung des Betreibers gegen Anrufe in teure Länder, egal was PaiBot erlaubt.

PaiBot kauft jedem Nutzer eine eigene US-Nummer, sobald sein erster Anruf freigegeben wird. Das Konto des Betreibers bezahlt sie: etwa 1,15 US-Dollar im Monat je Nummer, dazu die Minutenpreise von Twilio für die Anrufe. Gib Nummern, die du nicht mehr brauchst, in der Twilio-Konsole wieder frei. <!-- not verified: aktuelle Twilio-Preise und die Bezeichnungen in der Konsole; auf den Seiten von Twilio prüfen -->

## Grenzen

- Das Deployment besitzt höchstens `TELEPHONY_MAX_NUMBERS` Nummern. Ist das erreicht, können Nutzer ohne eigene Nummer keine Anrufe führen.
- Jeder Nutzer kann in beliebigen 24 Stunden `TELEPHONY_DAILY_CALLS` Anrufe führen.
- Twilio beendet jeden Anruf nach `TELEPHONY_MAX_CALL_MINUTES`, auch wenn PaiBot schon aufgehört hat.

Läuft ein Anruf, während ein API-Prozess neu startet, geht er an einen anderen API-Prozess über. Gibt es nur einen API-Prozess, beendet ein Neustart jeden laufenden Anruf.

Diese Grenzen schützen vor einem außer Kontrolle geratenen Bot, nicht vor einem Nutzer, der sie bewusst umgehen will: Wenn er einen Chat löscht, werden auch dessen Anrufe gelöscht und zählen nicht mehr zum Tageslimit. Für eine feste Obergrenze der Kosten setze in deinem Twilio-Konto Nutzungs-Trigger oder ein Guthabenlimit.

## Datenschutz

PaiBot nimmt den Ton der Anrufe nicht auf. Der Ton läuft während des Anrufs durch die API zur Sprachverbindung des Nutzers. Das Transkript wird beim Anruf gespeichert und im Thread angezeigt. Der Bot liest es, wenn der Anruf endet.

## Testen, ohne einen echten Anruf zu führen

Setze in einem Entwicklungsprozess `TELEPHONY_PROVIDER=emulator`. Der Emulator kauft Nummern und nimmt Anrufe im Speicher an und nutzt dasselbe Format für den Medien-Socket wie Twilio, sodass Tests beide Seiten eines Anrufs spielen können. Er öffnet keinen eigenen Medien-Socket, deshalb spricht kein Anruf-Agent, solange kein Test einen verbindet. Bei `NODE_ENV=production` startet er nicht.
