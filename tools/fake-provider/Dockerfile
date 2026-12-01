# PaiBot – baut den Test-Anbieter als kleines Image für Tests und das Compose-Testprofil.
#
# Autor:     Oliver Hees
# Website:   https://paibot.de
# Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
# Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
# Seit:      2026-11-20

# Nur für Tests. Die Steuerung unter /_steuerung/ nimmt ohne FAKE_PROVIDER_CONTROL_KEY nur
# Anfragen von Loopback (also aus dem Container selbst) an. Nie einen Port ins offene Netz geben.
# Build-Kontext ist das Repo-Wurzelverzeichnis:
#   docker build -f tools/fake-provider/Dockerfile -t paibot-fake-provider .
FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS build
# corepack kommt nicht mehr mit Node 26: feste Fassung aus deploy/corepack (Prüfsummen, keine Skripte).
COPY deploy/corepack/package.json deploy/corepack/package-lock.json /opt/corepack/
RUN npm ci --prefix /opt/corepack --no-audit --no-fund --ignore-scripts
ENV PATH=/opt/corepack/node_modules/.bin:$PATH
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @paibot/fake-provider build

FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS run
LABEL org.opencontainers.image.description="PaiBot Test-Anbieter – nur für Tests, nie im Betrieb"
ENV NODE_ENV=production \
    FAKE_PROVIDER_HOST=0.0.0.0 \
    FAKE_PROVIDER_PORT=8080
WORKDIR /app
RUN addgroup -S fake && adduser -S fake -G fake
# 2026-12-01: CVE-2026-124709 (OpenSSL, Denial of Service via memory leak in QUIC stream
# handling) in libcrypto3/libssl3 3.5.9-r0. Noch kein neuerer node:26-alpine-Build mit
# gepatchter Fassung (3.5.9-r2) verfügbar; bis dahin hier gezielt anheben. Der gepinnte
# Digest oben bleibt unverändert.
RUN apk upgrade --no-cache libcrypto3 libssl3
COPY --from=build --chown=fake:fake /app/tools/fake-provider/dist/fake-provider.mjs ./fake-provider.mjs
USER fake
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "fake-provider.mjs"]
