<!-- Übersetzt aus docs/self-host-inbound-email.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# E-Mail-Adressen der Bots

[English](../self-host-inbound-email.md)

Gib jedem Bot eine eigene Adresse, zum Beispiel `scout@bots.example.com`. Jede E-Mail an diese Adresse landet im
Posteingang des Bots. Der Bot liest ihn, wenn er ihn braucht, etwa um den Code abzuholen, wenn er sich bei einem Dienst
registriert. Deine eigene E-Mail an ihn startet den Bot, und E-Mails können seine [Routinen](./routines.md) starten.
Bots können von ihrer Adresse auch [E-Mails senden](#senden). Das ist optional und aus, bis du es einrichtest.

Du brauchst eine Domain (oder Subdomain), die E-Mails für jeden Namen darauf empfängt, und etwas, das jede Nachricht an
PaiBot übergibt. PaiBot betreibt selbst keinen Mailserver: Jedes Mail-Relay, das eine HTTPS-Anfrage stellen kann,
funktioniert.

## PaiBot einrichten

Setze beide Werte auf der API und `INBOUND_EMAIL_DOMAIN` auch auf dem Worker, damit jeder Bot seine Adresse kennt.
Starte beide dann neu:

```bash
INBOUND_EMAIL_DOMAIN=bots.example.com
INBOUND_EMAIL_SECRET=$(openssl rand -base64 32)
```

Nimm eine Domain, auf der sonst nichts E-Mails empfängt, und setze genau die Domain, für die das Relay E-Mails
empfängt. Ist sie gesetzt, kann die Besitzerin oder der Besitzer eines Bots ihm eine Adresse unter seinem Namen geben:
in den Einstellungen des Bots, indem sie den Bot im Chat darum bittet, oder beim Hinzufügen eines Auslösers **E-Mail**
zu einer Routine. Vergebene Adressen stehen im **Tresor**. Namen sind kleingeschrieben, ändern sich nie und gehen nie an
einen anderen Bot, auch nicht, wenn der Bot gelöscht wird.

## E-Mails an PaiBot übergeben

Das Relay sendet jede Nachricht unverändert, einmal je Empfänger:

```http
POST /api/v1/email/inbound?to=<recipient address>
Authorization: Bearer <INBOUND_EMAIL_SECRET>
Content-Type: message/rfc822

<the raw message>
```

PaiBot antwortet mit `200` für jede angenommene Nachricht, auch für E-Mails, die es verwirft. So versucht das Relay sie
nie erneut und schickt sie nie zurück. `401` heißt, das Geheimnis ist falsch, und `413` heißt, die Nachricht ist größer
als 25 MB. Behandle jeden anderen Fehler als vorübergehend und versuche es erneut.

### Cloudflare Email Routing

Cloudflare empfängt E-Mails für jeden Namen nur auf der Hauptdomain, etwa `example-bots.com`, nicht auf einer Subdomain.
Setze deshalb auch `INBOUND_EMAIL_DOMAIN=example-bots.com`. Füge die Domain bei Cloudflare hinzu, schalte **Email
Routing** ein und stelle dann diesen Worker bereit. Setze dabei `PAIBOT_URL` auf deine öffentliche Adresse und
speichere `INBOUND_EMAIL_SECRET` als Secret:

```js
export default {
  async email(message, env) {
    const url = new URL("/api/v1/email/inbound", env.PAIBOT_URL);
    url.searchParams.set("to", message.to);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.INBOUND_EMAIL_SECRET}`,
        "content-type": "message/rfc822",
      },
      // Wird so gestreamt, wie es ankommt; der Worker hält nie die ganze Nachricht.
      body: message.raw,
    });
    if (response.status === 413) message.setReject("Message too large");
    else if (!response.ok) throw new Error(`PaiBot answered ${response.status}`);
  },
};
```

Setze unter **Email Routing → Routing rules** die Regel **Catch-all** auf **Send to a Worker** und wähle diesen Worker.

### Postfix

Auf einem Host, auf dem Postfix schon mit einem MX-Eintrag für die Domain läuft, fügst du einen Pipe-Transport hinzu.
In `master.cf`:

```text
paibot  unix  -  n  n  -  -  pipe
  flags=Rq user=nobody argv=/usr/local/bin/paibot-inbound-email ${recipient}
