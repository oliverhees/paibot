// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { canonicalPiProviderId, normalizeHost } from "@paibot/contracts";
import { ClientError } from "@paibot/core";
import { modelCreditOfferings } from "../model-credits/offerings.js";
import { CORTECS_BASE_URL, CORTECS_PROVIDER_ID } from "../providers/model/cortecs/provider-id.js";
import { catalogProviderBaseUrls } from "../runtime/pi/models/pi-models.js";

/**
 * Catalog provider ids that only the operator of the deployment may connect, read from
 * PAIBOT_OPERATOR_ONLY_PROVIDERS on API and worker. Members reach such a provider through the
 * credit offerings in MODEL_CREDIT_OFFERINGS, never with a key of their own. Unset or blank
 * means no provider is reserved, exactly the behavior without it.
 */
export function operatorOnlyModelProviders(
  env: NodeJS.ProcessEnv = process.env,
): ReadonlySet<string> {
  const raw = env.PAIBOT_OPERATOR_ONLY_PROVIDERS?.trim();
  if (!raw) return EMPTY;
  return new Set(
    raw
      .split(",")
      .map((id) => canonicalPiProviderId(id.trim().toLowerCase()))
      .filter((id) => id !== ""),
  );
}

const EMPTY: ReadonlySet<string> = new Set();

/** Whether only the operator may connect this provider on this deployment. */
export function modelProviderOperatorOnly(provider: string): boolean {
  const reserved = operatorOnlyModelProviders();
  return reserved.size > 0 && reserved.has(canonicalPiProviderId(provider.trim().toLowerCase()));
}

/**
 * The stored connections MODEL_CREDIT_OFFERINGS points at: the operator's own connections
 * that fund the credit offerings. An invalid offering configuration names none, so a
 * reserved provider then serves no personal connection at all.
 */
export function operatorModelConnectionIds(): ReadonlySet<string> {
  try {
    return new Set((modelCreditOfferings()?.offerings ?? []).map((entry) => entry.connectionId));
  } catch {
    return EMPTY;
  }
}

/**
 * Whether a member's stored connection may run as a personal connection. A connection to a
 * reserved provider runs only when it is one the credit offerings point at; any other is
 * neither preferred over credits nor called with its own key.
 */
export function personalModelConnectionUsable(connection: {
  id: string;
  provider: string;
}): boolean {
  return (
    !modelProviderOperatorOnly(connection.provider) ||
    operatorModelConnectionIds().has(connection.id)
  );
}

/**
 * A database filter that keeps only the usable personal connections of one provider. Empty
 * for a provider that is not reserved, so the query is the one without this setting.
 */
export function usablePersonalConnectionFilter(provider: string): { id?: { in: string[] } } {
  if (!modelProviderOperatorOnly(provider)) return {};
  return { id: { in: [...operatorModelConnectionIds()] } };
}

/** The hostname of a URL, lowercased, without a trailing dot or port; undefined if unparsable. */
function urlHost(url: string): string | undefined {
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    const host = normalizeHost(parsed.hostname);
    return host || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Hosts of the base URLs the registry uses for each reserved provider. Templated URLs (an
 * account placeholder in the host) are skipped. Nothing is resolved through DNS.
 */
export function operatorOnlyModelHosts(): ReadonlySet<string> {
  const hosts = new Set<string>();
  for (const provider of operatorOnlyModelProviders()) {
    const urls = [
      ...catalogProviderBaseUrls(provider),
      ...(provider === CORTECS_PROVIDER_ID ? [CORTECS_BASE_URL] : []),
    ];
    for (const url of urls) {
      if (url.includes("{")) continue;
      const host = urlHost(url);
      if (host) hosts.add(host);
    }
  }
  return hosts;
}

/**
 * Whether an endpoint address points at a reserved provider's host or one of its subdomains,
 * so an OpenAI-compatible connection there would reach that provider with a member's own key.
 */
export function modelEndpointOperatorOnly(baseUrl: string | undefined | null): boolean {
  if (!baseUrl) return false;
  const reserved = operatorOnlyModelHosts();
  if (reserved.size === 0) return false;
  const host = urlHost(baseUrl);
  if (!host) return false;
  for (const entry of reserved) if (host === entry || host.endsWith(`.${entry}`)) return true;
  return false;
}

/**
 * Whether an address is the Cortecs host or one of its subdomains, however it is written (same
 * normalisation as the operator-only check, but always on). A deployment connection there must
 * carry the Cortecs profile so the consent names the real recipient.
 */
export function endpointOnCortecsHost(baseUrl: string | undefined | null): boolean {
  if (!baseUrl) return false;
  const host = urlHost(baseUrl);
  const cortecs = urlHost(CORTECS_BASE_URL);
  if (!host || !cortecs) return false;
  return host === cortecs || host.endsWith(`.${cortecs}`);
}

/** One refusal for every place a member tries to use a reserved provider with their own key. */
export const OPERATOR_ONLY_MODEL_PROVIDER_ERROR =
  "This model provider is available on this server only through its credits, not with your own key.";

/** A reserved provider the member can still use through the credits of the deployment. */
export class OperatorOnlyModelProviderError extends ClientError {
  constructor() {
    super("BAD_REQUEST", OPERATOR_ONLY_MODEL_PROVIDER_ERROR, "model_provider_operator_only");
    this.name = "OperatorOnlyModelProviderError";
  }
}
