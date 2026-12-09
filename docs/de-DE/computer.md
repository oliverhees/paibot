<!-- Übersetzt aus docs/computer.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Der Computer des Bots

[English](../computer.md)

Jeder Bot hat einen echten Computer mit Browser, Terminal, Dateien und Desktop. So kann er Arbeit erledigen, für die ein
Chat allein nicht reicht.

## Beim Arbeiten zusehen

Im Web und auf dem Desktop wählst Du oben in seinem Chat den Namen des Bots und findest im Bot-Bereich **Computer**.
Die Vorschau zeigt den laufenden Bildschirm neben dem Chat. Wähle bei der Vorschau **Öffnen** für die Ansicht im
ganzen Fenster, oder **Aufwecken**, wenn der Computer schläft. Der Computer startet auch von selbst, wenn der Bot ihn
braucht, und geht in den Ruhezustand, wenn nichts zu tun ist. In der Ansicht im ganzen Fenster lädt **Screenshot
speichern** ein Bild herunter, das zeigt, was der Bildschirm gerade zeigt, zum Beispiel einen Code oder einen Fehler,
den Du behalten willst.

Auf dem Handy tippst Du oben in seinem Chat auf den Namen des Bots, um sein Profil zu öffnen, und dann auf **Computer**.

![Das Bot-Panel neben dem Chat mit der Vorschau des Computers](../assets/screenshots/de/computer-preview.webp)

## Die Kontrolle übernehmen

Wähle **Kontrolle übernehmen**, um den Bildschirm selbst zu nutzen, zum Beispiel um Dich auf einer Seite anzumelden.
Die Kopfzeile zeigt **You have control**, bis Du **Release control** (auf dem Handy **Release**) wählst.

<!-- nicht geprüft: Bild fehlt (computer-take-control), braucht einen laufenden Computer-Anbieter; die Screenshot-Instanz nutzt Platzhalter-Computer -->

Wenn der Bot auf etwas stößt, das nur Du tun kannst, etwa ein CAPTCHA oder einen Code, der per SMS auf Dein Handy
kommt, bittet er Dich, zu übernehmen. Die Kopfzeile zeigt **Braucht dich**. Erledige den Schritt und wähle dann
**Ich bin fertig**, oder **Überspringen**, damit der Bot ohne ihn weitermacht.

> [!TIP]
> Der Bot soll sich beim nächsten Mal selbst anmelden? Bitte ihn, die Anmeldung zu speichern. Siehe
> [Wiederverwendbare Zugangsdaten](./bot-secrets.md).

## Team oder Privat

In den Einstellungen des Bots unter **Erweitert** steht **Computer** auf **Team** oder **Privat**.

- **Team** (Standard): Die Bots im [Space](./spaces.md) teilen sich einen Team-Computer mit denselben Dateien und
  installierten Werkzeugen. Jeder Bot bekommt einen eigenen Bildschirm und Browser, und Seiten, bei denen Du Dich
  anmeldest, werden an die anderen Bots weitergegeben.
- **Privat**: Der Bot bekommt einen eigenen Computer. Nutze das, wenn Dateien oder Anmeldungen nicht mit anderen Bots
  geteilt werden dürfen.

## Computer auf Deinem eigenen Boat-Konto laufen lassen

