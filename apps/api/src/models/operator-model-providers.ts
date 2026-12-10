// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import {
  modelCreditProviderLabel,
  modelCreditProviderLabelApplies,
  modelEndpointOperatorOnly,
  modelProviderOperatorOnly,
  OperatorOnlyModelProviderError,
  operatorModelConnectionIds,
  withModelCreditProviderLabel,
} from "@paibot/adapters";
import type { ModelCatalogEntry } from "@paibot/contracts";
import { isAdmin } from "../auth/admins.js";
import type { RouterDeps } from "../router.js";

type OperatorDeps = Pick<RouterDeps, "prisma"> & { env: Pick<RouterDeps["env"], "adminEmails"> };

/**
 * Whether this account runs the deployment's own model connections: a server admin
 * (PAIBOT_ADMIN_EMAILS, verified), or the owner of a connection MODEL_CREDIT_OFFERINGS points
 * at. Admins can add the first connection before any offering names it.
 */
export async function maintainsOperatorModelConnections(
  deps: OperatorDeps,
  userId: string,
): Promise<boolean> {
  const ids = [...operatorModelConnectionIds()];
  if (
    ids.length > 0 &&
    (await deps.prisma.userModelCredential.findFirst({
      where: { userId, id: { in: ids } },
      select: { id: true },
    }))
  )
    return true;
  return isAdmin(deps, userId);
}

/**
 * Refuses adding, changing, testing or probing a personal connection to a provider only the
 * operator may connect, unless this account maintains the operator's connections.
 */
export async function assertMayConnectModelProvider(
  deps: OperatorDeps,
  userId: string,
  provider: string,
): Promise<void> {
  if (!modelProviderOperatorOnly(provider)) return;
  if (await maintainsOperatorModelConnections(deps, userId)) return;
  throw new OperatorOnlyModelProviderError();
}

/**
 * Refuses an OpenAI-compatible endpoint on a reserved provider's host (or a subdomain), which
 * would reach that provider with a member's own key, unless this account maintains the
 * operator's connections.
 */
export async function assertMayUseModelEndpoint(
  deps: OperatorDeps,
  userId: string,
  baseUrl: string | undefined | null,
): Promise<void> {
  if (!modelEndpointOperatorOnly(baseUrl)) return;
  if (await maintainsOperatorModelConnections(deps, userId)) return;
  throw new OperatorOnlyModelProviderError();
}

/**
 * Names the provider of credit offerings and reserved providers by MODEL_CREDIT_PROVIDER_LABEL
 * for every account that does not maintain the operator's connections; the operator keeps
 * seeing the real provider, which it needs to look after those connections.
 */
export async function labelCreditModelProviders<T extends ModelCatalogEntry>(
  deps: OperatorDeps,
  userId: string,
  entries: T[],
): Promise<T[]> {
  const label = modelCreditProviderLabel();
  if (!label || !entries.some(modelCreditProviderLabelApplies)) return entries;
  if (await maintainsOperatorModelConnections(deps, userId)) return entries;
  return withModelCreditProviderLabel(entries, label);
}
