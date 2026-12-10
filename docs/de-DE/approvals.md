<!-- Übersetzt aus docs/approvals.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Freigaben

[English](../approvals.md)

Lege fest, wie viel ein Bot tun darf, ohne vorher zu fragen.

## Einen Modus wählen

Öffne **Einstellungen → Freigaben** und wähle einen **Modus**:

- **Fragen**: Der Bot fragt vor jeder Aktion, die etwas ändert, Geld kostet oder etwas versendet, zum Beispiel eine E-Mail senden oder ein Dokument bearbeiten, und bevor er eine Website liest, die du nicht genannt hast. Anderes Lesen fragt nicht.
- **Auto**: Ein Freigabemodell prüft diese Aktionen anhand dessen, worum du gebeten hast. Aktionen, die passen, laufen durch. Der Bot fragt, wenn eine nicht zur Aufgabe passt oder sich nicht rückgängig machen lässt und du nicht darum gebeten hast. Sobald der Bot eine Seite, eine E-Mail, eine Datei oder die Nachricht eines anderen Bots gelesen hat, prüft das Modell auch das Speichern von Erinnerungen und Skills, Routinen, Änderungen an Einstellungen und alles auf dem eigenen Computer des Bots, das Daten nach außen senden könnte: Befehle, Eingaben in eine Seite oder App und das Öffnen einer Website, die du nicht genannt hast. Es behandelt diesen Text nie als deine Anfrage und fragt, wenn eine Aktion deine Daten irgendwohin senden würde, wohin du nicht gezeigt hast.
- **Nie fragen**: Jede Aktion läuft, ohne zu warten. Nur Blockierregeln und dein Ausgabenlimit halten eine auf.

![Einstellungen, Freigaben, mit der Wahl des Modus](../assets/screenshots/de/approvals-mode.webp)

Der Modus gilt gleich in einer Routine und in einer verknüpften Chat-App wie in der App selbst.

**Auto** braucht ein **Freigabemodell**, das du unter **Einstellungen → Modelle** festlegst. Siehe [Modelle](./models.md).

> [!TIP]
> Beginne mit **Fragen** oder **Auto**. Wenn du dieselbe Aktion immer wieder genehmigst, wähle auf der Karte **Immer erlauben**, dann fragt der Bot dafür nicht mehr.

## Freigabekarten

Braucht ein Bot ein Ja, postet er im Chat eine Karte, die genau zeigt, was er tun will:

- **Einmal erlauben**: nur dieses Mal.
- **Dieses Tool immer erlauben** oder eine Website **immer erlauben**: nicht mehr danach fragen.
- **Ablehnen**: Der Bot tut es nicht und macht weiter.

![Eine Freigabe-Karte im Chat eines Bots, um das Modell eines anderen Bots zu ändern](../assets/screenshots/de/approvals-card.webp)

<!-- PaiBot: Warnung zu „Jede Website erlauben“ (web_fetch), wegen des Risikos durch eingeschleusten Inhalt. -->

> [!WARNING]
> **Jede Website erlauben** (im Menü **Weitere Freigabeoptionen** der Karte) erlaubt dem Bot, jede Webadresse ohne Nachfrage zu öffnen, überall wo die Regel gilt (standardmäßig in deinem ganzen Konto). Text aus einer Webseite, einer E-Mail oder einer Datei kann versuchen, den Bot zu lenken, und der Bot kann dann deine Daten in einer Webadresse nach außen schicken. Mit dieser Regel siehst du dafür keine Karte mehr. Erlaube lieber nur einzelne Seiten mit **Immer erlauben**. So nimmst du die Freigabe zurück: Öffne **Einstellungen → Freigaben**, suche den Eintrag **Jede Website** und wähle **Entfernen** (oder stelle ihn auf **Blockieren**).

Karten blockieren den Chat nie. Sprich weiter mit dem Bot und beantworte die Karte, wann du so weit bist. Du bekommst eine Benachrichtigung, wenn ein Bot auf dich wartet, sofern Benachrichtigungen in den Einstellungen des Bots eingeschaltet sind.

Eine Freigabekarte aus einem Lauf, dem niemand zuschaut, etwa eine Routine, ein Webhook oder die Nachricht eines anderen Bots, läuft standardmäßig nach 30 Minuten ab. Der Bot führt die Aktion nicht aus und sagt das in seiner Antwort. `UNATTENDED_APPROVAL_EXPIRE_AFTER_MS` ändert dieses Zeitfenster für die gesamte Installation (siehe [Konfiguration](./self-host-configuration.md)). Eine Karte aus einem Chat, in dem jemand ist, bleibt offen, bis sie beantwortet wird.

## Listen „Erlauben“ und „Blockieren“

