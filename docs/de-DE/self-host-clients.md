<!-- Übersetzt aus docs/self-host-clients.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Apps und Clients

[English](../self-host-clients.md)

Verbinde die Mobile- und Desktop-Apps mit deinem Server und steuere Push, Client-Updates und was die Web-App laden darf.

## Mobile Clients verbinden

Die App für iOS und Android lässt sich zur Laufzeit auch auf einen selbst gehosteten Origin richten. Tippe auf dem Anmeldebildschirm auf **Eigenen Server verwenden** und gib denselben HTTPS-Origin wie `WEB_ORIGIN` ein (zum Beispiel `https://app.example.com`). Store-Builds nutzen weiterhin standardmäßig `EXPO_PUBLIC_API_URL`. Die Einstellung in der App überschreibt das für Leute, die ihre eigene API betreiben. Wechselst du den Server, wird das Gerät von jeder vorherigen Sitzung abgemeldet.

Die App akzeptiert einfaches `http://` nur für eine private IP, `localhost` oder einen `.local`-Namen. Docker Compose veröffentlicht den Web-Port aber standardmäßig nur auf Loopback. Für Zugriff im LAN folge [Ein Handy im selben Netzwerk verbinden](#ein-handy-im-selben-netzwerk-verbinden). Ein Hostname, den du über ein VPN wie WireGuard oder Tailscale erreichst, braucht HTTPS mit einem Zertifikat, dem das Handy vertraut: siehe [Ein Handy über Tailscale verbinden](#ein-handy-über-tailscale-verbinden), oder nutze eine echte Domain mit einem Let's-Encrypt-Zertifikat, das über eine DNS-Challenge ausgestellt wird.

Den Server **Dieser Computer** der Desktop-App erreicht ein Handy nicht. Siehe [Desktop-Server „Dieser Computer“](#desktop-server-dieser-computer).

Leitet ein Login-Gate vor der Domain die Server-Prüfung auf eine Anmeldeseite im Browser um, nutze in der App **Server → Header** mit eigenen Zugangsdaten für den Zugangs-Proxy. Einstellungen und Prüfungen stehen unter [Verbindung durch ein Login-Gate](./self-host-kubernetes.md#die-mobile-app-über-dasselbe-gate-verbinden). Ein Zugangsschlüssel ersetzt nicht die Anmeldung am PaiBot-Konto.

Native Apps brauchen eine Einstellung auf dem Server, bevor sie seine [Passkeys](./self-host-accounts.md#passkeys) nutzen können.

## Ein Handy im selben Netzwerk verbinden

Setze in der `.env` des Compose-Stacks `PAIBOT_WEB_BIND=0.0.0.0` (oder die LAN-IP des Hosts) und setze `WEB_ORIGIN`, `BETTER_AUTH_URL` und `API_URL` auf `http://<LAN-IP>:5173`. Ersetze `<LAN-IP>` durch die LAN-IP des Servers. Damit wird nur der Web-Port veröffentlicht. Die API und andere Ports bleiben auf Loopback. Hast du bei veröffentlichten Images `PAIBOT_WEB_PORT` geändert, nimm diesen Port statt `5173` in den Origins, in der Firewall-Regel und in der App-Adresse unten. Der Stack aus dem Quellcode nutzt Port `5173`.

Erstelle die Dienste mit `docker compose up -d` neu, mit denselben Optionen für Compose-Datei und Env-Datei wie bei deiner Installation. Erlaube in der Firewall des Hosts TCP-Port 5173 nur aus deinem LAN-Subnetz. Gib dann `http://<LAN-IP>:5173` in der App im Feld **Eigenen Server verwenden** ein.

Damit ist die Anmeldung über einfaches HTTP für alle im lokalen Netzwerk offen. Tailscale oder ein HTTPS-Reverse-Proxy ist die sicherere Wahl.

## Ein Handy über Tailscale verbinden

Tailscale kann den Stack mit veröffentlichten Images oder den Compose-Stack hinter HTTPS stellen, mit einem Zertifikat, dem Handys vertrauen, ohne einen Port zu öffnen. Nur Geräte in deinem Tailnet erreichen ihn. Schalte in der Admin-Konsole von Tailscale MagicDNS und HTTPS-Zertifikate für dein Tailnet ein, erstelle einen Auth-Key und ergänze in der `.env` (oder in den Umgebungsvariablen des Docker-Panels):

```bash
COMPOSE_PROFILES=tailscale
TAILSCALE_AUTH_KEY=tskey-auth-...
TAILSCALE_HOSTNAME=paibot
WEB_ORIGIN=https://paibot.<tailnet>.ts.net
BETTER_AUTH_URL=https://paibot.<tailnet>.ts.net
API_URL=https://paibot.<tailnet>.ts.net
PAIBOT_HOST=paibot.<tailnet>.ts.net
```

`<tailnet>` ist der DNS-Name deines Tailnets (zum Beispiel `tail1234`), und der erste Teil ist `TAILSCALE_HOSTNAME`. Nutzt du schon ein Profil, liste beide: `COMPOSE_PROFILES=updater,tailscale`. Ist `PAIBOT_HOST` schon ein anderer Name, trage den Tailnet-Namen stattdessen in `PAIBOT_ALLOWED_HOSTS` ein. Erstelle die Dienste mit `docker compose up -d` neu, mit denselben Optionen für Compose-Datei und Env-Datei wie bei deiner Installation. Der Dienst `tailscale` tritt deinem Tailnet als eigenes Gerät bei und stellt dort die Web-App bereit. Lass `PAIBOT_WEB_BIND` auf `127.0.0.1`. Die erste HTTPS-Anfrage kann ein paar Sekunden dauern, während das Zertifikat ausgestellt wird.

Schalte auf dem Handy Tailscale ein, tippe auf **Eigenen Server verwenden** und gib deinen `WEB_ORIGIN` ein, ohne Port und ohne Pfad.

Läuft Tailscale schon auf dem Host, erledigt `tailscale serve --bg 5173` dasselbe ohne das Profil. Nimm dann in den Einstellungen oben den Namen des Hosts (`<machine>.<tailnet>.ts.net`) und deinen `PAIBOT_WEB_PORT` statt `5173`, wenn du ihn geändert hast.

Willst du TLS stattdessen in deinem eigenen Reverse-Proxy beenden, schreibt `tailscale cert <machine>.<tailnet>.ts.net` ein Zertifikat und einen Schlüssel für diesen Namen. Nutzen Browser oder die Desktop-App für dieselbe Installation noch eine andere Adresse, trage sie in [`PAIBOT_EXTRA_AUTH_ORIGINS`](./self-host-configuration.md#paibot-über-eine-zweite-adresse-erreichen) ein.

## Desktop-Server „Dieser Computer“

Der Server, den die Desktop-App unter **Dieser Computer** betreibt, ist nur für diesen Computer da. Er lauscht auf Loopback (standardmäßig `http://127.0.0.1:45173`, oder auf einem anderen Loopback-Port, wenn dieser belegt ist), und die App setzt bei jedem Start ihre Origins auf diese Adresse. Er nimmt außerdem nur ein einziges Konto an und lockert einige Netzwerkeinstellungen, weil nichts anderes ihn erreichen kann. Ihn für andere Geräte freizugeben wird nicht unterstützt. Ein Handy kann sich also weder über das LAN noch über Tailscale mit ihm verbinden.

Für die Mobile-App betreibst du PaiBot mit den [veröffentlichten Images](./self-host.md#veröffentlichte-images-ohne-checkout) auf einem Server oder auf demselben Computer und verbindest das Handy wie oben beschrieben. Richte die Desktop-App mit **Bestehende Instanz** auf diesen Server.

## Push-Benachrichtigungen auf dem Handy

API und Worker senden Benachrichtigungen für iOS und Android über den Push-Dienst von Expo. Hat das Expo-Projekt [erweiterte Sicherheit für Push-Benachrichtigungen](https://docs.expo.dev/push-notifications/sending-notifications/#additional-security) eingeschaltet, braucht jeder Versand ein Access-Token. Ohne Token lehnt Expo alle Pushes ab. Erstelle ein Access-Token in dem Expo-Konto, dem das Projekt gehört, und setze es für beide Dienste:

```env
EXPO_ACCESS_TOKEN=replace-with-your-expo-access-token
```

Lass es leer, wenn die erweiterte Sicherheit aus ist. Ein fehlendes oder widerrufenes Token lässt den Push mit einem Fehler scheitern, der `EXPO_ACCESS_TOKEN` nennt. Das Token selbst wird nie geloggt.

### Eingehende Anrufe auf dem Handy

Eingehende Anrufe klingeln in der Mobile-App, solange sie offen ist. Registrierte Geräte bekommen außerdem einen ablaufenden Push mit hoher Priorität: eine native Anrufbenachrichtigung unter Android und eine zeitkritische Benachrichtigung unter iOS. Android nutzt die vorhandene Expo-Push-Einrichtung (einschließlich der Firebase-Konfiguration im nativen Build). Android 14 und neuer kann den Zugriff auf Vollbild-Benachrichtigungen verweigern. Der Anruf nutzt dann eine Heads-up-Benachrichtigung. Berechtigungen für Benachrichtigungen und Kanaleinstellungen gelten weiterhin.

Damit iOS auch gesperrt oder im Hintergrund klingelt, kannst du optional die VoIP-Zustellung über APNs auf API und Worker einrichten. Öffne in Apple Developer **Certificates, Identifiers & Profiles → Keys**, erstelle einen Schlüssel mit eingeschaltetem **Apple Push Notifications service (APNs)** für die App und lade seine `.p8`-Datei herunter. Richte diese Server-Geheimnisse über den normalen Umgebungs- oder Geheimnis-Manager deines Deployments ein:

| Einstellung             | Wert                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `APNS_VOIP_KEY_ID`      | `<APNS_KEY_ID>`                                                                            |
| `APNS_VOIP_TEAM_ID`     | `<APPLE_TEAM_ID>`                                                                          |
| `APNS_VOIP_PRIVATE_KEY` | Inhalt der `.p8`-Datei; wörtliche `\n`-Escapes werden akzeptiert                           |
| `APNS_VOIP_ENVIRONMENT` | `sandbox` für Entwicklungssignierung, `production` für TestFlight und App Store (Standard) |
| `APNS_VOIP_BUNDLE_ID`   | Deine iOS-Bundle-ID; Standard ist `com.paibot.app`                                         |

Live Activities nutzen dieselben APNs-Zugangsdaten für Aktualisierungen der Arbeitskarte. Wer selbst hostet und den App-Store-Build nutzt, bekommt keine Live Activities: Aktualisierungen zu senden braucht APNs-Zugangsdaten, die für die Bundle-ID der Store-App berechtigt sind, und die hast du als Selbst-Hoster nicht. Um sie einzuschalten, baue und signiere deine eigene iOS-App und richte die Geheimnisse oben für ihre Bundle-ID ein. Ohne Unterstützung durch den Server startet die App die Arbeitskarte nicht.

Der Adapter nutzt das Topic `<bundle identifier>.voip`. Behalte die Schlüssel auf dem Server. Lege sie nie in die App oder ins Repository. Schalte für die iOS-App-ID und das Provisioning-Profil Push Notifications und Background Modes (Voice over IP, Audio und Remote notifications) ein. Die Expo-App-Konfiguration deklariert diese Modi und die Fähigkeit für zeitkritische Benachrichtigungen. Entwicklungsprofile müssen das passende APNs-Entitlement und die passende Umgebung nutzen. Liefere einen neuen nativen Build aus: Ein JavaScript-Update über die Luft kann diese Fähigkeiten nicht hinzufügen. Die Registrierung bei PushKit ist unabhängig von der Erlaubnis für normale Benachrichtigungen.

Ohne APNs-Einrichtung, oder wenn die Zustellung über APNs scheitert, fällt iOS auf die Expo-Benachrichtigung zurück. Dieser Rückfall kann kein CallKit-Klingeln liefern, wenn iOS die App angehalten hat. Jeder VoIP-Push wird im nativen Code sofort an CallKit gemeldet. Ein abgelaufener Push wird gemeldet und sofort beendet. Wird der Anruf anderswo angenommen oder abgelehnt, bekommen Android-Geräte einen zweiten Push, der das Klingeln stoppt. iOS stoppt das Klingeln über die offene App. Ein VoIP-Push würde erneut klingeln, ein iPhone im Hintergrund klingelt also, bis der Anruf abläuft. Das Ablehnen vom Sperrbildschirm nutzt den angemeldeten Endpunkt zum Ablehnen. Seine Sitzung liegt im Schlüsselbund des Geräts, zugänglich nach dem ersten Entsperren und nur auf diesem Gerät, damit ein gesperrtes Handy den Anruf ablehnen kann. Beim Abmelden wird sie gelöscht und die Zustellung widerrufen. Die Nutzdaten enthalten nur die Anruf-ID, ID und Namen des Bots und den Ablaufzeitpunkt, nie Nachrichteninhalte oder Zugangsdaten.

Prüfe die Zustellung bei gesperrtem Bildschirm, das Annehmen, das Ablehnen, den Wechsel des Tokens und Wettläufe zwischen mehreren Geräten auf echten iOS- und Android-Geräten mit den passenden Push-Zugangsdaten. Simulatoren und Offline-Unit-Tests können weder die Zustellung über APNs noch die Push-Drosselung des Betriebssystems prüfen.

## Client-Updates

Jeder Web-Build ist nach der UTC-Zeit benannt, zu der er gebaut wurde (`YYYYMMDDHHMMSS`). Die Web-App sendet ihren Build bei jeder `/rpc`-Anfrage in `x-paibot-client-build` (`web/20261022093015`; die Mobile-App sendet `mobile/` und die Zeit, zu der ihr JavaScript-Bundle gebaut wurde). Die API antwortet mit dem Web-Build in ihrem eigenen Image in `x-paibot-build`. Ein offener Tab, der einen neueren Build sieht, lädt zu einem sicheren Zeitpunkt neu: wenn er verborgen ist, bei seiner nächsten Navigation oder nach ein paar Minuten Leerlauf ohne Eingabe.

Um alte Clients sofort abzulösen, setze `PAIBOT_MIN_CLIENT_BUILD` auf der API, zum Beispiel `web=20261022093015` oder `web=20261022093015,mobile=20261001000000`, und starte sie neu. Ältere Clients bekommen HTTP 426 `CLIENT_UPDATE_REQUIRED`: Die Web-App lädt neu, und die Mobile-App bietet ihr Update an. Den aktuellen Build liest du aus dem Header `x-paibot-build` jeder `/rpc`-Antwort. Anfragen, die keinen Build nennen, etwa Webhooks und API-Tools, werden nie abgewiesen. Ein fehlerhafter Wert wird nicht ignoriert, sondern verhindert den Start der API.

## Content-Security-Policy

Der Webserver sendet eine strenge Content-Security-Policy: Skripte und Verbindungen sind auf den eigenen Origin der App beschränkt. Fügt ein CDN vor der App ein Skript ein, etwa ein Analyse-Beacon, blockiert der Browser es, bis du seine Origins ergänzt. `PAIBOT_CSP_SCRIPT_SRC` erweitert `script-src`, und `PAIBOT_CSP_CONNECT_SRC` erweitert `connect-src`. Beide nehmen durch Leerzeichen getrennte `https://`-Origins, mit optionalem Port und vorangestelltem `*.`-Platzhalter (`https://*.example.com`). Schlüsselwörter wie `'unsafe-inline'`, reine Schemata, `*`, `http://`-Origins und Pfade werden abgelehnt, und der Webserver startet nicht, bis der Wert korrigiert ist. Starte den Web-Dienst neu, nachdem du einen der beiden geändert hast.

Cloudflare Web Analytics zum Beispiel lädt sein Skript von einem Host und meldet an einen anderen:

```bash
PAIBOT_CSP_SCRIPT_SRC=https://static.cloudflareinsights.com
PAIBOT_CSP_CONNECT_SRC=https://cloudflareinsights.com
```

Ergänze nur Origins, denen du vertraust: Ein Skript, das diese Einstellungen erlauben, läuft mit den Rechten des angemeldeten Nutzers.

Browser melden, was die Policy blockiert, an `/api/csp-report`. Die API schreibt pro Verstoß eine Warnung `csp.violation` mit der Direktive, dem blockierten Origin und dem Seitenpfad. Durchsuche deine Logs danach, um die zu ergänzenden Origins zu finden.

## Farben und Schriften

`PAIBOT_THEME` richtet den Web-Dienst auf eine JSON-Datei, die Farben und Schriften der Web-App überschreibt, auch in Desktop-Apps, die als **Bestehende Instanz** mit der Installation verbunden sind. Lass es leer, um das Standard-Aussehen zu behalten. Die Mobile-Apps und der Server **Dieser Computer** der Desktop-App behalten so oder so das Standard-Aussehen.

```json
{
  "dark": { "background": "#1A1714", "sidebar": "#14110F", "primary": "#E8B26A" },
  "light": { "background": "#FBF7F0", "primary": "#8A4B12" },
  "radius": "6px",
  "fonts": {
    "sans": "Onest, system-ui, sans-serif",
    "mono": "ui-monospace, monospace",
    "files": [{ "family": "Onest", "file": "fonts/Onest.woff2", "weight": "100 900" }]
  }
}
```

`dark` und `light` nehmen beliebige Farbnamen aus [`packages/ui-tokens/src/index.ts`](../../packages/ui-tokens/src/index.ts) (`ColorTokens` und `WebColorTokens`) mit einem Hex-Wert. Was du weglässt, behält seinen Standard. `sans` und `mono` sind Listen von Schriftfamilien. `radius` ist die Grundgröße der Ecken in `px` oder `rem` (Standard `0.75rem`). Kleinere und größere Ecken werden davon abgeleitet. Eine Schrift, die nicht auf jedem Gerät installiert ist, braucht ihre Datei unter `files` (`.woff2`, `.woff`, `.ttf` oder `.otf`, relativ zur Theme-Datei). Der Web-Dienst liefert sie von deiner eigenen Domain aus. Er liest die Datei bei jedem Seitenaufruf neu, ein Neuladen zeigt also deine Änderungen. Schriftdateien müssen im Ordner des Themes liegen. Eine Datei, die er nicht nutzen kann, wird mit einer Warnung `web.instance_theme_ignored` übersprungen, die das Problem nennt.

Mit Docker Compose bindest du den Ordner in den Web-Dienst ein:

```yaml
# docker-compose.override.yml
services:
  web:
    volumes:
      - ./theme:/theme:ro
```

```bash
PAIBOT_THEME=/theme/theme.json
```

`install-images.sh` legt diese Override-Datei automatisch darüber. Wo du Compose selbst startest, wie bei der [Produktionsinstallation](./self-host-production.md), ergänze `-f docker-compose.override.yml` nach der Basisdatei. Sonst findet der Web-Dienst das Theme nicht und zeigt das Standard-Aussehen.

## Menü-Links

`PAIBOT_NAV_LINKS` fügt dem Kontomenü Einträge hinzu, die eine Seite derselben Domain innerhalb der Web-App öffnen, etwa ein internes Tool, das dein Reverse-Proxy neben PaiBot ausliefert. Setze es auf der API:

```bash
PAIBOT_NAV_LINKS='[{"id":"clients","label":"Clients","path":"/ext/clients/"}]'
```

Jede `id` besteht aus Kleinbuchstaben, Ziffern und Bindestrichen und wird zu `/app/x/<id>`. `path` muss mit einem einzelnen `/` beginnen und darf nicht unter `/app`, `/api`, `/rpc`, `/novnc` oder `/health` liegen. Leite ihn in deinem Proxy vor der Auffangregel weiter, zum Beispiel mit `handle /ext/* { reverse_proxy office:8080 }` in `Caddyfile.prod`. Ein fehlerhafter Wert verhindert den Start der API.

Seiten öffnen sich in einer Sandbox mit undurchsichtigem Origin. Sie können also weder PaiBots Seiten lesen noch mit der Sitzung des angemeldeten Nutzers handeln. Das blockiert auch ihre eigenen Cookies und ihren Speicher. Ergänze `"trusted": true` an einem Link nur für einen Dienst, den du kontrollierst: Eine vertrauenswürdige Seite läuft mit den Rechten des angemeldeten Nutzers, wie ein Skript, das `PAIBOT_CSP_SCRIPT_SRC` erlaubt. Die Seite muss das Einbetten durch die App erlauben (`frame-ancestors 'self'`). Links erscheinen nur in der Web-App. Desktop- und Mobile-Apps blenden sie aus.
