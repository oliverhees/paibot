import type { ModelCatalogEntry, ModelCredential } from "@paibot/contracts";
import type { ConnectedModelChoice } from "@paibot/core";
import { connectedModelChoices } from "@paibot/core";
import { localizeModelEntry } from "@paibot/i18n/model-provider";

export { modelOptionKey, parseModelOptionKey } from "@paibot/core";

/** The models the connected credentials can run, as one list for a picker. */
export function connectedModelOptions(
  credentials: ModelCredential[],
  catalog: ModelCatalogEntry[],
): ConnectedModelChoice[] {
  return connectedModelChoices(credentials, catalog.map(localizeModelEntry));
}
