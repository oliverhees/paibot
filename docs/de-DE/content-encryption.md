<!-- Übersetzt aus docs/content-encryption.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Verschlüsselung der Inhalte im Ruhezustand

[English](../content-encryption.md)

PaiBot verschlüsselt Inhalte der Nutzer, bevor sie PostgreSQL oder das Artefakt-Verzeichnis
erreichen. Ein kopierter Datenbank-Dump, ein Backup oder eine Festplatte verrät sie deshalb nicht.

## Was verschlüsselt wird

| Daten                                                                                                                                                                                                                                                                              | Wo                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Chat-Nachrichten                                                                                                                                                                                                                                                                   | `messages.blocks`, `messages.replyQuotes`                                     |
| Thread-Ereignisse (sie wiederholen Nachrichteninhalte)                                                                                                                                                                                                                             | `events.payload`                                                              |
| Verdichtete Zusammenfassungen des Verlaufs                                                                                                                                                                                                                                         | `threads.historyCompactionSummary`                                            |
| Der Text, der jeden Lauf startet, auch Antworten auf Fragen eines Bots                                                                                                                                                                                                             | `tasks.prompt`                                                                |
| Text einer Direktnachricht, deren Dateien noch herunterladen, in ihrem Backup-Job                                                                                                                                                                                                  | `graphile_worker.jobs` (`payload.text`)                                       |
| Gedächtnis-Dokumente und ihre Revisionen                                                                                                                                                                                                                                           | `memory_documents.content`, `memory_revisions.content`                        |
| Was ein Leser an den Bedienelementen einer Seite eingestellt hat (Häkchen, Notizen, Antworten)                                                                                                                                                                                     | `page_reader_states.values`                                                   |
| Hochgeladene und erzeugte Dateien sowie Bilder auf Seiten                                                                                                                                                                                                                          | `DATA_DIR/artifacts/<space>/<file>`                                           |
| Home-Verzeichnisse der Bot-Computer im [Objektspeicher](./self-host-storage.md#home-verzeichnisse-der-bots-im-objektspeicher) (immer, egal was `CONTENT_ENCRYPTION` sagt)                                                                                                          | `homes/<id>/<revision>` im Bucket                                             |
| Tresor-Einträge (Logins, Karten, Kontakte, API-Zugangsdaten und Befehlsvariablen), die `migrate` verschoben hat, und spätere Speicherungen im selben Tresor, solange die Verschlüsselung an ist und `SECRET_STORE` auf dem Standard steht ([Tresor-Einträge](#so-funktioniert-es)) | `vault_credentials.ciphertext`                                                |
| Andere Zugangsdaten und noch nicht verschobene Tresor-Einträge (Verfahren unverändert)                                                                                                                                                                                             | `secrets`, `bot_secrets`, `integration_provider_configs`, `vault_credentials` |

Noch nicht verschlüsselt, als Nächstes geplant: Nachrichten externer Gespräche, Texte ausgehender
Nachrichten, Steuernachrichten, Ticket-Kommentare, Agent-Skills, beigebrachte Skill-Abläufe und
Aufzeichnungen sowie der Verlauf der Bot-Anweisungen. Namen und andere Metadaten bleiben Klartext:
Namen von Bots, Gruppen, Dateien und Threads, Prompts von Routinen, Pfade im Gedächtnis, Zeitstempel,
IDs, Blockarten und Status.

## Ausschalten

`CONTENT_ENCRYPTION=off` speichert neue Inhalte und Dateien im Klartext. `on` (Standard bei
Server-Installationen) verschlüsselt sie. In beiden Modi werden vorhandene Chiffretexte beim Lesen
entschlüsselt, und die Suche findet Klartext-, verschlüsselte und gemischte Zeilen. Eine Nachricht,
die im ausgeschalteten Zustand neu geschrieben wird, verliert ihre Such-Tokens. So passt sie zu ihrem
neuen Text. `content-encryption decrypt` wandelt um, was noch verschlüsselt ist.
`content-encryption migrate` verschlüsselt alles, nachdem du wieder eingeschaltet hast (`migrate`,
`rotate` und `reencrypt` verschlüsseln immer, egal wie die Einstellung steht). Standards und Befehle
stehen bei [Selbst hosten](./self-host-storage.md#inhaltsverschlüsselung).

`content-encryption export [--space <id>] [--thread <id>] [--bot <id>] [--output <file>]` schreibt
entschlüsselte Threads (mit Zusammenfassung), Nachrichten, Gedächtnis-Dokumente und Revisionen als
JSON-Zeilen nach stdout oder in eine neue Datei, die nur der Eigentümer lesen darf. Der Befehl liest
nur und arbeitet über alle Spaces.

## So funktioniert es

- **Umschlag-Verschlüsselung.** Jeder Space hat einen zufälligen 256-Bit-Datenschlüssel. Er liegt in
  `space_keys`, mit einem Hauptschlüssel umhüllt (AES-256-GCM). Neue Inhalte nutzen die neueste
  Schlüsselversion des Space. Jede Version entschlüsselt weiter.
- **Hauptschlüssel.** Der Standard-Schlüsselanbieter liest sie aus der Umgebung.
  `ENCRYPTION_MASTER_KEYS="k2:<key>,k1:<key>"` listet sie auf, der aktive zuerst. Jeder Schlüssel hat
  32 Bytes, als 64 Hex-Zeichen oder Base64 (`openssl rand -hex 32`). Ohne diese Variable wird ein aus
  `ENCRYPTION_KEY` abgeleiteter Hauptschlüssel (ID `env`) genutzt. Der abgeleitete Schlüssel bleibt
  zum Auspacken immer verfügbar. Vorhandene Schlüssel funktionieren also weiter, wenn du eigene
  hinzufügst.
- **Chiffretext.** `rkz1:<space key id>:<base64url(iv | ciphertext | tag)>`, AES-256-GCM mit frischem
  IV je Wert. Die authentifizierten Daten binden Tabelle, Spalte, Zeilen-ID und Space. Ein Wert, der
  in eine andere Zeile, Spalte oder einen anderen Space kopiert wird, lässt sich deshalb nicht
  entschlüsseln, statt am falschen Ort zu erscheinen.
- **JSON-Spalten.** Jeder Nachrichtenblock (und jede Ereignis-Payload) wird als
  `{ ...queryable scalars, "$sealed": "rkz1:…" }` gespeichert. Die versiegelte Kopie ist das
  vollständige Original und die einzige, die gelesen wird. Daneben bleiben nur die Einzelwerte, nach
  denen Abfragen filtern: beim Block `kind`, `status`, `channelId`, `serverId` und `artifactId`, bei
  der Payload `messageId`, `notice`, `state`, `updatedAt` und `streaming`.
- **Artefakte.** Ein Header nennt den Schlüssel, dann folgen AES-GCM-Segmente zu 64 KiB. Die Nonces
  zählen die Segmente. Jedes Segment authentifiziert den Header, den Space, die Datei-ID und ob es das
  letzte ist. Abschneiden, Umordnen und Zusammenstückeln schlagen deshalb fehl. Dateien werden als
  Streams ver- und entschlüsselt.
- **Datenzugriff.** `createDb` liefert eine Prisma-Client-Erweiterung, die für die Spalten oben beim
  Schreiben verschlüsselt und beim Lesen entschlüsselt, auch bei verschachteltem `include`/`select`.
  Verschachtelte Schreibvorgänge in diese Modelle werden abgelehnt. So gelangen Inhalte nicht auf
  einem Weg in die Datenbank, der die Verschlüsselung umgeht. Lesevorgänge mit rohem SQL nutzen
  `contentEncryptionOf(prisma).openRows`.
- **Tresor-Einträge.** Jeder Tresor hat einen eigenen Schlüssel in `space_keys`: `user:<member id>`
  für den Kontotresor eines Mitglieds, `vault:<space id>` für den eigenen Tresor eines Space. Die
  authentifizierten Daten binden Tabelle, Spalte, Zeilen-ID, Mitglied und Tresor. Ein Wert, der in
  einen anderen Eintrag, zu einem anderen Mitglied oder in einen anderen Tresor kopiert wird, lässt
  sich nicht entschlüsseln. Nur `migrate` legt den Schlüssel eines Tresors an. Bis dahin speichert der
  Tresor im Format, das mit `ENCRYPTION_KEY` versiegelt ist und frühere Versionen lesen. Danach
  speichert er mit dem Schlüssel, solange `CONTENT_ENCRYPTION` an ist und `SECRET_STORE` auf dem
  Standard steht (mit [Infisical](./infisical-secrets.md) bleiben sie in Infisical). Mit Infisical
  verschiebt `migrate` auch Einträge, die noch lokal liegen, auf ihre Tresor-Schlüssel. Führe vorher
  `secrets:infisical` aus, wenn sie stattdessen nach Infisical sollen. `migrate` verschiebt Einträge
  unabhängig von `CONTENT_ENCRYPTION`. Wird die Verschlüsselung später ausgeschaltet, bleiben sie unter
  dem Schlüssel, bis sie neu gespeichert werden oder `decrypt` läuft. Beide Formate werden immer
  gelesen. Löschst du ein Mitglied oder einen Space, wird sein Tresor-Schlüssel mit seinen
  Tresor-Einträgen gelöscht.
- **Toleranz beim Ausrollen.** Zeilen und Dateien, die vor der Verschlüsselung geschrieben wurden,
  werden unverändert gelesen. Die Anwendung kann also laufen, während `migrate` sie abarbeitet.

### Suche

Die Volltextsuche von Postgres kann keinen Chiffretext lesen. Nachrichten tragen deshalb ein
Integer-Array `searchTokens` mit GIN-Index. Darin stehen HMACs mit Schlüssel (je Space) jedes
normalisierten Worts im Gesprächstext, dazu Wort-Präfixe mit 2 bis 10 Zeichen aus jeder Zeichenkette
der Nachricht. Chat-Schreibvorgänge indizieren zusätzlich benachbarte Buchstaben oder Ziffern, wenn
mindestens eines der beiden Zeichen ein Han-Zeichen ist. Die Space-Suche sucht diese Paare und
Wort-Präfixe, entschlüsselt dann die Kandidaten und prüft die wörtliche Anfrage. So findet man zum
Beispiel `今晚部署API服务` mit `部署`, `部署API` oder `署A`. Vorhandene verschlüsselte Nachrichten
behalten ihre ursprüngliche Präfix-Abdeckung. Die Verlaufssuche des Agents nutzt ganze Wörter, und
E-Mail behält ihren Präfix-Index. Klartext-Zeilen nutzen die bestehenden Volltext- und
Teilstring-Bedingungen.

Abwägungen:

- Wer die Datenbank hat, aber nicht die Schlüssel, sieht, welche verschlüsselten Nachrichten im
  selben Space ein Wort, ein Präfix oder ein Han-Paar teilen und wie oft Tokens wiederkehren. Die
  Tokens verraten keinen Text direkt. Eine Häufigkeitsanalyse kann aber häufige erraten, besonders
  Han-Paare, die aus einer kleinen, bekannten Menge stammen.
- Verschlüsselte Wörter ohne Han-Zeichen nutzen weiter die Präfix-Suche. Anfragen ohne indizierbare
  Begriffe durchsuchen die 200 neuesten Nachrichten.
- Chat-Schreibvorgänge fügen je Nachricht höchstens 512 verschiedene Paar-Tokens hinzu. Eine Anfrage,
  deren Paare erst nach dieser Grenze vorkommen, kann die Zeile über ihr ursprüngliches Präfix
  erreichen, verfehlt sie sonst aber vielleicht.
- Tokens haben 32 Bit. Unverwandte Wörter kollidieren deshalb gelegentlich. Solche Kandidaten fallen
  nach dem Entschlüsseln weg.
- Für Direkt- und Gruppennachrichten nimmt die Space-Suche bis zu 500 Präfix-Kandidaten und, bei
  Anfragen mit Han-Paaren, bis zu 500 Paar-Kandidaten. Sie kombiniert die gewählten IDs und prüft sie
  von neu nach alt. Häufige Paare können ihre Kandidatenmenge füllen, bevor ältere Nachrichten
  drankommen. Die Verlaufssuche des Agents hat ihre eigene Seitenaufteilung mit Cursor.

## Bedrohungsmodell

Schützt gegen:

- einen gestohlenen oder geleakten Datenbank-Dump, ein Replikat, ein Backup oder ein Festplattenabbild
  ohne die Hauptschlüssel;
- eine gestohlene Kopie des Artefakt-Verzeichnisses ohne die Hauptschlüssel;
- jemanden mit Schreibzugriff auf die Datenbank, der Chiffretext zwischen Zeilen, Spalten oder Spaces
  verschiebt: Der verschobene Wert lässt sich nicht entschlüsseln;
- gelöschte Spaces und Mitglieder. Das Löschen eines Space löscht seine Schlüssel, auch den seines
  eigenen Tresors. Das Löschen eines Mitglieds löscht den Schlüssel seines Kontotresors
  (Datenbank-Trigger). Verbleibender Chiffretext lässt sich deshalb mit der aktiven Schlüsseltabelle
  nicht mehr öffnen, sobald gecachte Schlüssel abgelaufen sind. Ältere Kopien umhüllter Schlüssel in
  Backups, im WAL oder in nicht bereinigten Seiten werden dadurch nicht gelöscht. Ein aufbewahrter
  Hauptschlüssel kann diese Kopien noch öffnen. Einträge im eigenen Tresor eines Space von einem
  Mitglied, das gelöscht wird, austritt oder entfernt wird, bleiben unter dem Tresor-Schlüssel des
  Space, bis der Space gelöscht wird. Tresor-Einträge, die noch im Format von `ENCRYPTION_KEY` liegen,
  und Kopien von vor dem Verschieben durch `migrate` werden stattdessen mit diesem Schlüssel gelesen.

Schützt nicht gegen:

- eine kompromittierte laufende API oder einen Worker. Der Prozess hält die Hauptschlüssel und cacht
  ausgepackte Space-Schlüssel. Wer ihn kontrolliert, kann alles entschlüsseln, was er lesen kann.
- jemanden, der die Datenbank und die Hauptschlüssel hat. Beim Standard-Anbieter liegen die
  Hauptschlüssel in derselben Umgebung wie `DATABASE_URL`. Halte Backups und Geheimnisse der Umgebung
  getrennt oder lege die Hauptschlüssel in einen Schlüsselverwaltungsdienst (siehe unten).
- Backups, WAL oder alte Seiten, die umhüllte Schlüssel von vor dem Löschen eines Space oder
  Mitglieds oder vor der Rotation eines Hauptschlüssels enthalten. Der zugehörige Hauptschlüssel packt
  sie noch aus. Setze einen alten Hauptschlüssel erst außer Dienst, wenn jedes damit erstellte Backup
  abgelaufen ist.
- Metadaten: Namen, IDs, Zeitstempel, Größen, Blockarten und die oben beschriebenen Muster der
  Such-Tokens.

## Ausrollen

1. **Zuerst sichern.** Erstelle ein PostgreSQL-Backup und eine Kopie von `DATA_DIR`. Bewahre
   `ENCRYPTION_KEY` (und `ENCRYPTION_MASTER_KEYS`, falls gesetzt) getrennt davon auf. Verschlüsselte
   Inhalte sind ohne sie unlesbar: Wer die Schlüssel verliert, verliert die Inhalte.
2. Setze optional `ENCRYPTION_MASTER_KEYS` auf API und Worker. Dann ist der Hauptschlüssel unabhängig
   von `ENCRYPTION_KEY`.
3. Rolle aus. Migrationen legen `space_keys` und den Suchindex an. Neue Inhalte werden ab der ersten
   Anfrage verschlüsselt.
4. Sobald die vorherige Version gestoppt ist (ihr Worker läuft, bis seine Jobs fertig sind),
   verschlüsselst du die vorhandenen Inhalte und prüfst, dass nichts übrig ist. Tresor-Einträge
   wechseln erst hier auf ihre Schlüssel, denn die vorherige Version kann sie danach nicht mehr lesen:

   ```bash
   pnpm --filter @paibot/api content-encryption migrate --dry-run
   pnpm --filter @paibot/api content-encryption migrate
   pnpm --filter @paibot/api content-encryption status
   ```

   `migrate` arbeitet in Stapeln, sperrt jeden Stapel beim Umschreiben und lässt sich unterbrechen
   und erneut starten. Es hebt auch Zugangsdaten im Format vor v2 (ohne Bindung an den Datensatz) auf
   das aktuelle Format. Tresor-Einträge verschiebt es auf die Schlüssel oben, jeweils mit
   Compare-and-Set. Der alte Wert bleibt, bis der neue geschrieben und geprüft ist. Einen Eintrag, den
   es nicht lesen kann, lässt es, wie er war, und meldet ihn als fehlgeschlagen, mit dem Schritt, der
   fehlschlug, und der Art des Fehlers (nie mit seinem Wert oder einem Schlüssel). `--dry-run` liest
   jeden Eintrag, legt aber keinen Schlüssel an. Ein Tresor-Schlüssel entsteht nur, solange sein
   Mitglied oder Space existiert. Ein Löschen während `migrate` hinterlässt also keinen Schlüssel, und
   die mitgelöschten Einträge zählen als gleichzeitig geändert, nicht als fehlgeschlagen. Führe es
   dort aus, wo `DATA_DIR` eingebunden ist, damit auch Artefakte verschlüsselt werden.

   Die Zeile `vault_credentials` von `status` zählt jeden Tresor-Eintrag, der noch nicht unter einem
   Tresor-Schlüssel liegt, außer Einträgen in Infisical. Die Zahl erreicht nicht immer null. Sie
   enthält:
   - Einträge, die gespeichert wurden, während `migrate` lief. Sie können das ältere Format behalten;
   - Tresore, die erst nach `migrate` zum ersten Mal genutzt wurden, etwa der eines neuen Mitglieds;
   - Einträge, die mit `CONTENT_ENCRYPTION=off` gespeichert wurden;
   - Einträge, die `migrate` als fehlgeschlagen gemeldet hat. Sie bleiben gezählt, bis sie repariert
     oder gelöscht sind.

   Führe `migrate` so lange erneut aus, bis seine Zeile `vault items:` 0 umgeschrieben und 0
   gleichzeitig geändert meldet. Dann hörst du auf. Was `status` dann noch zählt, sind die Einträge im
   älteren Format, die dieser Lauf als fehlgeschlagen gemeldet hat. Die Zahl wächst wieder, wenn neue
   Tresore zum ersten Mal genutzt werden und wenn Einträge bei ausgeschalteter Verschlüsselung
   gespeichert werden. Das nächste `migrate` verschiebt sie.

Für den Rückweg zu einer früheren Version setzt du `CONTENT_ENCRYPTION=off` auf API und Worker (damit
neue Tresor-Speicherungen wieder das Format von `ENCRYPTION_KEY` nutzen) und führst dann
`content-encryption decrypt` aus. Es schreibt Inhalte und Tresor-Einträge zurück in die Formate, die
ältere Versionen lesen. Versionen vor der Inhaltsverschlüsselung können keinen Chiffretext lesen, und
Versionen vor dieser können keine Tresor-Einträge unter einem Tresor-Schlüssel lesen. Ein Eintrag,
der während des Laufs bearbeitet wird, kann seinen Tresor-Schlüssel behalten. Führe den Befehl
deshalb erneut aus, bis er keine gleichzeitig geänderten mehr meldet. Nach dem Rückweg zu einer
Version mit Inhaltsverschlüsselung schaltest du `CONTENT_ENCRYPTION` dort wieder ein und führst ihr
`migrate` aus, um die Inhalte wieder zu verschlüsseln. Tresor-Einträge bleiben in dieser Version im
Format von `ENCRYPTION_KEY`. Tresor-Schlüssel bleiben nach `decrypt` erhalten. Wenn du diese Version
später wieder ausrollst, lässt du `CONTENT_ENCRYPTION=off`, bis die vorherige Version gestoppt ist.
Dann schaltest du es ein und führst `migrate` aus.

## Rotation

Den Hauptschlüssel rotieren:

1. Erzeuge einen Schlüssel und setze ihn an den Anfang:
   `ENCRYPTION_MASTER_KEYS="k2:<new>,k1:<old>"` (lass `k1` weg, wenn du nie einen gesetzt hast. Der
   abgeleitete Schlüssel `env` bleibt verfügbar).
2. Rolle API und Worker mit dem neuen Wert aus.
3. `pnpm --filter @paibot/api content-encryption rotate` umhüllt jeden Space-Schlüssel neu unter
   `k2`. Jede neue Hülle wird geprüft, bevor sie die alte ersetzt.
4. `status` sollte Space-Schlüssel nur unter `k2` auflisten. Entferne `k1`, sobald die Backups
   abgelaufen sind, die davon abhängen.

Rotiere auch die Datenschlüssel (zum Beispiel, wenn ein Schlüssel offengelegt sein könnte):
`content-encryption rotate --reencrypt` fügt jedem Space und jedem Tresor-Schlüssel (der Mitglieder
und der eigenen Tresore der Spaces) eine neue Schlüsselversion hinzu. Nachrichten, Ereignisse,
Gedächtnis, Zusammenfassungen, Artefakte und Tresor-Einträge werden darunter neu verschlüsselt. Nur
Tresor-Einträge, die schon unter einem Tresor-Schlüssel liegen, wechseln, und zwar so, wie `migrate`
sie verschiebt: Eine Speicherung in der Zwischenzeit gewinnt, der Eintrag behält sein Datum, und ein
Eintrag, der sich nicht öffnen lässt, bleibt, wie er war, und wird mit Grund gemeldet. Einträge, die
noch im Format von `ENCRYPTION_KEY` liegen, bleiben unverändert und werden als `not under a vault key
(run migrate)` gezählt. Keiner der beiden Befehle legt den ersten Schlüssel eines Tresors an. Ein
Tresor-Schlüssel, dessen Mitglied oder Space während des Laufs gelöscht wird, wird übersprungen und
als `owner gone` gezählt. Ein Tresor-Schlüssel, der keine neue Version bekommen kann, wird mit Grund
gemeldet. Die anderen Schlüssel rotieren trotzdem, Einträge werden trotzdem verschoben, und der
Befehl endet am Schluss mit einem Fehler. Ältere Versionen entschlüsseln weiter, bis nichts sie mehr
nutzt. `migrate` und `reencrypt` lesen die neueste Schlüsselversion jedes Tresors aus der Datenbank,
nicht aus dem Speicher. So verschieben sie Einträge auf eine Version, die ein anderer Prozess gerade
hinzugefügt hat.

Die Rotation ist nicht fertig, wenn `rotate --reencrypt` endet. Jeder API- und Worker-Prozess hält die
gelesenen Schlüsselversionen bis zu zehn Minuten im Speicher (der Standard-`ttlMs` von
`ContentKeyRing` in `packages/db/src/encryption/content-keys.ts`). So lange nach einer Rotation kann
er neue Inhalte und neue Tresor-Speicherungen noch mit der vorherigen Version versiegeln. Diese
bleiben bis zum nächsten `reencrypt` unter dieser Version. Ein unterbrochener Lauf lässt ebenfalls
Einträge unter der vorherigen Version. Nach einer möglichen Offenlegung eines Schlüssels:

1. Führe `content-encryption rotate --reencrypt` aus.
2. Warte zehn Minuten oder starte jeden API- und Worker-Prozess neu.
3. Führe `content-encryption reencrypt` aus. Es rotiert keine Schlüssel.
4. Führe `content-encryption status` aus. Die Zeile `vault items under an older vault key version`
   sollte 0 zeigen. Sonst wiederhole Schritt 2 und 3. Sie zählt nur Tresor-Einträge, keine Inhalte
   von Spaces und keine beschädigten Einträge. Beschädigt sind versiegelte Werte, die keinen
   Schlüssel nennen, einen Schlüssel, den es nicht mehr gibt, oder den Schlüssel eines anderen
   Tresors. Diese kann kein Befehl verschieben. `status` listet sie in einer eigenen Zeile, und jeder
   Befehl meldet jeden davon als fehlgeschlagen.

## Externe Schlüsselverwaltung

`MASTER_KEY_PROVIDER=aws-kms` umhüllt Space-Schlüssel mit einem AWS-KMS-Schlüssel statt mit
Hauptschlüsseln, die API und Worker halten. Der Schlüssel verlässt KMS nie. Ein Prozess braucht KMS
jedes Mal, wenn er einen Space-Schlüssel lädt (bis zu zehn Minuten gecacht). Eine Kopie von Datenbank
und Umgebung lässt sich also nicht mehr entschlüsseln, sobald dieser Zugriff entzogen ist. Setze auf
API und Worker:

```dotenv
MASTER_KEY_PROVIDER=aws-kms
AWS_KMS_KEY_ARN=arn:aws:kms:<region>:<account>:key/<key id>
AWS_KMS_ACCESS_KEY_ID=replace-with-access-key-id
AWS_KMS_SECRET_ACCESS_KEY=replace-with-secret-access-key
```

Nutze einen symmetrischen Schlüssel und seine Schlüssel-ARN, keinen Alias. Erlaube den Zugangsdaten
nur `kms:Encrypt` und `kms:Decrypt` auf diesem Schlüssel und füge eine Bedingung `aws:SourceIp` hinzu.
Dann funktionieren geleakte Zugangsdaten nicht von anderswo. Jede Hülle trägt Space-ID und
Schlüsselversion als Verschlüsselungskontext. CloudTrail hält so fest, für welchen Space jedes
Auspacken war.

Um vorhandene Schlüssel umzuziehen, rollst du mit diesen Einstellungen aus (Schlüssel, die mit
lokalen Hauptschlüsseln umhüllt sind, lassen sich weiter auspacken), führst `content-encryption
rotate` aus und prüfst, dass `status` jeden Space-Schlüssel unter `aws-kms:<key id>` listet. Behalte
`ENCRYPTION_KEY`. Gespeicherte Zugangsdaten nutzen ihn noch, außer Tresor-Einträgen unter einem
Tresor-Schlüssel ([Infisical](./infisical-secrets.md) verschiebt diese nach draußen), und Backups von
vor der Rotation lassen sich damit noch auspacken.

Um den KMS-Schlüssel zu ersetzen, richtest du `AWS_KMS_KEY_ARN` auf den neuen, behältst
`kms:Decrypt` auf dem alten und führst `rotate` erneut aus.

Solange KMS nicht erreichbar ist, kann ein Prozess in einem Space, dessen Schlüssel er nicht gecacht
hat, keine Inhalte lesen oder schreiben. Tresor-Einträge unter einem Tresor-Schlüssel hängen genauso
davon ab: Logins und Karten lassen sich nicht ausfüllen, Speichern in einen Tresor mit Schlüssel
schlägt fehl, und Läufe, deren gespeicherte Logins, Karten und Befehlsvariablen sich nicht laden
lassen, starten nicht. Ein Agent-Lauf wiederholt seine Vorbereitung etwa 18 Minuten lang und schlägt
dann mit diesem Grund fehl. Eine Prüfung einer Befehlsänderung wird wiederholt, ohne den Computer zu
wecken, bis KMS zurück ist. Ein Lauf, der schon gestartet war, führt seine späteren Shell-Befehle ohne
eine Variable aus, die er nicht laden kann. Beim Start werden Hauptschlüssel protokolliert, die sich
nicht auspacken lassen.

Um CLIs wie `content-encryption export` von einem Laptop mit kurzlebigen Zugangsdaten auszuführen,
setzt du `AWS_KMS_PROFILE` auf ein benanntes AWS-Profil (auch eines aus `aws login` oder SSO) statt
des Schlüsselpaars. Genau eines von beiden muss gesetzt sein. Lass das Paar also aus der `.env` des
Laptops weg. Die Schlüsselrichtlinie muss diesen Principal erlauben:

```bash
aws login --profile paibot-kms
AWS_KMS_PROFILE=paibot-kms pnpm -s --filter @paibot/api content-encryption export --bot <bot id> > paibot-export.jsonl
```

### Umhüllte Einstellungen

Mit konfiguriertem Schlüsselverwalter kann jede Einstellung, die API und Worker lesen, umhüllt in der
`.env` stehen. Eine Kopie der `.env` enthält dann kein nutzbares Anwendungsgeheimnis. Die
KMS-Zugangsdaten darin funktionieren nur von der Adresse des Servers aus (die Bedingung
`aws:SourceIp` oben). Jeder Prozess packt sie einmal beim Start aus. Um einen Wert zu umhüllen, den
die API schon hat:

```bash
docker compose -f docker-compose.images.yml exec -T api \
  sh -c 'printenv BETTER_AUTH_SECRET | node dist/cli/wrap-env.js BETTER_AUTH_SECRET'
```

Für einen neuen Wert leitest du ihn statt `printenv` per Pipe hinein (er wird von stdin gelesen, nie
aus Argumenten). Ersetze die Zeile in der `.env` durch den ausgegebenen Wert `wrapped:v1:…` und führe
`docker compose up -d` aus. Der Klartext ändert sich nicht, also ändert sich auch nichts, was davon
abgeleitet ist. Ein umhüllter Wert lässt sich nur unter seinem eigenen Variablennamen auspacken.

`MASTER_KEY_PROVIDER` und die Einstellungen `AWS_KMS_*` lassen sich nicht umhüllen. Ebenso wenig
Werte, die Compose in andere Einstellungen einsetzt oder die andere Container lesen, etwa
`POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD` und `SCREEN_PROXY_SECRET` (den liest auch der
Web-Container). Ein umhüllter Wert ohne Schlüsselverwalter stoppt den Start mit dem Namen der
Variable.

Andere Schlüsselverwalter implementieren das Interface `KeyProvider` in `@paibot/adapter-kit`
(`activeKeyId`, `wrap`, `unwrap`), bestehen die gemeinsame Testsuite in
`packages/adapters/src/secrets/key-provider-conformance.test.ts` und werden in `keyManagerFromEnv`
ausgewählt. Ein Anbieter umhüllt nur 32-Byte-Datenschlüssel: einen je Space-Schlüssel und einen je
umhüllter Einstellung, nie je gespeicherter Nachricht oder Datei.
