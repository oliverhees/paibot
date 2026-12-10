// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import type { ModelCatalogEntry } from "@paibot/contracts";
import { modelProviderOperatorOnly } from "../models/operator-model-providers.js";

/** Longest name a deployment may show; longer values are cut so a list row keeps its layout. */
const MAX_LABEL_LENGTH = 64;

/**
 * The name members see for the provider behind the credit offerings and behind every provider
 * only the operator may connect, read from MODEL_CREDIT_PROVIDER_LABEL on the API. Unset or
 * blank keeps the provider's own name, exactly the behavior without it.
 */
export function modelCreditProviderLabel(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const label = env.MODEL_CREDIT_PROVIDER_LABEL?.replace(/\s+/g, " ").trim();
  return label ? label.slice(0, MAX_LABEL_LENGTH).trim() : undefined;
}

/** Whether a catalog entry runs through the deployment's credits or a reserved provider. */
export function modelCreditProviderLabelApplies(
  entry: Pick<ModelCatalogEntry, "provider" | "creditOfferingId">,
): boolean {
  return Boolean(entry.creditOfferingId) || modelProviderOperatorOnly(entry.provider);
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Names the provider of the entries the label applies to by the label: their provider name and
 * every mention of the provider's own name in the billing text shown with them. A mention inside a
 * host name or address (`api.cortecs.ai`, `https://cortecs.ai`, `name@cortecs.ai`) is left as it
 * is, so no address turns into a wrong one. Key and sign-in hints are dropped: members run these
 * models on the deployment's credits and never enter a key or sign in for them, and those hints are
 * where a provider's address appears. Other entries stay as they are. Without a label the entries
 * come back unchanged.
 */
export function withModelCreditProviderLabel<T extends ModelCatalogEntry>(
  entries: readonly T[],
  label: string | undefined,
): T[] {
  if (!label) return [...entries];
  return entries.map((entry) => {
    if (!modelCreditProviderLabelApplies(entry)) return entry;
    const names = [entry.providerName, entry.provider].filter(
      (name): name is string => typeof name === "string" && name.trim() !== "",
    );
    // A whole word only, and not part of a host or address: nothing of a name, path or address
    // right before it (letter, digit, "-", ".", "/", "@"), and no letter, digit, "-" or a dot
    // followed by a letter or digit right after it.
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}._/@-])(?:${names.map(escaped).join("|")})(?![\\p{L}\\p{N}-]|\\.[\\p{L}\\p{N}])`,
      "giu",
    );
    const { authHint: _authHint, oauthLabel: _oauthLabel, ...shown } = entry;
    return {
      ...shown,
      providerName: label,
      billing: entry.billing.replace(pattern, label),
    } as T;
  });
}
