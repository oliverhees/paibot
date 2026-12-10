<!-- Übersetzt aus docs/desktop-app.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Desktop-App

[English](../desktop-app.md)

Die Desktop-App für Mac, Windows und Linux führt dasselbe PaiBot aus wie das Web und kann auch
alles auf deinem eigenen Computer ausführen.

## Installieren

Lade sie aus den [GitHub-Releases](https://github.com/oliverhees/paibot/releases) herunter. Das
Linux-AppImage braucht FUSE 2.

Die Downloads für Mac und Windows sind nicht code-signiert. Dein Computer warnt dich deshalb beim ersten Öffnen.
[Erster Start der Desktop-App](./desktop-first-start.md) zeigt, wie du sie trotzdem öffnest.

## Einen Server wählen

Beim ersten Öffnen fragt die App, welchen Server sie nutzen soll:

- **Dieser Computer** (englisch: This computer): Betreibe dein eigenes PaiBot lokal in Docker. Ist Docker
  nicht installiert, bietet die App den Download von Docker Desktop an (Docker Engine unter Linux)
  und macht von selbst weiter, sobald Docker installiert und geöffnet ist. Ist Docker installiert,
  aber gestoppt, öffnet die App es. Alles, auch die Computer deiner Bots, läuft dann auf deiner
  Maschine. Der Server gehört nur dir: Sobald du dein Konto erstellt hast, nimmt er kein weiteres
  an. Nur dieser Computer kann ihn erreichen, die mobile App kann sich also nicht mit ihm verbinden
  ([Details](./self-host-clients.md)).
- **Bestehende Instanz** (englisch: Existing instance): Verbinde dich mit einem PaiBot-Server, den du oder
  dein Team schon betreibt. Gib seine **Serveradresse** (englisch: Server address) ein und wähle
  **Verbindung prüfen** (englisch: Check connection).

Um später zu wechseln, nutze **PaiBot-Server wechseln …** (englisch: Change PaiBot Server…) im App-Menü (Cmd+Shift+K, oder Ctrl+Shift+K unter
Windows und Linux).

> [!NOTE]
> Ein lokaler Server läuft weiter, nachdem du die App beendet hast, damit Routinen weiter laufen. Wähle
> **Beenden und Bots stoppen** (englisch: Quit and Stop Bots) im App-Menü, um ihn herunterzufahren.

## Bots diesen Computer nutzen lassen

Die Desktop-App kann Bots Zugriff auf den Computer geben, auf dem sie läuft, damit sie Befehle ausführen und mit deinen
Dateien arbeiten.

- Bei **Dieser Computer** fragt die App **Wo sollen Bots ausgeführt werden?** Wähle **Docker**, damit Bots in
  ihren eigenen isolierten Computern bleiben, oder **Use this Mac** (unter Windows und Linux: **Use this computer**), damit
  sie direkt auf deinem arbeiten. **Computerzugriff …** (englisch: Computer Access…) im App-Menü ändert das später, und
  **Zugriff auf lokalen Computer widerrufen** (englisch: Revoke Local Computer Access) schaltet es aus.
- Bei jedem HTTPS-Server oder einem Loopback-Server schalte **Bots diesen Computer nutzen lassen**
  unter **Einstellungen → Computer** bei **Deine Geräte** ein. Dein Computer erscheint dort dann als **Verbunden** oder
  **Offline**. Der Zugriff gehört zu dem Konto, das ihn eingeschaltet hat, und endet, wenn dieses Konto sich
  abmeldet, sein Passwort zurücksetzt oder sich überall abmeldet. Meldest du dich wieder beim selben Konto an,
  wird er ohne erneute Nachfrage wiederhergestellt.
  <!-- nicht geprüft: Bild fehlt (desktop-app-your-devices), nur in der Desktop-App -->

In beiden Fällen fragt die App **Bots die Nutzung dieses Computers erlauben?** (englisch: Allow bots to use this computer?), bevor der Zugriff gewährt wird. Siehe
[Der Computer des Bots](./computer.md#deinen-eigenen-computer-nutzen).

> [!WARNING]
> Mit **Use this Mac** können Bots Befehle ausführen, ohne zu fragen. Wähle es nicht für einen Server, den andere
> nutzen.

## Updates

Die App sucht nach Updates und lädt sie im Hintergrund herunter. Ist eines bereit, erscheint unten in der Seitenleiste ein
Knopf **Update installieren**, oder wähle **Neu starten** (englisch: Restart), wenn du gefragt wirst.
**Nach Updates suchen …** (englisch: Check for Updates…) im App-Menü sucht sofort.

## Diktieren

Auf einem Mac nutzt das Diktieren die eigene Spracherkennung des Macs, es funktioniert also ohne
[Stimm-Anbieter](./voice-and-calls.md). Hast du die Berechtigungsabfrage abgelehnt, erlaube PaiBot unter
**Speech Recognition** (Spracherkennung) und **Microphone** (Mikrofon) in den Systemeinstellungen.

## Tastenkürzel

Windows und Linux nutzen Strg, wo macOS Cmd nutzt. Drücke Cmd+/, um alle Tastenkürzel zu sehen, die dort funktionieren, wo
du gerade bist.

- Cmd+N: einen Bot, eine Gruppe oder einen Space erstellen.
- Cmd+Shift+N (Desktop-App): einen Gruppenchat starten.
- Cmd+K: das Befehlsmenü öffnen, um zu einem Bot, einer Seite oder Einstellung zu springen oder eine Aktion auszuführen.
- Cmd+Shift+A (Desktop-App): Apps verbinden.
- Cmd+Shift+M: das Modell des Chats wählen, wenn das Modell neben Senden angezeigt wird.
- Cmd+Shift+E: zur nächsten Denkstufe des Modells wechseln.
- Cmd+Shift+, : die Chatdetails öffnen.
- Cmd+I: zum Nachrichtenfeld springen.
- Cmd+D in einem leeren Nachrichtenfeld: diktieren. Drücke es erneut, um zu senden.
- Cmd+1 bis Cmd+9 (Desktop-App): einen der ersten neun Bots in der Seitenleiste öffnen.
- Ctrl+Tab / Ctrl+Shift+Tab (Desktop-App): zum nächsten oder vorherigen Bot wechseln.
- Cmd/Ctrl+Shift+Down / Cmd/Ctrl+Shift+Up (Browser): zum nächsten oder vorherigen Bot wechseln.
- Cmd+[ / Cmd+] (Alt+Left / Alt+Right unter Windows und Linux, Desktop-App): zurück oder vorwärts gehen.
- Cmd+F (Desktop-App): Text im geöffneten Chat suchen.
- Cmd+Shift+F (Desktop-App): in der Seitenleiste nach Bots suchen.
- Cmd+B: die Seitenleiste ein- oder ausblenden.
- Cmd+, (Desktop-App): die Einstellungen öffnen.
- Esc im Nachrichtenfeld: die Antwort des Bots stoppen.
- Tippen außerhalb eines Textfelds beginnt eine Nachricht.

Das Dock-Symbol zeigt eine Zahl ungelesener Chats als Abzeichen.