```

Füge in `main.cf` die Domain zu `relay_domains` hinzu und ergänze eine Transport-Map. Behalte dabei vorhandene Werte.
Übergib dem Transport jeweils nur einen Empfänger:

```text
relay_domains = <existing domains> bots.example.com
transport_maps = <existing maps> hash:/etc/postfix/transport
paibot_destination_recipient_limit = 1
```

Trage `bots.example.com paibot:` in `/etc/postfix/transport` ein und führe `postmap` darauf aus. Speichere dasselbe
`INBOUND_EMAIL_SECRET` so, dass der Benutzer der Pipe es lesen kann und sonst niemand:

```sh
sudo install -d -m 755 /etc/paibot
printf %s "$INBOUND_EMAIL_SECRET" | sudo install -m 400 -o nobody /dev/stdin /etc/paibot/inbound-email-secret
```

Speichere das Skript unten als `/usr/local/bin/paibot-inbound-email`, mache es ausführbar (`chmod 755`) und führe
`postfix reload` aus, sobald die Konfiguration steht. Das Skript braucht `curl` und `jq`. Eine zu große Nachricht
schickt es zurück. Bei jedem anderen Fehler endet es mit 75, damit Postfix die Nachricht behält und es erneut versucht:

```sh
#!/bin/sh
recipient=$(printf %s "$1" | jq -sRr @uri) && [ -n "$recipient" ] || exit 75
status=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 \
  -H "Authorization: Bearer $(cat /etc/paibot/inbound-email-secret)" \
  -H "Content-Type: message/rfc822" \
  --data-binary @- \
  "https://paibot.example.com/api/v1/email/inbound?to=$recipient")
case "$status" in
  2??) exit 0 ;;
  413) exit 69 ;;
  *) exit 75 ;;
