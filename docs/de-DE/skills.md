<!-- Übersetzt aus docs/skills.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Skills

[English](../skills.md)

Ein Skill ist aufgeschriebenes Know-how, dem ein Bot bei einer bestimmten Aufgabe folgt, zum Beispiel wie
Du Spesen ablegen willst oder wie ein Blogbeitrag veröffentlicht wird.

## Einen Skill nutzen

Bots greifen von selbst zum passenden Skill, wenn eine Aufgabe dazu passt. Um einen ausdrücklich zu nutzen,
tippe **/** am Anfang einer Nachricht und wähle ihn aus.

## Deine Skill-Bibliothek

Öffne das Kontomenü (Dein Avatar unten in der Seitenleiste) und wähle **Skills**.

- **Deine Skills** listet Skills auf, die Du oder Deine Bots gespeichert haben.
- **Plugins** listet Skill-Sammlungen auf, die Du über Plugins hinzugefügt hast.
- **Durchsuchen** findet fertige Skills. Öffne einen und wähle **Skills hinzufügen**.

![Skills, mit deinen Skills und einer Suche im Katalog](../assets/screenshots/de/skills-library.webp)

Skills, die Du hinzufügst, stehen allen Deinen Bots zur Verfügung. Wähle **Neuer Skill**, um selbst einen zu
schreiben: ein Name, eine kurze Beschreibung, wann er zu nutzen ist, und die Schritte.

Du kannst einen Skill-Katalog oder einen einzelnen Skill-Ordner von GitHub hinzufügen: Wähle **Von GitHub**,
füge die URL des Repositorys oder Ordners ein, dann **Vorschau** und **Hinzufügen**. Ein Katalog installiert
alle unterstützten Skills in einem Schritt.

![Skills von GitHub, mit dem Feld für die GitHub-URL eines Plugins und Vorschau](../assets/screenshots/de/skills-from-github.webp)

> [!NOTE]
> Skills, die von GitHub oder aus einem Plugin hinzugefügt werden, sind nur Anweisungen. Skripte, die sie
> enthalten, werden nicht ausgeführt.

## Bots speichern auch Skills

Bitte den Bot nach einer Aufgabe mit mehreren Schritten: „Speichere das als Skill.“ Er schreibt den Skill
so, dass er und Deine anderen Bots die Aufgabe beim nächsten Mal wiederholen können. Ein Skill, den ein Bot
speichert, bleibt in dem [Space](./spaces.md), in dem er erstellt wurde.

## Eine Aufgabe durch Zeigen anlernen

Manche Aufgaben zeigt man leichter, als man sie beschreibt.

1. Wähle im Chat des Bots seinen Namen in der Kopfzeile, um das Bot-Panel zu öffnen. Wähle unter
   **Computer** **Öffnen** bei der Vorschau (sie erscheint beim Darüberfahren oder bei Tastaturfokus) oder
   **Aufwecken**, wenn er schläft.
2. Wähle **Aufgabe anlernen** und beschreibe das Ergebnis, das Du vorführen wirst, zum Beispiel „Exportiere
   die Liste dieser Woche aus dem CRM und lege sie im gemeinsamen Ordner ab“.
3. Wähle **Aufnahme starten** und führe die Aufgabe auf dem Bildschirm des Bots aus. Der Bot sieht zu, handelt
   aber nicht. Tippe Passwörter mit **Geschützte Eingabe**, damit sie nicht aufgenommen werden.
4. Wähle **Anlernen beenden**.

<!-- nicht geprüft: Bild fehlt (skills-teach-task), braucht einen laufenden Computer-Anbieter; die Screenshot-Instanz nutzt Platzhalter-Computer -->

Der Bot legt eine Karte **Draft skill** ab mit den Schritten, die er gelernt hat, wann sie
anzuwenden sind, was zu prüfen ist und wann er Dich zuerst fragt. Ändere, was nicht stimmt, und wähle dann
**Speichern**. **Test** führt den Skill einmal aus, und **Zur Routine hinzufügen** legt ihn auf einen
Zeitplan.

<!-- nicht geprüft: Bild fehlt (skills-draft-card), braucht ein Modell, das einen Skill entwirft -->

Aufgabe anlernen gibt es in der Web- und der Desktop-App, nicht auf dem Handy.
