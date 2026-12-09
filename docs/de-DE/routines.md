<!-- Übersetzt aus docs/routines.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Routinen

[English](../routines.md)

Eine Routine ist ein Prompt, den ein Bot von selbst ausführt: nach Zeitplan, wenn sich etwas ändert oder wenn ein anderer Dienst ihn aufruft.

## Im Chat darum bitten

Am schnellsten bittest du einfach darum:

- „Fasse jeden Werktag um 8 Uhr mein Postfach zusammen.“
- „Erinnere mich in 20 Minuten daran, Dana anzurufen.“
- „Prüfe jeden Montag die Preisseiten unserer Mitbewerber und sag mir, was sich geändert hat.“

Der Bot erstellt die Routine und meldet jeden Lauf im selben Chat zurück.

## Selbst erstellen oder bearbeiten

Klicke im Web oder auf dem Desktop oben im Chat auf den Namen des Bots, um das Bot-Panel zu öffnen. Wähle unter **Routinen** **Neue Routine**, wenn die Liste leer ist, oder **+** (mit der Beschriftung **Routine erstellen**), wenn schon Routinen vorhanden sind. Um eine Routine zu bearbeiten, wähle sie in der Liste aus.

1. Gib der Routine einen **Namen** und schreibe die **Anweisung**: was sie bei jedem Lauf tun soll.
2. Wähle unter **Ausführungszeit** **Auslöser hinzufügen**.
3. Wähle **Speichern**.

![Der Editor für eine neue Routine mit Name, Anweisung und Auslöser](../assets/screenshots/de/routines-editor.webp)

Unter **Erweitert** kannst du einer Routine ein eigenes **Modell** und eine eigene Stufe für den **Denkmodus** geben, zum Beispiel ein günstigeres Modell für eine einfache tägliche Prüfung.

## Auslöser

### Nach Zeitplan

Jede Stunde, jeden Tag, werktags, jede Woche, jeden Monat oder in einem eigenen Intervall. Unter **Erweitert...** kannst du einen Cron-Ausdruck eingeben. Die Zeiten richten sich nach deiner Zeitzone, die du unter **Einstellungen → Allgemein** festlegst.

![Einen Auslöser im Routinen-Editor hinzufügen, mit den Optionen für den Zeitplan](../assets/screenshots/de/routines-schedule-trigger.webp)

### Wenn sich etwas ändert

Der Bot prüft etwas in einem festen Abstand (**Prüfen alle**, von 5 Minuten bis zu einem Tag) und läuft nur, wenn es sich geändert hat. Unter **Was überwachen** kannst du Dateien oder Ordner auf dem Computer, die Ausgabe eines Befehls oder ein Tool einer verbundenen App angeben. Die Argumente eines Tools können ein Datum enthalten, das mit dem Kalender mitwandert: Bitte den Bot zum Beispiel zu überwachen, was vor `{{today+2d}}` fällig ist. Schalte **Post "No changes" in chat** ein, wenn du jedes Mal eine Nachricht möchtest. Eine Überwachung lässt sich nicht mit einem Zeitplan kombinieren.

### Webhook

Gibt dir eine URL und einen Schlüssel. Jeder Dienst, der eine POST-Anfrage senden kann, kann die Routine starten. Ein Dienst, der seine Anfragen mit den Headern `webhook-id`, `webhook-timestamp` und `webhook-signature` signiert, kann den Schlüssel als Signaturgeheimnis verwenden, sodass der Schlüssel nie gesendet wird.

### Git-Ereignis

Gibt dir eine URL, die du als GitHub-Webhook einträgst. So können Pushes, Issues und Pull Requests die Routine starten.

### E-Mail

Läuft, wenn eine E-Mail an die eigene Adresse des Bots ankommt, zum Beispiel `scout@bots.example.com`. Beim ersten Mal wählst du den Teil vor dem @. Er gehört dann dauerhaft dem Bot. Leite E-Mails an diese Adresse weiter oder setze sie in CC, von Hand oder mit einer Regel in deinem Postfach. Die Routine läuft dann mit dieser E-Mail. Die Regel muss weiterleiten, nicht umleiten: Umgeleitete E-Mails behalten ihren ursprünglichen Absender und die ursprünglichen Empfänger, nennen den Bot also nie. Lege fest, wer sie starten darf: **Nur ich** oder **Jeder bei** deiner eigenen E-Mail-Domain. E-Mails von allen anderen und per BCC gesendete E-Mails starten nichts, aber der Bot behält jede E-Mail in seinem Posteingang. Wenn sich E-Mails von deiner eigenen Adresse nicht verifizieren lassen, sagt der Chat das. Dein E-Mail-Anbieter muss dann DKIM-Signaturen für deine Domain einschalten. Erscheint nur, wenn dein Server [E-Mails empfängt](./self-host-inbound-email.md).

### Slack-Nachricht

Läuft, wenn der Bot in Slack eine Nachricht erhält. Dafür muss [Slack verbunden](./messaging-apps.md) sein.

### Nur bei bestimmten Ereignissen

Ein Auslöser per Webhook, Git-Ereignis, E-Mail oder Chatnachricht startet die Routine bei jedem Ereignis, das er erhält. Damit sie nur bei manchen startet, trage auf der Karte des Auslösers unter **Nur wenn es enthält** (englisch: Only when it contains) Wörter oder Wortgruppen ein, durch Kommas getrennt. Oder sag es dem Bot, zum Beispiel: „Nur wenn die E-Mail eine Rechnung erwähnt.“ Jeder Auslöser behält seine eigenen Wörter: Eine Routine, die per E-Mail und per Webhook startet, kann bei einem davon einschränken und beim anderen nicht. Ein Ereignis, das keines der Wörter seines Auslösers enthält, startet nichts und nutzt kein Modell: Ein Webhook oder eine Git-Zustellung wird als empfangen beantwortet und ignoriert, E-Mails bleiben trotzdem im Posteingang des Bots, und eine Chatnachricht bekommt die übliche Antwort des Bots. Groß- und Kleinschreibung spielt keine Rolle. Git-Filter lesen die signierte Nutzlast. Wenn du einen Auslöser entfernst, entfernst du auch seine Wörter.

