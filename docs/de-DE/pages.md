<!-- Übersetzt aus docs/pages.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Seiten

[English](../pages.md)

Ein Bot kann eine Seite bauen für alles, was sich als Seite besser liest als als Chatnachricht, etwa ein Dashboard, eine Statustafel oder einen Bericht. Bitte im Chat darum:

- „Bau mir eine Seite, die unsere offenen Deals verfolgt.“
- „Mach aus dieser Recherche eine Seite, die ich mit dem Team teilen kann.“

<!-- PaiBot: a page opens beside the chat, not full screen over it. Next paragraph. -->

Die Seite erscheint als Karte im Chat. Öffne sie, um sie in einem Panel neben dem Chat zu lesen, damit du beim Lesen weiter um Änderungen bitten kannst. Ziehe am Rand des Panels, um es breiter zu machen, oder wähle in seiner Kopfzeile **Vollbild öffnen**, um das Fenster zu füllen. Auf dem Handy oder in einem schmalen Fenster öffnet sich die Seite im Vollbild, der Chat liegt darunter. Der Bot bearbeitet dieselbe Seite, statt eine neue anzulegen, damit eine [Routine](./routines.md) sie aktuell halten kann.

<!-- nicht geprüft: Bild fehlt (pages-panel), braucht eine Seite, die ein Bot auf seinem Computer gebaut hat -->

Seiten können Bilder zeigen: vom Bot erzeugte Bilder, Dateien aus dem Chat oder von seinem Computer und Bilder aus dem Web. Der Bot lädt ein Webbild nur von einer Website, von der er in diesem Chat ohnehin hätte laden können. Bitte ihn also, zuerst eine neue Website zu öffnen. Jedes Bild wird als stehendes WebP mit höchstens 1600 Pixeln Breite oder Höhe neu gezeichnet und wie eine Chatdatei bei den Dateien der Seite aufbewahrt: unter `DATA_DIR` oder, wenn eingerichtet, im [Objektspeicher](./self-host-storage.md). Es wird überall angezeigt, wo die Seite angezeigt wird, auch in geteilten Links, in der Prüfung und im PDF, und mit der Seite entfernt. Eine Seite fasst bis zu 24 Bilder.

Häkchen und Notizen, die du auf einer Seite setzt, bleiben für dich dort, auf jedem Gerät. Jede Person, mit der eine Seite geteilt ist, behält ihre eigenen, und der Bot kann deine lesen, wenn du ihn danach fragst. Auf einer Seite, die über einen Link geöffnet wurde, bleiben sie, bis sie neu geladen wird.

## Deine Seiten finden

Wähle im Web und auf dem Desktop oben im Chat den Namen des Bots oder der Gruppe, um sein Panel zu öffnen.

- In einem Bot-Chat erscheint **Seiten**, sobald der Bot eine Seite gebaut hat. Zeigt die Vorschau nicht alle Seiten, wähle die Überschrift **Seiten**, um die ganze Liste zu sehen.
- In einem Gruppenchat findest du **Seiten** in den **Gruppeneinstellungen**.

Tippe auf dem Handy oben im Chat auf den Namen des Bots oder der Gruppe. Wähle **Seiten** im **Profil** bei einem Bot-Chat oder in den **Gruppeneinstellungen** bei einem Gruppenchat.

Über das Menü neben einer Seite benennst du sie um, heftest sie an oder löschst sie.

<!-- nicht geprüft: Bild fehlt (pages-list), braucht eine Seite, die ein Bot auf seinem Computer gebaut hat -->

## Eine Seite teilen

Seiten sind zunächst privat. Um eine zu teilen, wähle **Teilen**, stelle sie auf **Alle mit dem Link** und wähle **Link kopieren**. Alle mit dem Link können die Seite ansehen, ohne sich anzumelden. Stelle sie wieder auf **Nur du**, um den Link abzuschalten.

<!-- nicht geprüft: Bild fehlt (pages-share), braucht eine Seite, die ein Bot auf seinem Computer gebaut hat -->

Im Web und auf dem Desktop speichert **PDF herunterladen** eine Kopie über den Druckdialog deines Browsers.

### Mit bestimmten Personen teilen

Wähle **Bestimmte Personen** und gib die verifizierte PaiBot-Konto-E-Mail jeder Person ein. Sende den Link zur Prüfung oder lass die Personen in ihrem Kontomenü **Mit dir geteilte Seiten** öffnen. Sie können die Seite ab der Revision lesen, die du geteilt hast, und an ihrer Prüfung teilnehmen. Entferne eine Person unter **Teilen**, um ihren Zugriff zu widerrufen. Wenn du von **Bestimmte Personen** wegwechselst, werden diese Freigaben entfernt. Verifiziert jemand sein Konto, nachdem du die Adresse hinzugefügt hast, füge sie noch einmal hinzu, um Zugriff zu geben. Wurde ein Konto gelöscht, beginnt der Zugriff bei der aktuellen Revision, wenn du das neue verifizierte Konto hinzufügst.

### Eine Seite prüfen

Öffne **Kommentare**, wähle einen Abschnitt und poste deinen Kommentar. Jeder Kommentar bleibt an die Revision gebunden, die du gelesen hast. Öffne seine Revision, um den ursprünglichen Abschnitt zu sehen. Die Person, der die Seite gehört, oder die Person, die den Kommentar gepostet hat, kann ihn erledigen oder wieder öffnen.

Nutze **Bot um Überarbeitung bitten** bei einem offenen Kommentar zur neuesten Revision, um einen Entwurf anzufordern. Der Bot erhält die Seite und diesen Kommentar. Die Person, der die Seite gehört, kann den Entwurf ansehen und als neue Revision veröffentlichen. Ein Kommentar allein lässt den Bot untätig.

<!-- nicht geprüft: Bild fehlt (pages-comments), braucht eine Seite, die ein Bot auf seinem Computer gebaut hat -->
