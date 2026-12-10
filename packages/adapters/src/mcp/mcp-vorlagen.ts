/**
 * PaiBot: die eingebauten MCP-Vorlagen, ohne die der Dienste, die ab Werk aus sind.
 *
 * `connect_app`, `find_tool` und die Einstellungen bekommen ihre Vorlagen hier. Die Vorlage
 * „Composio“ zeigt sonst eine Verbinden-Karte für einen Dienst, den die Fern-Sperre
 * (`hostnameOhneComposio`) beim Klick ohnehin ablehnt. Sie erscheint erst mit `COMPOSIO_API_KEY`.
 */
import type { McpSourcePreset } from "@paibot/contracts";
import { mcpSourcePresetsFor } from "@paibot/core";
import { composioEingeschaltet } from "../providers/integration/composio/composio-ab-werk-aus.js";

export function mcpSourcePresetsOffered(
  webOrigin: string,
  configuredProviders: readonly string[] = [],
  source: NodeJS.ProcessEnv = process.env,
): McpSourcePreset[] {
  const withheld = composioEingeschaltet(source) ? [] : ["composio"];
  return mcpSourcePresetsFor(webOrigin, configuredProviders, withheld);
}