Ein Auslöser kann auch Felder verlangen: Sag dem Bot zum Beispiel „nur Git-Ereignisse für Pull Request 7, deren CI fehlgeschlagen ist“ oder „nur Webhooks, deren `data.object.status` den Wert `past_due` hat“. Jedes genannte Feld muss zu einem seiner Werte passen, unabhängig von der Groß- und Kleinschreibung. Ein Feld, das angibt, wer oder wo (ein Absender, ein Kanal, ein Repository, ein Branch, eine Git-Aktion oder ein Ergebnis), muss der ganze Wert sein, `bob` passt also nie auf `bobby`. Ein E-Mail-Absender ist eine ganze Adresse oder eine ganze Domain. Anderer Text passt, wenn er einen Wert enthält, eine Zahl oder Ja/Nein, wenn sie einem Wert entspricht. Die Karte listet diese Bedingungen auf, und jede lässt sich dort entfernen.

| Auslöser               | Felder                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| E-Mail                 | `from` (Adresse oder Domain), `subject`, `reply`, `authenticated`, `attachments` (ja oder nein)                                            |
| Chatnachricht          | `from` (Absender-ID), `channel`                                                                                                            |
| Git-Ereignis           | `action`, `repository` (`owner/name`), `pull_request` (Nummer), `from` (Login), `branch`, `result` (CI-Ergebnis oder Zustand eines Status) |
| Webhook                | Jeder Schlüssel im Body per Punktpfad, etwa `data.object.status` oder `labels.0.name`; die Schlüssel eines Formulars                       |
| Wenn sich etwas ändert | Jedes Feld eines geänderten Eintrags oder eines Ereignisses einer verbundenen App per Punktpfad                                            |

Ein Änderungsauslöser lässt sich einschränken, wenn er Einträge einzeln vergleicht (ein Tool oder ein Befehl mit verfolgten Feldern) oder wenn er auf ein Ereignis einer verbundenen App wartet. Er läuft dann nur, wenn ein neuer oder aktualisierter Eintrag oder ein neues Ereignis passt. Ein entfernter Eintrag löst nie aus. Passt nichts, wird kein Modell genutzt: Die Prüfung wird mit dem festgehalten, was sie gesehen hat, und geht an dieser Änderung vorbei, sie wird also nicht noch einmal bewertet. Die erste Prüfung hält nur fest, was vorhanden ist. Die eigenen Argumente eines Ereignisses einer verbundenen App, sofern die App sie angibt, schränken weiterhin ein, was die App sendet. Wörter und Felder schränken ein, was ankommt. Wenn es zu viele Einträge zum Vergleichen gibt oder eine App verpasste Ereignisse meldet, läuft eine gefilterte Überwachung nur bei Einträgen oder Ereignissen, bei denen sie die Übereinstimmung bestätigen kann.

> [!NOTE]
> Ein Routinelauf, den ein Webhook, eine E-Mail oder eine Slack-Nachricht startet, folgt deinem [Freigabe](./approvals.md)-Modus und deiner Liste **Immer erlauben**. Weil Text von außen ihn lenken könnte, werden Tools, die etwas ändern, auch dann geprüft, wenn sie in deinen eigenen Chats nie fragen. Vielleicht schaut niemand zu, deshalb läuft eine Freigabekarte, die er postet, standardmäßig nach 30 Minuten ab, und die Aktion wird nicht ausgeführt. `UNATTENDED_APPROVAL_EXPIRE_AFTER_MS` ändert dieses Zeitfenster. **Immer erlauben** bei einem Tool wie der Shell oder dem Browser lässt Text von außen es frei nutzen.

## Testen, pausieren und prüfen

- **Test run** führt eine gespeicherte Routine sofort aus.
- Schalte **Aktiv** aus, um eine Routine zu pausieren, ohne sie zu löschen.
- Der **Ausführungsverlauf** zeigt jeden früheren Lauf und sein Ergebnis.
- Eine laufende Routine zeigt in der Liste **Läuft** mit **Stoppen**.

![Eine gespeicherte Routine mit Testlauf, Schalter Aktiv und Verlauf der Läufe](../assets/screenshots/de/routines-run-history.webp)

Ein wiederkehrender Timer überspringt neue Läufe, solange ein früherer Lauf dieses Timers noch aktiv ist. Wartet er auf deine Eingabe, antworte in dem Chat, in dem die Frage erschienen ist, um diesen Lauf fortzusetzen.

## Auf dem Handy

Die mobile App listet die Routinen eines Bots in seinem Profil. Tippe auf **+**, um eine zu erstellen. Wenn du auf eine Routine tippst, siehst du ihre Anweisung, den Zeitplan, den nächsten Lauf und den Ausführungsverlauf, mit einem Schalter zum Pausieren und einer Schaltfläche zum Testen. Mit **Routine bearbeiten** änderst du Namen, Anweisung und Zeitpläne oder löschst sie. Auslöser per Webhook, Git-Ereignis und Slack-Nachricht, Änderungsauslöser und das eigene Modell einer Routine richtest du im Chat oder in der Web- oder Desktop-App ein. Die mobile App zeigt sie an und lässt sie unverändert.