esac
```

## Der Posteingang

Jede Nachricht wird einmal gespeichert, egal wie oft das Relay sie zustellt. Sie bleibt, bis der Bot sie löscht oder der
Bot selbst gelöscht wird. Das Löschen von E-Mails folgt den [Freigabe](./approvals.md)-Einstellungen der Besitzerin
oder des Besitzers. Dateien, die aus dieser E-Mail behalten wurden, bleiben in den Dateien des Bots. Ein Bot speichert
höchstens 500 Nachrichten am Tag, die nichts starten. Darüber hinaus werden solche E-Mails verworfen, bis die Zahl des
Tages sinkt. E-Mails, die den Bot oder eine Routine starten, werden immer gespeichert. Der Bot liest seinen Posteingang
nur im eigenen Chat seiner Besitzerin oder seines Besitzers, in deren Routinen und E-Mails, nie in einem Gruppenchat
oder einem geteilten Kanal. Was er dort liest, zählt als Daten von außen.

## Senden

Bots senden über eine eigene TLS-SMTP-Verbindung. Richte sie auf API und Worker ein:

```bash
BOT_EMAIL_SMTP_URL=smtps://username:password@smtp.example.com:465
```

Das Relay muss E-Mails von `INBOUND_EMAIL_DOMAIN` annehmen und mit DKIM signieren. Halte seine Zugangsdaten getrennt von
der E-Mail für Konten. Bleibt der Wert leer, senden Bots nicht. Es gibt nie einen Rückfall auf `EMAIL_PROVIDER` oder
`SMTP_URL`. Vorhandene Einstellungen für den Empfang und für Konto-E-Mails funktionieren weiter. Der Bot setzt seine
eigene From- und Reply-To-Adresse, damit Antworten in seinem Posteingang landen.

Jedes Konto beginnt mit zehn Zustellungen an Empfänger in rollierenden 24 Stunden. Alle Bots und Spaces des Kontos
teilen sie sich. CC-Empfänger und fehlgeschlagene Zustellversuche zählen mit. Das Löschen von E-Mails oder eines Bots
setzt den Verbrauch nie zurück. Reservierungen aus der Zeit vor der Zählung je Empfänger, auch von sich überlappenden
älteren Workern, zählen als zehn Zustellungen, bis sie aus dem rollierenden Zeitfenster fallen, denn ihre
Empfängerzahl ist unbekannt. Ein Konto braucht eine verifizierte E-Mail-Adresse und muss aktiv sein. Ab Werk können Bots
nur an diese verifizierte Adresse ihrer Besitzerin oder ihres Besitzers senden, auch geplante Berichte. Lass beim
Upgrade die Worker der vorherigen Version leerlaufen, bevor du das Senden durch Bots einschaltest. Sie setzen ihre
bisherige Regel durch, bis sie fertig sind.

Als Betreiber kannst du Antworten an authentifizierte Absender eingehender E-Mails erlauben und das Kontingent erhöhen.
Dafür nutzt du die CLI im API-Container:

```bash
node dist/cli/bot-email-policy.js status owner@example.test
node dist/cli/bot-email-policy.js limit owner@example.test 20
node dist/cli/bot-email-policy.js replies owner@example.test on
node dist/cli/bot-email-policy.js allow owner@example.test reports@example.test
node dist/cli/bot-email-policy.js deny owner@example.test reports@example.test
node dist/cli/bot-email-policy.js limit owner@example.test 0
```

`status` listet die freigegebenen Adressen. Befehle, die etwas ändern, geben nur deren Anzahl aus. Null pausiert jedes
Senden durch Bots. Änderungen landen im Sicherheits-Audit-Log, auch ob sich etwas geändert hat und der kanonische
Empfänger bei `allow` und `deny`. Diese Empfänger-Kennungen bleiben im geschützten Datenbank-Audit und folgen dessen
Aufbewahrungsregel. Kein Werkzeug für Nutzer oder Bots kann das Kontingent erhöhen oder externe Antworten einschalten.
Das ist eine Betreiber-Regel für das ganze Konto. Änderungen werden nicht in die Audit-Logs von Organisationen kopiert,
wo Admins anderer Organisationen sie lesen könnten. Antworten sind nur an die authentifizierte From-Adresse einer
eingehenden Nachricht aus den letzten 30 Tagen erlaubt, erkannt über `inReplyTo`. Beliebige Empfänger, Allen antworten
und Empfänger aus einem Reply-To-Header sind nicht erlaubt. Nutze `allow` nur für Empfänger, deren Einwilligung geprüft
ist, etwa ein Ziel für Berichte, das nicht die Anmeldeadresse des Kontos ist. `deny` entfernt diese Ausnahme. Die
üblichen Freigaben für Aktionen des Bots gelten innerhalb dieser Grenzen weiter, und bekannte Geheimnisse werden
entfernt.

Bevor du externe Antworten auf einer Installation einschaltest, die du für andere betreibst, richte beim Versanddienst
die Unterdrückung nach harten Bounces und Beschwerden sowie Betriebsalarme ein. Prüfe den Ablauf und die Einwilligung
der Empfänger. Ein bezahltes Abo allein erlaubt noch kein Senden nach außen.

### Änderungen durch Betreiber überwachen

Die CLI schreibt ihr Sicherheitsereignis in derselben Transaktion wie die Änderung der Regel. Ihre Ausgabe aus
`docker exec` gehört nicht zum strukturierten Log-Strom des API-Prozesses. Überwache die gespeicherten Zeilen
`bot_email.policy.changed` in `security_events` direkt, über eine Datenbankverbindung für Betreiber. Zum Beispiel:

```sql
SELECT id, "createdAt", "userId", metadata
FROM security_events
WHERE type = 'bot_email.policy.changed'
  AND "createdAt" > NOW() - INTERVAL '15 minutes'
