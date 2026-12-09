<!-- Übersetzt aus docs/mobile-app.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Mobile App

[English](../mobile-app.md)

Chatte mit deinen Bots, beantworte ihre Fragen, sieh ihren Computern zu und nimm Anrufe an, alles
von deinem Handy aus.

## Installieren

- iPhone, iPhone Duo und iPad: App Store. <!-- weggelassen: Link – noch kein öffentlicher Store-Eintrag -->
- Android: Google Play. <!-- weggelassen: Link – noch kein öffentlicher Store-Eintrag -->

Du kannst auch im Kontomenü der Web- oder Desktop-App **Mobile App herunterladen** wählen.

![Das Kontomenü mit dem Eintrag für die Mobile App](../assets/screenshots/de/mobile-app-get-app.webp)

## Anmelden

Manche Builds der App, etwa die APK aus den Releases des Projekts, haben keine Server-Adresse
eingebaut. Beim ersten Start öffnet ein solcher Build sofort den Bildschirm **Server**. Das Feld ist
leer und zeigt ein Beispiel (`https://paibot.example.de`). Gib die Adresse deines PaiBot-Servers ein
und tippe auf **Speichern**. Die App prüft, ob der Server antwortet, merkt ihn sich und zeigt dann die
Anmeldung für ihn. Solange du keinen Server eingetragen hast, nimmt die App zu keinem Kontakt auf.
Um ihn später zu ändern, tippe auf dem Anmeldebildschirm auf **Eigenen Server verwenden**.
Entwicklungs-Builds starten weiter mit `http://127.0.0.1:3100`.

Um deinen Server zu nutzen, tippe auf dem Anmeldebildschirm auf **Eigenen Server verwenden** und gib
seine Adresse ein. Für einen Server in deinem lokalen Netzwerk folge
[Ein Handy im selben Netzwerk verbinden](./self-host-clients.md). Über Tailscale folge
[Ein Handy über Tailscale verbinden](./self-host-clients.md). Der Server **Dieser Computer** (englisch: This
computer) der Desktop-App ist von einem Handy aus nicht erreichbar. Siehe
[Desktop-Server „Dieser Computer“](./self-host-clients.md).

Eigene Server, zu denen du wechselst oder von denen du wegwechselst, stehen auf diesem Bildschirm.
So kannst du mit einem Tipp zurückwechseln. Die fünf zuletzt genutzten bleiben erhalten, der
aktuelle eingerechnet. Halte einen gedrückt, um ihn zu entfernen. Die App ist immer nur bei einem
Server angemeldet: Um einen anderen zu nutzen, melde dich ab, öffne auf dem Anmeldebildschirm den
Server-Bildschirm, wähle ihn und melde dich dort an. Beim Wechsel des Servers wird das Gerät beim
vorherigen abgemeldet, wie in [Apps und Clients](./self-host-clients.md) beschrieben.

## Was du tun kannst

- Mit Bots und Gruppen chatten, Fotos, Dateien oder Kamerabilder anhängen und sprechen statt
  tippen.
- Fragen und [Freigaben](./approvals.md) beantworten und Zugangsdaten speichern, nach denen ein Bot
  fragt.
- Das Profil eines Bots öffnen, um seinen **Computer** und seine Einstellungen zu sehen, oder zu
  **Routinen** gehen, um [eine Routine zu erstellen oder zu bearbeiten](./routines.md#auf-dem-handy).
- Den Computer eines Bots übernehmen, mit einer Bildschirmtastatur.
- Einen Bot anrufen oder rangehen, wenn ein Bot dich anruft. Siehe
  [Sprache und Anrufe](./voice-and-calls.md).
- Apps verbinden und Skills, Modelle, Stimme, Freigaben, Chat-Apps und deinen Tresor in den
  Einstellungen verwalten.

Wenn du zum ersten Mal etwas sendest, fragt die App um Erlaubnis, es mit den KI-Diensten zu teilen,
die dein Server nutzt. Du kannst das später unter **KI-Datenfreigabe** in den Einstellungen prüfen
oder widerrufen.

Auf einem iPad, einem aufgeklappten iPhone Duo oder einem Android-Tablet bleibt die Chatliste neben
dem geöffneten Chat.

Schalte **Haptisches Feedback** in den Einstellungen aus, wenn du keine Rückmeldung per Berührung
möchtest.

## Was nur im Web und auf dem Desktop geht

- [Eine Aufgabe zeigen und anlernen](./skills.md#eine-aufgabe-durch-zeigen-anlernen).
- [Deinen eigenen Computer nutzen](./desktop-app.md) mit Bots.

## Benachrichtigungen

Bots benachrichtigen dich, wenn sie fertig sind oder eine Eingabe brauchen. Das steuerst du pro Bot
mit **Wenn der Bot fertig ist oder eine Eingabe benötigt** in seinen Einstellungen.

Unter iOS zeigen Live Activities (Live-Aktivitäten) Bots bei der Arbeit auf dem Sperrbildschirm und
in der Dynamic Island. Mit dem App-Store-Build, der mit einem selbst gehosteten Server verbunden ist,
sind sie nicht verfügbar. Siehe [die Anforderungen an APNs](./self-host-clients.md).

Unter Android kannst du bei **Benachrichtigungen** in den Einstellungen auch wählen, welche Arten du
bekommst, einschließlich eines Live-Arbeitsstatus, solange ein Bot läuft.

## Kurzbefehle und Siri

Auf dem iPhone fügt PaiBot Aktionen zu Kurzbefehlen, Siri und der Action-Taste hinzu:

- **Message Bot** und **Ask Bot**: eine Nachricht senden. **Ask Bot** gibt
  auch die Antwort zurück.
- **Record Message**: sprechen, dann pausieren oder erneut drücken, um sie an
  den Bot zu senden, dessen Chat du zuletzt geöffnet hast. Der Fortschritt erscheint in der Dynamic
  Island und auf dem Sperrbildschirm.
- **Open Bot**, **Start Voice Chat** und **Run Routine**.

## Mit einem Bot teilen

Öffne unter iOS das Teilen-Blatt einer anderen App und wähle **PaiBot**, um Text, einen Link, Bilder
oder Dateien zu teilen. Wähle einen Bot, um den Chat mit dem geteilten Inhalt im Entwurf zu öffnen,
und prüfe ihn vor dem Senden.

Teile unter Android Text, Bilder, Audio, Video, PDFs oder Dateien aus einer anderen App mit PaiBot.
Wähle einen Bot, um den Chat mit dem geteilten Inhalt im Entwurf zu öffnen, und prüfe ihn vor dem
Senden.