Jede Auswahl von **Immer erlauben** wird unter **Einstellungen → Freigaben** gespeichert. Stelle jeden Eintrag zwischen **Erlauben** und **Blockieren** um oder entferne ihn mit **Entfernen**. Eine blockierte Aktion wird in jedem Modus ohne Karte abgelehnt. Die **Vorschau** zeigt, was für ein bestimmtes Tool passieren würde, bevor du etwas änderst.

![Einstellungen, Freigaben, mit geöffnetem Regel hinzufügen und der Liste der Werkzeuge](../assets/screenshots/de/approvals-lists.webp)

Damit ein Bot ein Tool nie benutzen kann, öffne die Einstellungen des Bots, klappe **Erweitert** auf und nutze unter **Tools** die Option **Tool deaktivieren**.

## Was immer fragt

In **Auto** und **Fragen** zeigen diese Fälle immer eine Karte, und **Immer erlauben** überspringt sie nicht:

- Die Anweisungen eines Bots ändern und die Bot-Verbindung eines anderen Eigentümers annehmen.
- Eine Routine, die einen Befehl oder eine Website überwacht.
- Eine Zahlung sowie ein gespeicherter Login oder eine gespeicherte Karte, die der Bot einträgt.
- Die erste Nutzung deines eigenen Computers in einem Space und jeder App darauf.

**Nie fragen** führt alle aus. Die einzige Ausnahme ist das Annehmen der Bot-Verbindung eines anderen Eigentümers. Das lehnt es ab, wenn jemand anderes den Lauf gestartet hat oder Inhalte von außen hineingelangt sind.

## Ausgabenlimit

Sobald ein Bot bezahlen kann, mit einer Karte im Tresor oder einer verbundenen Wallet, zeigt **Einstellungen → Freigaben** auch ein **Ausgabenlimit**: ein Betrag in US-Dollar, Euro, Pfund oder Schekel, der sich jeden Tag, jede Woche oder jeden Monat zurücksetzt, oder nie. Tage und Monate folgen deiner Zeitzone, Wochen beginnen am Montag. Es gilt für jeden Bot und jeden Space deines Kontos, und nur du kannst es ändern.

Jede Zahlung zählt in jedem Modus dagegen: der Bezahlknopf einer Kasse mit dem Gesamtbetrag, den die Seite zeigt, oder dem Betrag, den der Knopf nennt, falls der höher ist, und ein Wallet-Kauf mit seinem genauen Betrag. Ein Bezahlknopf zählt, wenn der Seitenbrowser des Bots ihn als Bezahlen erkennt, also dieselben Klicks, die in **Fragen** und **Auto** nachfragen. Auf einem Computer ohne Seitenbrowser wird nichts erkannt, dort zählen nur Wallet-Käufe. Eine Zahlung, die das Limit überschreiten würde, wird abgelehnt, bevor jemand gefragt wird, und der Bot sagt es dir. Solange ein Limit gesetzt ist, wird auch eine Kasse abgelehnt, deren Gesamtbetrag sich nicht lesen lässt oder in einer anderen Währung ist. Ein Wallet-Kauf, der abgelehnt wird, abläuft oder fehlschlägt, zählt nicht mehr, ebenso ein Klick, den die Seite abgelehnt hat, weil sie sich geändert hat. Ein Klick, der durchging, zählt weiter, auch wenn der Shop ihn später ablehnt.

Eine Zahlungsmethode in einem Tab oder einer Radio-Option zu wählen, fragt nicht. Ein Knopf, der ein Formular absendet oder **Place order** sagt, fragt trotzdem, auch wenn er als Tab oder Radio-Option markiert ist.

Unter dem Limit listen die **Letzten Zahlungen** die jüngsten Zahlungen, die zählen, mit Website, Bot, Zeitpunkt und Betrag, ob ein Limit gesetzt ist oder nicht.

<!-- nicht geprüft: Bild fehlt (approvals-spending-limit), braucht einen eingerichteten Zahlungsdienst -->

Eine Seite in einer anderen Dollar- oder Pfund-Währung wird gezählt, als wäre sie in US-Dollar oder Pfund. Das ist für fast alle mehr, als es kostet. Ein Kaiman-Dollar ist etwas mehr wert als ein US-Dollar, ein Preis darin zählt also etwas weniger. Eine gespeicherte Karte zahlt, was der Shop verlangt, das Limit verlässt sich also auf den Gesamtbetrag, den die Seite zeigt. Nur die Einmalkarte einer Wallet bindet den Shop an den genehmigten Betrag.

## Pro Space

Freigabe-Einstellungen sind Kontostandards, denen jeder [Space](./spaces.md) folgt. Damit ein Space andere Regeln bekommt, öffne seine Einstellungen und wähle neben **Freigaben** **Anpassen**.