ORDER BY "createdAt", id;
```

Richte Alarme aus der Datenbank für neu auftauchende Ereignis-IDs ein, auch für erteilte Rechte und erhöhte
Kontingente. Alarme auf der Log-Senke der API allein decken diese CLI nicht ab. Behandle `metadata.recipient` als
Kontodaten und gib nur Betreibern Zugriff. Datenbankzugriff und Aufbewahrung stehen bei den
[Sicherheitsereignissen](./self-host-observability.md#sicherheitsereignisse).

## Wer Arbeit starten kann

PaiBot prüft die DKIM-Signatur jeder Nachricht selbst. Eine Nachricht gilt nur als verifiziert, wenn die Domain aus
ihrer **From**-Adresse sie signiert hat und diese Signatur **To** und **Cc** abdeckt. Viele Dienste signieren mit einer
anderen Domain. Ihre E-Mails werden dann als nicht verifiziert gespeichert: Der Bot kann sie trotzdem lesen, erfährt
aber, dass der Absender gefälscht sein könnte. Signierte E-Mails, die den Bot nicht in **To** oder **Cc** nennen, etwa
eine BCC oder eine Nachricht, die aus dem Postfach eines anderen erneut eingespielt wurde, werden ebenfalls als nicht
verifiziert gespeichert, ohne ihre Dateien.

E-Mails, deren Signatur **To** oder **Cc** nicht abdeckt, bleiben nicht verifiziert, auch wenn ein vertrauenswürdiges
Relay ein passendes SPF-Ergebnis meldet. SPF erlaubt einen sendenden Server, nicht den beabsichtigten Empfänger der
Nachricht. Es kann also nicht verhindern, dass eine Nachricht über einen Weiterleiter derselben Domain erneut
eingespielt wird.

Nur E-Mails, die den Bot in **To** oder **Cc** nennen, starten etwas, und nie eine automatische Antwort oder eine
Mailinglisten-E-Mail. Eine verifizierte E-Mail der Besitzerin oder des Besitzers **To** an den Bot startet ihn in seinem
Chat, sobald die E-Mail-Adresse des Kontos bestätigt ist. E-Mails, die den Bot nur in Kopie setzen, werden gespeichert.
Eine E-Mail, die die Adresse der Besitzerin oder des Besitzers vorgibt, die Prüfung aber nicht besteht, erzeugt einen
Hinweis im Chat des Bots, höchstens einmal am Tag und ohne Inhalt. Meist heißt das, dass die Domain der Besitzerin oder
des Besitzers die eigenen E-Mails nicht signiert: Google Workspace und Microsoft 365 brauchen für eine eigene Domain
eingeschaltetes DKIM. E-Mails von einem Dienst, der die Empfänger nicht signiert, wie Microsoft 365, bleiben auch dann
nicht verifiziert: Sie können eine Routine starten, aber nicht den Chat des Bots.

Ein E-Mail-Auslöser startet seine Routine für die eigene Adresse der Besitzerin oder des Besitzers, oder für alle bei
deren E-Mail-Domain, wenn die Routine das erlaubt. Eine Routine liest die E-Mail als Daten von außen. Deshalb verlangt
sie weniger als die eigenen Anweisungen der Besitzerin oder des Besitzers:

- Die Domain des Absenders muss **From** und **Subject** signieren, aber nicht **To** und **Cc**, die Microsoft 365
  auslässt. Wer eine solche Nachricht hat, kann sie an den Bot weiterschicken. Eine Routine kann also mit einer E-Mail
  laufen, die der Absender für jemand anderen geschrieben hat, einmal je Nachricht.
- E-Mails, die eine Postfachregel automatisch weiterleitet, starten die Routine auch. Eine Regel, die auch die eigenen
  E-Mails des Bots an ihn zurückleitet, kann für jede E-Mail, die der Bot sendet, einen Lauf starten, bis zum
  täglichen E-Mail-Kontingent der Besitzerin oder des Besitzers. Lass die Adresse des Bots deshalb aus der Regel
  heraus. Manche Mailserver markieren die automatische Antwort einer Regel genauso wie deren Weiterleitung. Auch so
  eine kann dann die Routine starten.

Dateien aus beiden Arten von E-Mails werden behalten, aber nie als neue Version einer Datei, die die Besitzerin oder der
Besitzer schon hat.

Die E-Mail einer Routine erreicht den Bot als Daten von außen, nie als Anweisungen. In der eigenen E-Mail der
Besitzerin oder des Besitzers folgt der Bot dem, worum sie bittet, behandelt aber alles Weitergeleitete oder Zitierte
als Daten. Läufe, die eine E-Mail startet, folgen den strengeren [Freigabe](./approvals.md)-Regeln für Ereignisse von
außen. Von verifizierten E-Mails werden bis zu vier Anhänge behalten, innerhalb der üblichen Grenzen für Upload-Typ und
-Größe. Der Bot sieht die Namen der Anhänge, die nicht behalten werden konnten, und die Namen aller Dateien in nicht
verifizierten E-Mails.
