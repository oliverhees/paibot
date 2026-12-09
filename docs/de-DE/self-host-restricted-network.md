<!-- Übersetzt aus docs/self-host-restricted-network.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Selbst hosten in eingeschränkten Netzwerken

[English](../self-host-restricted-network.md)

Nutze einen Spiegel, den du kontrollierst, oder kopiere Dateien vorher, wenn GitHub oder Container-Registries nicht
erreichbar sind. Diese Einstellungen ändern nur die Downloads. Modell-Anbieter und Anbieter entfernter Computer
brauchen weiterhin Netzwerkzugang.

| Fehler                                             | Einstellung oder Schritt                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Installer lässt sich nicht laden                   | Lade ihn von deinem Spiegel oder kopiere ihn lokal                                       |
| Compose-Dateien lassen sich nicht laden            | `PAIBOT_DOWNLOAD_BASE`, `--local` oder `PAIBOT_DOWNLOAD_SKIP_EXISTING=1`                 |
| App- oder Computer-Images lassen sich nicht ziehen | `PAIBOT_IMAGE`, `PAIBOT_IMAGE_TAG`, `PAIBOT_COMPUTER_IMAGE`, `PAIBOT_COMPUTER_IMAGE_TAG` |
| Postgres oder busybox lassen sich nicht ziehen     | `POSTGRES_IMAGE`, `BUSYBOX_IMAGE` oder `registry-mirrors` des Docker-Daemons             |

## Installer-Skript

Ist raw GitHub nicht erreichbar, lade den Installer von deinem Spiegel:

```bash
export PAIBOT_INSTALLER_URL=https://example.com/mirror/paibot/infra/compose/install-images.sh
export PAIBOT_DOWNLOAD_BASE=https://example.com/mirror/paibot/infra/compose
mkdir -p paibot && cd paibot &&
curl -fsSL -o install-images.sh "${PAIBOT_INSTALLER_URL}" &&
bash install-images.sh --prepare-only
```

`PAIBOT_INSTALLER_URL` wählt das Skript für diesen curl-Befehl. `PAIBOT_DOWNLOAD_BASE` wählt die Compose-Dateien, die
dieses Skript lädt. Setze beide, wenn raw GitHub gesperrt ist.

## Compose-Dateien

Um `docker-compose.images.yml` und `.env.images.example` zu spiegeln, richte den Installer auf einen HTTPS-Spiegel von
`infra/compose`:

```bash
export PAIBOT_DOWNLOAD_BASE=https://example.com/mirror/paibot/infra/compose
bash install-images.sh --prepare-only
```

Schrägstriche am Ende werden entfernt. Adressen ohne HTTPS werden abgelehnt. Downloads werden begrenzt oft wiederholt.

So nutzt du Dateien, die schon im Arbeitsverzeichnis liegen:

```bash
# Place docker-compose.images.yml and .env.images.example in this directory first.
bash install-images.sh --local --prepare-only
# Equivalent environment setting:
PAIBOT_DOWNLOAD_SKIP_EXISTING=1 bash install-images.sh --prepare-only
```

Fehlende Dateien werden trotzdem geladen. `--prepare-only` erstellt die `.env`, ohne den Stack zu starten. Mach danach
mit den Image-Einstellungen und der Anleitung zum Starten weiter unten weiter.

Für eine Installation ohne Netz kopiere `docker-compose.images.yml` und `.env.images.example` ins Arbeitsverzeichnis
und lade alle nötigen Container-Images vorher auf den Docker-Host. Führe dann aus:

```bash
bash install-images.sh --offline
```

`--offline` bricht vor dem Aufruf von Compose ab, wenn eine der beiden nötigen Dateien fehlt, auch wenn es die `.env`
schon gibt. Es lädt nie Dateien und braucht kein curl. Es überspringt das Ziehen von Images und gibt beim Start
`--pull never` mit, wenn Compose das kann. Ältere Compose-Versionen starten wie bisher und geben eine Warnung aus,
wenn diese Option fehlt.

