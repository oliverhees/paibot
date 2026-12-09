<!-- Übersetzt aus docs/messaging-apps.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Chat-Apps

[English](../messaging-apps.md)

Schreibe Deinen Bots aus Microsoft Teams, Slack, Telegram, WhatsApp, iMessage, SMS oder Feishu/Lark.
Die Antworten kommen in derselben Chat-App an.

Unter **Einstellungen → Messaging** siehst Du die Chat-Apps, die auf Deinem Server eingerichtet sind. Wer den Server
selbst betreibt, richtet sie mit der [Anleitung zur Messaging-Einrichtung](./self-host-integrations.md) ein.

| Chat-App         | Direktnachrichten               | Gruppen und Kanäle                                     |
| ---------------- | ------------------------------- | ------------------------------------------------------ |
| Microsoft Teams  | Ja                              | Nicht unterstützt                                      |
| Slack            | Ja, nach dem Verknüpfen der DMs | Kanäle des Workspaces                                  |
| Telegram         | Ja                              | Persönliche Gruppenverknüpfung; keine Broadcast-Kanäle |
| iMessage und SMS | Ja                              | Nur iMessage, wenn die Verbindung es unterstützt       |
| WhatsApp         | Ja                              | Nicht unterstützt                                      |
| Feishu/Lark      | Ja                              | Nicht unterstützt                                      |

## Einen Bot mit einer Chat-App verknüpfen

1. Öffne **Einstellungen → Messaging**.
2. Wähle **Verbinden** neben der App. Hast Du mehrere Bots, wähle den Bot, mit dem sie sprechen soll.
3. Sende den angezeigten Code innerhalb von 10 Minuten aus dieser App.

<!-- nicht geprüft: Bild fehlt (messaging-apps-connect), braucht eine verbundene Chat-App -->

Ab dann gehen Nachrichten, die Du dort schreibst, in den Chat dieses Bots, und seine Antworten kommen dort bei Dir an.
Es ist dieselbe Unterhaltung, die Du auch in der PaiBot-App siehst.

In Direktnachrichten wird eine Sprachnachricht, die die Chat-App als Audiodatei liefert (zum Beispiel Telegram),
transkribiert, wenn in den Einstellungen unter **Stimme** ein Sprachanbieter verbunden ist, der Transkription kann.
Ohne einen solchen Anbieter bekommt der Bot die Audiodatei.

Große Dateien brauchen manchmal einen Moment, bis sie beim Bot ankommen.

Um die App einem anderen Bot zuzuordnen, wähle **Bot wechseln** und sende den neuen Code vom selben Konto aus.
Die zugehörigen Gruppenchats funktionieren weiter. Ein Bot antwortet immer nur in einer Chat-App.
Zum Beenden wähle **Verknüpfung aufheben**.

## Microsoft Teams

Installiere die eigene PaiBot-Teams-App, die Dein Serverbetreiber bereitstellt, in dem Microsoft-Tenant, dem die
Bot-Registrierung gehört, und öffne dann ihren persönlichen Chat. Eventuell muss Deine Microsoft-365-Administration
die App im App-Katalog dieses Tenants hochladen und freigeben. Ein öffentlicher Eintrag im Teams Store ist für diese
Installation nicht nötig. Die Verteilung über Firmengrenzen hinweg ist noch nicht geprüft.

Wähle in **Einstellungen → Messaging** neben Microsoft Teams **Verbinden** und wähle Deinen Bot. Sende den Code
innerhalb von 10 Minuten in einer Teams-Direktnachricht an die PaiBot-App. Solange Du nicht verknüpft hast,
antwortet ein nicht verknüpfter persönlicher Chat standardmäßig nicht auf normale Nachrichten.

Jede Person verknüpft ihr eigenes PaiBot-Konto und ihren eigenen Bot. Die Installation der gemeinsamen Teams-App
legt nicht für alle denselben Bot fest. Teams-Kanäle und Gruppenchats werden nicht unterstützt.

Wenn die Installation **Permissions needed** meldet, bitte Deine Administration zu prüfen, dass die App für Dein Konto
erlaubt ist. Vorschauen aus dem Developer Portal brauchen außerdem **Upload custom apps** in Deiner
wirksamen Teams-App-Setuprichtlinie. Richtlinienänderungen können ein paar Stunden dauern; siehe die
[Anleitung zur Teams-Einrichtung](./self-host-integrations.md).

## Slack

Wähle **Verbinden** neben Slack, um PaiBot zu Deinem Slack-Workspace hinzuzufügen, und danach **DMs verknüpfen**,
damit Direktnachrichten Deinen Bot erreichen.

