import { ConnectionSetupError } from "@paibot/contracts";

/**
 * PaiBot: Composio ist ab Werk aus. PaiBot bindet Apps grundsätzlich über MCP an; Composio
 * bleibt als freiwillige Wahl erhalten, weil jeder Betreiber selbst entscheidet.
 *
 * Diese Datei ist der eine Schalter dafür. Sie gehört PaiBot und
 * hält drei Dinge zusammen: die Hosts des Dienstes, die Frage „darf PaiBot sie anrufen?“ und den
 * Hinweis, den Betreiber und Nutzer dazu lesen.
 *
 * Ohne `COMPOSIO_API_KEY` gilt gesperrt (fail-closed): Ein fehlender Wert bedeutet nie „erlaubt“.
 * Der Schlüssel ist derselbe Schalter, mit dem der Connector gebaut wird (`isComposioEnabled`),
 * und er deckt zusätzlich den allgemeinen Fern-MCP-Weg ab: Ohne ihn lehnt PaiBot auch eine von Hand
 * eingetragene MCP-Adresse des Dienstes ab, bevor irgendeine Anfrage hinausgeht.
 */

/** Der Dienst und alle seine Unterdomänen (`connect.`, `app.`, `backend.`, `logos.` …). */
const COMPOSIO_DOMAIN = "composio.dev";

/** Der Hinweis in der Oberfläche, wenn der Betreiber den Dienst eingeschaltet hat. */
export const COMPOSIO_US_HINWEIS =
  "US-Dienst: Daten gehen über einen Unterauftragsverarbeiter in den USA.";

/** Derselbe Hinweis für die Auslieferungs-Dateien, in denen der Schlüssel auskommentiert steht. */
export const COMPOSIO_US_HINWEIS_EINSTELLUNG = `Optional. ${COMPOSIO_US_HINWEIS} Nur einschalten, wenn du das willst.`;

/** Die Begründung, die eine abgelehnte Adresse bekommt. */
export const COMPOSIO_GESPERRT_GRUND = `Dieser Dienst ist ab Werk aus. ${COMPOSIO_US_HINWEIS_EINSTELLUNG} Zum Einschalten COMPOSIO_API_KEY auf API und Worker setzen.`;

/** Ob ein Hostname zu dem Dienst gehört. Groß- und Kleinschreibung und ein Punkt am Ende zählen nicht. */
export function istComposioHost(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  return host === COMPOSIO_DOMAIN || host.endsWith(`.${COMPOSIO_DOMAIN}`);
}

/**
 * Ob PaiBot den Dienst anrufen darf. Nur ein gesetzter, nicht leerer `COMPOSIO_API_KEY` erlaubt es;
 * jeder andere Zustand (fehlend, leer, nur Leerzeichen) sperrt.
 */
export function composioEingeschaltet(source: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(source.COMPOSIO_API_KEY?.trim());
}

/**
 * Der Hostname, wie `inspectSafeRemoteUrl` ihn braucht (eckige Klammern einer IPv6-Adresse weg),
 * und gleichzeitig die Sperre: Gehört er zu dem Dienst und ist der aus, geht die Adresse nicht
 * durch. Die Naht dazu ist `packages/adapters/src/mcp/fremde-dienste.ts`.
 */
export function hostnameOhneComposio(hostname: string): string {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (istComposioHost(host) && !composioEingeschaltet())
    throw new ConnectionSetupError(COMPOSIO_GESPERRT_GRUND);
  return host;
}
