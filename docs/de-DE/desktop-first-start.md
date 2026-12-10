<!-- PaiBot-eigene Seite (keine Übersetzung). -->

# Erster Start der Desktop-App (Mac und Windows)

[English](../desktop-first-start.md)

Die Downloads von PaiBot für Mac und Windows tragen keine Code-Signatur von Apple oder Microsoft. Dein Computer
warnt dich deshalb beim ersten Öffnen. Diese Seite zeigt dir, wie du die App trotzdem öffnest und was bei
Updates anders ist.

## Wofür

Nutze diese Seite, wenn nach der Installation der Desktop-App eine dieser Meldungen erscheint:

- **Windows:** „Der Computer wurde durch Windows geschützt“.
- **Mac:** „PaiBot kann nicht geöffnet werden, da Apple nicht prüfen kann, ob die App Schadsoftware enthält“ oder
  „PaiBot ist beschädigt und kann nicht geöffnet werden“.

## So benutzt du es

Mach nur weiter, wenn du die App von der Seite
[GitHub-Releases](https://github.com/oliverhees/paibot/releases) von PaiBot geladen hast. Stammt die Datei von
irgendwo anders, lösche sie.

### Windows

1. Starte den heruntergeladenen Installer (`PaiBot-Setup-<Version>.exe`).
2. Erscheint das blaue Fenster „Der Computer wurde durch Windows geschützt“, wähle **Weitere Informationen**.
3. Wähle **Trotzdem ausführen**.
4. Der Installer läuft. Spätere Starts von PaiBot fragen nicht noch einmal.

### Mac

1. Öffne das Disk-Image und zieh PaiBot in **Programme**. Öffne PaiBot dann aus **Programme**. Die Warnung
   erscheint und PaiBot öffnet sich nicht. Wähle **Fertig** (nicht **In den Papierkorb legen**).
2. Öffne das Apple-Menü, dann **Systemeinstellungen**, dann **Datenschutz & Sicherheit**.
3. Scrolle zu **Sicherheit**. Wähle bei der Meldung zu PaiBot **Trotzdem öffnen**. Die Schaltfläche ist etwa eine
   Stunde nach deinem Öffnungsversuch da.
4. Gib das Passwort deines Macs ein und wähle **Öffnen**, wenn die Warnung wiederkommt.

Danach öffnet sich PaiBot per Doppelklick.

Meldet der Mac, PaiBot **sei beschädigt und könne nicht geöffnet werden**, trägt der Download eine
Quarantäne-Markierung, die ihn sperrt. Öffne das **Terminal**, gib einmal diesen Befehl ein und öffne PaiBot
danach noch einmal:

```sh
xattr -dr com.apple.quarantine /Applications/PaiBot.app
```

Der Befehl entfernt nur die Quarantäne-Markierung von der App und allem darin. Führe ihn nur für ein PaiBot aus,
das du von der Releases-Seite geladen und geprüft hast (siehe **Download prüfen** unten).

### Download prüfen

Weil das System für die Datei nicht bürgen kann, prüfst du sie selbst. Zwei Prüfungen haben verschiedene Aufgaben:

- **Echt:** Führe mit der [GitHub CLI](https://cli.github.com/)
  `gh attestation verify <Datei> --repo oliverhees/paibot` aus. Sie bestätigt, dass die Datei vom Release-Workflow
  von PaiBot gebaut wurde. Diese Prüfung belegt, dass die Datei die echte ist.
- **Vollständig:** Jedes Release hat eine Datei `SHA256SUMS`. Lade sie neben den Installer von der Seite
  [GitHub-Releases](https://github.com/oliverhees/paibot/releases) und vergleiche die Prüfsumme mit der Zeile für
  deine Datei. Passt sie, zeigt das nur, dass der Download vollständig ankam; wer die Datei austauschen kann,
  könnte auch `SHA256SUMS` austauschen.
  - Windows (PowerShell): `Get-FileHash .\PaiBot-Setup-<Version>.exe -Algorithm SHA256`
  - Mac (Terminal): `shasum -a 256 <Datei>.dmg`

## Einstellungen

In PaiBot gibt es nichts einzustellen. Die Warnungen kommen vom System:

- **Mac:** Unter **Systemeinstellungen → Datenschutz & Sicherheit → Sicherheit** stehen die Apps, die du erlaubt hast.
- **Windows:** **Windows-Sicherheit → App- & Browsersteuerung → Intelligente App-Kontrolle** (siehe unten).

## So funktioniert es

Mac und Windows prüfen, woher eine App kommt. Eine App, die ein bekannter Entwickler signiert hat und die Apple
oder Microsoft kennen, läuft ohne Meldung. Die Downloads von PaiBot für Mac und Windows sind nicht so signiert.
Deshalb fragt das System einmal nach, ob du der Datei vertraust.

### Updates

- **Windows:** PaiBot sucht nach Updates, lädt sie im Hintergrund und bietet wie gewohnt **Update installieren**
  an. Die App hat keine Herausgeber-Signatur, mit der sich ein Update vergleichen ließe. Sie prüft deshalb jedes Update
  vor der Installation gegen den eigenen Update-Schlüssel von PaiBot und verwirft eines, das nicht passt.
- **Mac:** Die automatische Installation funktioniert nicht. macOS erlaubt einer App nur dann, sich selbst zu
  ersetzen, wenn beide Versionen dieselbe Entwickler-Signatur tragen. PaiBot kann melden, ein Update **konnte nicht
  überprüft werden**. Lade zum Aktualisieren das neue `.dmg` von der Seite
  [GitHub-Releases](https://github.com/oliverhees/paibot/releases), beende PaiBot, zieh das neue PaiBot in
  **Programme** und ersetze das alte. Bestätige den ersten Start danach noch einmal wie oben.
- **Linux:** nicht betroffen. Linux-Updates nutzen dieselbe Prüfung.

## Grenzen

- Für die Schritte brauchst du ein Konto, das Sicherheitseinstellungen ändern darf. Auf einem Computer, den ein
  Arbeitgeber verwaltet, kann ein Administrator sie verbieten.
- **Windows 11 mit eingeschalteter Intelligenter App-Kontrolle** blockiert Apps ohne Signatur. Microsoft
  beschreibt keinen Weg, eine einzelne App zuzulassen. PaiBot startet dann unsigniert nicht. Nutze PaiBot stattdessen
  im Browser oder warte auf die signierte Version.
- PaiBot schaltet für dich keinen Schutz ab.

## Fehlerbehebung

| Was du siehst | Was du tust |
| --- | --- |
| Windows zeigt kein **Trotzdem ausführen**, nur **Nicht ausführen** | Wähle zuerst **Weitere Informationen**; die Schaltfläche erscheint unter dem App-Namen. Fehlt sie weiter, verwaltet deine Organisation SmartScreen oder die Intelligente App-Kontrolle ist an (siehe Grenzen). |
| Der Mac zeigt kein **Trotzdem öffnen** | Versuche PaiBot noch einmal zu öffnen und öffne danach **Datenschutz & Sicherheit** erneut. Die Schaltfläche bleibt nur etwa eine Stunde. |
| „PaiBot ist beschädigt und kann nicht geöffnet werden“ | Führe im Terminal `xattr -dr com.apple.quarantine /Applications/PaiBot.app` aus und öffne PaiBot noch einmal. Zieh PaiBot vorher in **Programme**. |
| Das Mac-Update meldet, es konnte nicht überprüft werden | Installiere die neue Version von Hand, wie unter Updates beschrieben. |
| Du bist nicht sicher, ob die Datei echt ist | Lösche sie und lade sie noch einmal von der Seite [GitHub-Releases](https://github.com/oliverhees/paibot/releases). |

Zurück zur [Desktop-App](./desktop-app.md).