Hast Du ein [Boat](https://boat.dev)-Konto, können Deine Team-Computer dort laufen statt auf den Maschinen, die PaiBot
bereitstellt. Boat berechnet Dir die Laufzeit.

1. Öffne **Einstellungen → Computer**.
2. Wähle unter **New computers run on** **Boat** und dann **Sign in to Boat**.
3. Prüfe bei Boat, was PaiBot anfragt, und wähle **Allow** (Erlauben).

<!-- nicht geprüft: Bild fehlt (computer-boat), braucht einen laufenden Computer-Anbieter; die Screenshot-Instanz nutzt Platzhalter-Computer -->

Jeder Team-Computer zieht beim nächsten Start mit seinen Dateien auf Dein Boat-Konto um. Private Computer bleiben auf den
Maschinen von PaiBot. Die Computer erscheinen in Deinem Boat-Konto wie jede andere Sandbox. PaiBot kann nur die löschen,
die es selbst angelegt hat.

Zum Beenden wähle unter **New computers run on** den Eintrag **Standard**. PaiBot meldet sich sofort bei Boat ab, und
Deine Computer laufen beim nächsten Start wieder auf den Maschinen von PaiBot. Beendet Boat die Anmeldung, zeigen die
Einstellungen **Sign in to Boat again**.

Bei einem selbst gehosteten Server schaltet der Betreiber das zuerst ein. Siehe
[Computer-Anbieter](./self-host-sandbox-providers.md).

## Dateien

Bots speichern ihre Arbeit auf dem Computer und schicken Dir die Ergebnisse als Dateien im Chat. Jede Datei, die ein
Bot geschickt hat, findest Du auch unter **Artefakte** im Kontomenü.

Bitte einen Bot, einen Screenshot seines eigenen grafischen Computers an einen PaiBot-Chat anzuhängen, oder nimm die
Bitte in eine Routine auf. Der Bot macht einen frischen Screenshot, wenn er `attach_file` mit `screenshot: true`
aufruft. Das Bild erscheint als gewöhnlicher Anhang im Web, auf dem Desktop und auf dem Handy, mit denselben
Zugriffsregeln, Freigaben und Größengrenzen. Jeder, der auf den Anhang zugreifen kann, sieht alles, was auf dem
Screenshot zu sehen ist, auch vertrauliche Informationen auf dem Bildschirm.
Startet ein Lauf durch eine Anfrage von außen oder liest er Inhalte von außen, geht das Teilen eines Screenshots durch
die Freigabe und wird im Modus „Nie fragen“ blockiert.

Damit ein Bot auf geänderte Dateien reagiert, nutze eine [Routine](./routines.md), die einen Ordner beobachtet.

## Einen Computer reparieren

Im Web und auf dem Desktop öffnest Du den Computer des Bots. Kann sich der Bildschirm nicht verbinden, versuche
**Bildschirm erneut laden**. Ist eine Reparatur möglich, erscheint ihr Knopf bei der Fehlermeldung.

Auf dem Handy öffnest Du das Profil des Bots und wählst **Bearbeiten**, dann **Erweitert**. Ist der Computer in einem
Fehlerzustand, erscheint dort eine Reparaturaktion.

- **Computer wiederherstellen** baut den Computer neu auf und stellt den zuletzt gespeicherten Arbeitsbereich wieder
  her. Nicht gespeicherte Arbeit kann verloren gehen.
- **Computer zurücksetzen** stellt den zuletzt gespeicherten Arbeitsbereich wieder her. Nicht gespeicherte Arbeit geht
  verloren.

## Deinen eigenen Computer nutzen

In der [Desktop-App](./desktop-app.md) können Bots auch Befehle ausführen und Apps auf dem Computer nutzen, auf dem die
App installiert ist. Schalte **Bots diesen Computer nutzen lassen** in **Einstellungen → Computer** unter
**Deine Geräte** ein. Das funktioniert mit einem HTTPS-Server, mit dem Du Dich verbindest, und mit einem Loopback-Server.
Apps auf dem Bildschirm zu nutzen funktioniert auf Mac und Windows; auf einem Mac erlaubst Du PaiBot in den
Systemeinstellungen unter **Accessibility** (Bedienungshilfen) und **Screen Recording** (Bildschirmaufnahme).

In jedem [Freigabemodus](./approvals.md) fragt ein Bot, bevor er eine App in einem Space zum ersten Mal nutzt, und bei
einem verbundenen Server auch vor seinem ersten Befehl dort, es sei denn, eine Regel „Blockieren“ lehnt es ab.
**In diesem Space erlauben** gilt für den Rest dieses Spaces, in jedem Chat. Bots nutzen Deine Apps nur in Chats, die
Du mit Deinen eigenen Bots startest, nie aus Routinen oder Nachrichten anderer Personen.

> [!WARNING]
> Ein Bot mit Zugriff auf Deinen Computer kann Deine Dateien lesen und Programme als Du ausführen. Schalte das nur für
> einen Computer ein, den Du Deine Bots unbeaufsichtigt nutzen lassen würdest.