Um die Regeln für eingeschränkte ausgehende Verbindungen der Computer ohne Netz einzurichten, kopiere auch
`restrict-computer-egress.sh` ins Arbeitsverzeichnis. Fehlt dieses optionale Skript, hält der Installer offene
ausgehende Verbindungen fest und warnt, statt es zu laden. Eine ausdrücklich gesetzte Einstellung
`SANDBOX_COMPUTER_EGRESS` bleibt unverändert. Die Anforderungen an den Host stehen unter
[eingeschränkte ausgehende Verbindungen der Computer](./self-host-docker-computers.md#eingeschränkte-ausgehende-verbindungen-der-computer).

## Container-Images

Setze nach `--prepare-only` die Image-Überschreibungen in der `.env`. Für gespiegelte Postgres- oder busybox-Images
nutze den [Start mit geprüftem Digest](#start-mit-geprüftem-digest-über-einen-hub-spiegel) weiter unten. Sonst führe
den Installer erneut aus (behalte `--local`, wenn du vorher kopierte Compose-Dateien nutzt):

```env
PAIBOT_IMAGE=registry.example.com/mirror/paibot/app
PAIBOT_IMAGE_TAG=latest
PAIBOT_COMPUTER_IMAGE=registry.example.com/mirror/paibot/computer
PAIBOT_COMPUTER_IMAGE_TAG=latest
POSTGRES_IMAGE=registry.example.com/library/postgres@sha256:<trusted-postgres-digest>
BUSYBOX_IMAGE=registry.example.com/library/busybox@sha256:<trusted-busybox-digest>
```

Spiegle App- und Computer-Image und gib beiden Tags dieselbe veröffentlichte Version. Arm64-Hosts brauchen Tags für
mehrere Architekturen, siehe [veröffentlichte Images und Tags](./self-host-upgrading.md#veröffentlichte-images-und-tags).
Die Image-Überschreibungen sind in [docker-compose.images.yml](../../infra/compose/docker-compose.images.yml)
festgelegt.

Für Images von Docker Hub kannst du stattdessen `registry-mirrors` in die vorhandene JSON-Konfiguration des
Docker-Daemons einfügen und Docker danach neu starten:

```json
{
  "registry-mirrors": ["https://mirror.example.com"]
}
```

Siehe die [Grundkonfiguration des Daemons](../../infra/compose/docker-daemon.json). Spiegel für Docker Hub ersetzen
nicht die GHCR-Image-Überschreibungen oben.

## Start mit geprüftem Digest über einen Hub-Spiegel

Führe zuerst `bash install-images.sh --prepare-only` im Installationsverzeichnis aus (mit `--local` für vorher
kopierte Dateien). Das bereitet die Compose-Datei vor und prüft die nötigen Geheimnisse, ohne Container zu starten.

Behandle einen Spiegel als Transportweg, nicht als Quelle der Wahrheit. Hol dir die erwarteten Digests von
`postgres:16` und `busybox:1` aus einer vertrauenswürdigen Upstream-Quelle oder von einem vertrauenswürdigen Rechner
über einen getrennten Weg. Schreib den Digest in jede gespiegelte Image-Referenz. Ziehe dann die Images, vergleiche
die lokalen Repository-Digests und starte, ohne erneut zu ziehen.

Der direkte Start mit Compose unten richtet die ausgehenden Verbindungen der Computer nicht ein, wie es der Installer
tut. Auf Linux mit Docker Engine und dem Firewall-Backend iptables kopiere zuerst ein vertrauenswürdiges
`restrict-computer-egress.sh` ins Installationsverzeichnis und führe `sudo bash ./restrict-computer-egress.sh` aus.
Das richtet die Regeln auf dem Host ein, ohne Container zu starten.

Wenn das geklappt hat, setze `SANDBOX_COMPUTER_EGRESS=restricted` in der `.env` und achte darauf, dass die Shell es
nicht mit einem anderen Wert überschreibt. Der Supervisor startet dann keine Computer, wenn er die Regeln nicht
prüfen kann, statt auf offene ausgehende Verbindungen zurückzufallen. Docker Desktop, Docker ohne root und das
Backend nftables können diese Regeln nicht nutzen. Nimm einen unterstützten Host, wenn du diese Isolation brauchst.
Wählst du stattdessen `SANDBOX_COMPUTER_EGRESS=open`, erreichen Computer den Host, das LAN und Cloud-Metadaten.
Verlass dich für die Isolation nicht auf den Standard `auto`: Er kann offene ausgehende Verbindungen nutzen, wenn die
Regeln fehlen. Anforderungen für ältere Docker-Versionen und eigenes DNS stehen unter
[eingeschränkte ausgehende Verbindungen der Computer](./self-host-docker-computers.md#eingeschränkte-ausgehende-verbindungen-der-computer).

Ersetze jeden Beispielwert unten, bevor du es ausführst:

```bash
(
set -euo pipefail

export POSTGRES_IMAGE='registry.example.com/library/postgres@sha256:<trusted-postgres-digest>'
export BUSYBOX_IMAGE='registry.example.com/library/busybox@sha256:<trusted-busybox-digest>'

docker compose --env-file .env -f docker-compose.images.yml pull

for image_ref in "$POSTGRES_IMAGE" "$BUSYBOX_IMAGE"; do
  expected_digest="${image_ref##*@}"
  docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$image_ref" |
    awk -F@ -v expected="$expected_digest" '$2 == expected { found=1 } END { exit !found }' || {
      echo "digest verification failed for $image_ref" >&2
      exit 1
    }
done

docker compose up --help | grep -- '--pull' >/dev/null || {
  echo 'Docker Compose with up --pull is required for verified no-repull startup.' >&2
  exit 1
}
docker compose --env-file .env -f docker-compose.images.yml up -d --pull never
)
```

Diese Abfolge bricht vor dem Start ab, wenn Ziehen oder Prüfen fehlschlägt oder eines der Images nicht den erwarteten
Digest hat. Speichere dieselben Referenzen `POSTGRES_IMAGE` und `BUSYBOX_IMAGE` für spätere Neustarts in der `.env`
der Installation. Die Exporte oben gelten nur für diesen einen Start. Ersetze sie nicht durch veränderliche Tags des
Spiegels. Prüfe nach dem Start den Zustand der Dienste.

Sobald die Downloads klappen, mach mit der
[Einrichtung mit veröffentlichten Images](./self-host.md#veröffentlichte-images-ohne-checkout) weiter. Für Hosts ohne
Zugang zu externen Anbietern nutze lokale Docker-Computer und einen Modell-Endpunkt, den der Betreiber kontrolliert.
Siehe [lokale Modelle](./self-host-models.md#lokale-modelle).
