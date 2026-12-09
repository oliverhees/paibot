<!-- Übersetzt aus docs/self-host-webhooks.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Webhooks in einem privaten Netzwerk

[English](../self-host-webhooks.md)

Viele Installationen laufen in einem privaten Netzwerk (einem Tailnet, einem LAN oder einem VPN). `API_URL` ist dann
aus dem Internet nicht erreichbar. Dienste von außen können dann nichts an PaiBot zustellen: Bot-Webhooks,
Git-Ereignisse, Messaging-Apps, Telefonanrufe, Meeting- und Kalenderereignisse, und Weiterleitungen eingehender E-Mails.

PaiBot kann genau diese eingehenden Routen unter einer eigenen öffentlichen Adresse veröffentlichen. Anmeldung, Web-App
und API bleiben privat. Ab Werk ist das aus.

## Den Haupt-Hostnamen privat halten

Jedes Zertifikat, das eine öffentliche Zertifizierungsstelle ausstellt, landet in öffentlichen
Certificate-Transparency-Logs. Scanner beobachten diese Logs und probieren neue Namen aus. Halte den eigenen Hostnamen
der App aus dem Internet und aus diesen Logs heraus. Gib dem öffentlichen Eingang einen nichtssagenden Namen, der einem
Scanner nichts verrät.

## So funktioniert es

Ist `INGRESS_PROVIDER` gesetzt, öffnet die API einen zweiten Port, `3101` (`INGRESS_PORT`). Er beantwortet nur
eingehende Zustellungen und gibt für jeden anderen Pfad `404` zurück. Die eingehenden Routen sind ein markierter
Abschnitt in der Liste der API-Routen, die ohne Sitzung antworten. Ein Test schlägt fehl, wenn ein Webhook außerhalb
dieses Abschnitts in die Liste kommt. Ein Ingress-Anbieter leitet dann eine öffentliche Adresse an diesen Port weiter,
nie an den App-Port.

Sobald eine öffentliche Adresse veröffentlicht ist, zeigen der Routinen-Editor, die Chatzeile einer Webhook-Routine und
`admin.js bot webhook-key` sie an. Dienste, bei denen PaiBot Callbacks registriert, nutzen sie ebenfalls. Ohne sie
nutzen sie weiter die eigene Adresse der App.

Jede eingehende Route prüft weiterhin ihren Aufrufer selbst (mit einem Bearer-Schlüssel, einer Signatur oder einem
gemeinsamen Geheimnis), genau wie unter der eigenen Adresse der App.

## Tailscale Funnel von einem eigenen Knoten

Der mitgelieferte Compose-Dienst `tailscale-ingress` ist ein eigener Knoten im Tailnet. Er veröffentlicht über
[Funnel](https://tailscale.com/kb/1223/funnel) nur den eingehenden Port. Der Knoten der App bleibt so nur im Tailnet
erreichbar.

1. Erlaube Funnel in der Tailnet-Richtlinie für den Knoten, zum Beispiel über ein Tag:

   ```json
   "nodeAttrs": [{ "target": ["tag:webhooks"], "attr": ["funnel"] }]
   ```

   HTTPS-Zertifikate müssen für das Tailnet eingeschaltet sein (DNS-Einstellungen).
2. Erstelle einen wiederverwendbaren Auth-Key mit diesem Tag.
3. Wähle einen nichtssagenden Knotennamen, etwa `q7x2m`. Er wird als `q7x2m.<tailnet>.ts.net` öffentlich und landet in
   den Zertifikat-Logs.
4. Trage in `.env` ein, mit dem DNS-Namen deines Tailnets aus der Admin-Konsole:

   ```bash
   INGRESS_PROVIDER=tailscale
   TAILSCALE_INGRESS_AUTH_KEY=tskey-auth-...
   TAILSCALE_INGRESS_HOSTNAME=q7x2m
   TAILSCALE_INGRESS_TAILNET=tail1234.ts.net
   COMPOSE_PROFILES=tailscale-ingress
   ```

   Nutzt du schon ein Profil, liste beide: `COMPOSE_PROFILES=updater,tailscale-ingress`.
5. Führe `docker compose --env-file .env -f docker-compose.images.yml up -d` aus und prüfe es dann:

   ```bash
   docker compose --env-file .env -f docker-compose.images.yml exec api \
     node dist/cli/admin.js webhooks check
   ```

Die API schreibt beim Start die Serve-Konfiguration des Knotens. Der Knoten übernimmt sie, sobald sie sich ändert.
`admin.js webhooks unpublish` stoppt die Weiterleitung bis zum nächsten Start der API. Um sie dauerhaft auszuschalten,
entferne `INGRESS_PROVIDER` und das Profil.

## Eigener Tunnel oder Portweiterleitung

Ein Cloudflare Tunnel, ein anderer Tunnel oder eine Portweiterleitung am Router funktionieren genauso: Leite eine
öffentliche HTTPS-Adresse an den eingehenden Port der API weiter (`http://api:3101` von einem Container im
Compose-Netzwerk aus), nie an den Web- oder App-Port. Nenne PaiBot dann die Adresse:

```bash
INGRESS_PROVIDER=manual
INGRESS_PUBLIC_URL=https://hooks.example.com
```

Eine Portweiterleitung am Router braucht den eingehenden Port auf dem Host. Veröffentliche nur diesen Port, zum
Beispiel in `docker-compose.override.yml`:

```yaml
services:
  api:
    ports:
      - "3101:3101"
```

Leite am Router nur diesen Port weiter, nie `3100` oder den Web-Port, denn die liefern die ganze App aus. Nutze für die
öffentliche Adresse einen eigenen Hostnamen, nicht den der App. `admin.js webhooks unpublish` kann einen Tunnel, den
PaiBot nicht selbst betreibt, nicht stoppen: Stoppe dann den Tunnel oder die Weiterleitung selbst.

## Prüfen

`admin.js webhooks check` gibt die öffentliche Adresse und drei Zeilen aus:

- **Provider**: ob der Anbieter die Adresse als veröffentlicht meldet.
- **Webhook route**: ob ein Webhook für einen unbekannten Bot diese Instanz erreicht (sie antwortet mit `401`).
- **Other paths**: ob die öffentliche Adresse alles andere ablehnt (sie antwortet mit `404`).

Schlägt eine davon fehl, endet der Befehl mit Status 1.
