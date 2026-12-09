/**
 * PaiBot: die Naht zwischen dem MCP-Weg und den fremden Diensten, die ab Werk aus sind.
 *
 * Der MCP-Weg fragt hier, ohne einen Anbieter zu kennen; welche Hosts zu einem abgeschalteten
 * Dienst gehören und was ihn einschaltet, weiß nur der Ordner des Anbieters. Heute ist genau ein
 * Dienst betroffen: der eingebaute App-Katalog mit Sitz in den USA.
 *
 * Die Prüfung hängt an der Zeile, die den Hostnamen in `inspectSafeRemoteUrl` ohnehin aufbereitet
 * (`remote-mcp.ts`). Das ist die einzige Stelle, die sowohl vor dem Einrichten einer Verbindung als
 * auch vor jeder einzelnen Anfrage liegt, und sie wächst dadurch um keine Zeile: die Datei
 * `remote-mcp.ts` steht genau auf der Grenze von 1.000 Zeilen (`max-file-lines`).
 */

export { hostnameOhneComposio as hostnameOhneAbgeschaltetenDienst } from "../providers/integration/composio/composio-ab-werk-aus.js";
export { composioMcpToolFields } from "../providers/integration/composio/composio-batch.js";
