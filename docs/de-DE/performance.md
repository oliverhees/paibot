<!-- Übersetzt aus docs/performance.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Leistungsmessungen für den Desktop

[English](../performance.md)

PaiBot misst den Produktions-Renderer von Vite in einem gepackten Electron-Verzeichnis-Build gegen eine
wegwerfbare Postgres-Datenbank, die geskriptete Agent-Laufzeit und die Fake-Sandbox. Es werden kein Anbieterkonto
und keine Produktionsdaten genutzt.

Starte eine Ausgangsmessung aus einem lokalen Conductor-Arbeitsbereich mit verfügbarem Docker:

```sh
pnpm perf:desktop -- --label=before
```

Der Befehl nutzt `CONDUCTOR_PORT` und den nächsten zugeteilten Port für seine Web- und API-Server. Berichte
werden nach `.context/performance/<label>.json` und `.md` geschrieben und bleiben lokal im Arbeitsbereich.
Ändere die Zahl der Messungen für Kalt- und Warmstart, wenn du schnell iterierst:

```sh
pnpm perf:desktop -- --label=quick --samples=2
```

So vergleichst du gepackte Assets mit entfernt geladenen Assets bei einer deterministischen Netzwerkverzögerung:

```bash
pnpm perf:desktop -- --label=remote-80ms --asset-delay=80 --remote-renderer
pnpm perf:desktop -- --label=bundled-80ms --asset-delay=80 --skip-build
```

Auf macOS vergleichst du Zerstören und Neuerstellen mit dem behaltenen warmen Fenster so:

```bash
pnpm perf:desktop -- --label=reopen-destroyed --disable-warm-window
pnpm perf:desktop -- --label=reopen-retained --skip-build
```

Hast du ein leistungsrelevantes Verhalten geändert, zeichne einen weiteren Bericht auf und vergleiche beide:

```sh
pnpm perf:desktop -- --label=after
pnpm perf:compare .context/performance/before.json .context/performance/after.json
```

## Begriffe

- **Start mit kaltem Cache** nutzt eine frische Kopie eines angemeldeten Profils und leert vor der Navigation
  die HTTP- und Code-Caches von Chromium. Das ist kein Kaltstart des Dateisystems des Betriebssystems.
- **Warmstart** beendet Electron vollständig und startet es neu, mit dem vorbereiteten Profil und den Caches.
- **Shell nutzbar** heißt, die angemeldeten Bots und der aktive Thread mit 100 Nachrichten sind übernommen und
  gezeichnet.
- **Einstellungen gezeichnet/fertig** trennt das Zeichnen der React-Inhalte vom Ende des Panel-Übergangs.
- **Tippen** misst vom Tastendruck bis zum nächsten Animations-Frame, mit einem eingehängten Verlauf aus 100 Nachrichten.
- **CPU/Speicher im Leerlauf** misst 12 Sekunden lang jede Sekunde. Die Summe des Working-Set-Speichers wird
  zusammen mit den Rohwerten je Prozess behalten. Working Sets von Chromium können geteilte Seiten doppelt zählen.
- **Streaming** treibt den echten Abonnement- und Reducer-Weg mit geskriptetem Fortschritt alle 50 ms an.

CPU- und Startmessungen zur Laufzeit sind nur informativ, bis genug Messungen auf einem festen Mac vorliegen.
Bundle-Größen sind deterministisch genug für automatische Regressionsprüfungen. Halte Hardware, Plattform und
Build-Modus fest. Ein Vergleich, der absichtlich Electron oder den Renderer-Modus ändert, misst das
gemeinsame Ergebnis der Umstellung. Er kann die Änderung keiner der beiden Schichten allein zuordnen.

## Leistungs-Scorecard für das Web

`pnpm perf:web-chat` misst den Produktions-Web-Build gegen einen vorbereiteten Chat in headless Chromium,
offline wie die Desktop-Messung. Neben Scrollen und Streaming misst es, was Menschen spüren:
erstes Zeichnen und einen nutzbaren Chat beim kalten Öffnen, das Öffnen eines anderen Chats, das Zurückwechseln zu einem geladenen
Chat, das Öffnen eines Chats in einem anderen Space, die Arbeit im Haupt-Thread je Tastendruck und je Schritt beim Ändern der Größe, die
CPU des Haupt-Threads im Leerlauf und den JS-Heap. Jeder Durchlauf beginnt mit nicht aufgezeichneten Aufwärmrunden.

```sh
pnpm perf:web-chat --label=local --sizes=100 --samples=5
pnpm perf:web-chat check .context/performance/web-chat-local.json
```

`check` vergleicht die Mediane für die größte Thread-Größe mit festen Budgets und endet mit einem Wert ungleich Null,
wenn ein Messwert darüber liegt. Das Öffnen eines nicht zwischengespeicherten Chats oder eines Chats in einem anderen Space hat ein Budget von 200 ms.
Das Zurückwechseln zu einem zwischengespeicherten Chat hat ein Budget von 100 ms. Tippen und Größe ändern haben je ein Budget von einem Frame
(16 ms) für Arbeit im Haupt-Thread. Der nächtliche Prüf-Workflow führt beide Befehle auf einem
von GitHub gehosteten Ubuntu-Runner aus, schreibt die Tabelle in die Job-Zusammenfassung und behält den JSON-Bericht als
Artefakt. Desktop und Mobil sind noch nicht auf der Scorecard.

## Mobil

`pnpm perf:mobile-stack` startet ein wegwerfbares Postgres und die lokale Offline-API und legt dann ein bezahltes
Testkonto an, das das Onboarding schon hinter sich hat, mit Chats aus 100 Nachrichten in zwei Spaces. Es gibt die URL aus, die die App nutzen soll,
sowie E-Mail und Passwort für die Anmeldung, und läuft bis Strg-C.

```sh
pnpm perf:mobile-stack
pnpm perf:mobile-stack --delay=1000
```

`--delay=<ms>` setzt einen kleinen Proxy vor die API, der jede Anfrage so lange festhält, bevor er
sie weiterleitet. So siehst du, wie sich die App bei einer langsamen Verbindung verhält. Antworten, auch der Live-
Benachrichtigungsstrom, laufen unverändert durch. `--port=<n>` verschiebt die API (Standard 3120; der Proxy
nutzt den nächsten Port).

Baue eine Release-App für den Simulator, die auf die ausgegebene URL zeigt, und melde dich dann mit **Passwort** an:

```sh
EXPO_PUBLIC_API_URL=<printed URL> pnpm --filter @paibot/mobile exec expo run:ios --configuration Release
```

Simulatoren laufen auf einem entfernten Mac. Die API lauscht nur auf Loopback. Starte den Stack also auf diesem Mac oder
leite den ausgegebenen Port dorthin weiter (`ssh -R <port>:127.0.0.1:<port> <mac>`).