Der Bot nutzt sein Gedächtnis und seine Notizen nur für Deine eigenen Nachrichten: vom Slack-Konto, das den Workspace
verbunden oder dessen DMs verknüpft hat. Allen anderen im Workspace antwortet er so wie in einem Gruppenchat, auch
Gästen und anderen Apps.

Eine [Routine](./routines.md) kann auch mit einer **Slack-Nachricht** starten.

## Telegram

Öffne den Telegram-Bot, den Dein Serverbetreiber bereitstellt, starte einen Chat und sende den Verknüpfungscode.
Bietet Dein Server mehrere Telegram-Bots an, kann jeder mit einem anderen PaiBot-Bot verknüpft werden.
Für Gruppen folge den Hinweisen zum Datenschutzmodus weiter unten.

## iMessage und SMS

Sende den Verknüpfungscode an die Nummer, die Dein Serverbetreiber bereitstellt. SMS gibt es nur für Direktnachrichten.
Frag bei iMessage Deinen Betreiber, ob die eingerichtete Verbindung die persönliche Gruppenverknüpfung unterstützt.
Bei manchen gemeinsam genutzten Nummern musst Du zuerst schreiben, bevor der Bot antworten kann.

## WhatsApp

Öffne einen Direktchat mit der WhatsApp-Nummer, die Dein Serverbetreiber bereitstellt, und sende den
Verknüpfungscode. Gruppenchats werden nicht unterstützt.

## Feishu/Lark

Öffne einen Direktchat mit der Feishu- oder Lark-App, die Dein Serverbetreiber bereitstellt, und sende den
Verknüpfungscode. Gruppenchats werden nicht unterstützt.

## Gruppenchats

Die persönliche Gruppenverknüpfung gibt es bei Telegram und bei unterstützten iMessage-Verbindungen. Füge den
Telegram-Bot oder die iMessage-Nummer zu einer Gruppe hinzu. Die Einladung erscheint unter **Anfragen** in
**Einstellungen → Messaging**; wähle **Genehmigen** oder **Ablehnen**. Genehmigte Gruppen stehen unter
**Unterhaltungen**, dort kannst Du eine Gruppe jederzeit **Verlassen**.

<!-- nicht geprüft: Bild fehlt (messaging-apps-group-requests), braucht eine verbundene Chat-App -->

Eine Einladung oder eine Verbindungsanfrage kannst Du auch beantworten, indem Du auf ihre Nachricht mit YES oder NO
antwortest, und zwar innerhalb eines Tages und bevor etwas anderes von der Leitung eintrifft.

Bei Telegram und unterstützten iMessage-Gruppen ist die Verknüpfung persönlich: Jedes verknüpfte Mitglied bekommt
seine eigene Einladung unter **Anfragen**, und Nachrichten von genehmigten verknüpften Mitgliedern erreichen den
eigenen Bot jedes genehmigten Mitglieds. Bei Telegram lösen Mitglieder, die nicht verknüpft haben, nur eine einmalige
Vorstellungsnotiz in der Gruppe aus. Schalte den Datenschutzmodus (privacy mode) aus, damit der Bot die ganze Gruppe hört: Führe im
BotFather `/setprivacy` aus und wähle **Disable**, oder mache den Bot zum Gruppenadmin. Bei eingeschaltetem
Datenschutzmodus sieht er nur Nachrichten, die ihn erwähnen. Telegram-Broadcast-Kanäle sind keine Gruppenchats;
Beiträge dort erreichen Deinen Bot nie.

Slack-Räume, die über einen Workspace hinzugefügt wurden, sind Team-Unterhaltungen und die einzigen mit Einstellungen
pro Raum. Öffne die **Einstellungen** einer Unterhaltung, um festzulegen, wie sich der Bot dort verhält:

<!-- nicht geprüft: Bild fehlt (messaging-apps-room-settings), braucht eine verbundene Chat-App -->

- **Hört zu**: Wähle **Listen** (der Bot hört bei allem zu) oder **Nur Erwähnungen**. In beiden Fällen antwortet er,
  wenn er direkt erwähnt wird.
- **Room guidance** (Hinweise für den Raum): Regeln in einfachen Worten für den Raum, zum Beispiel „Schalte Dich ein, wenn jemand nach
  Rechnungen fragt. Ignoriere Smalltalk.“
- **Automatisierte Absender**: Wähle für jeden Bot oder jede Integration, die im Raum postet, **Ignorieren**,
  **Gruppen-Updates** (gesammelt als regelmäßige Zusammenfassung), **Immer handeln** oder **Wie eine Person behandeln**.
