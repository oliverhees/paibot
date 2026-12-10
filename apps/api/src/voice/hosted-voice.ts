// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import {
  modelCreditProviderLabel,
  modelEndpointOperatorOnly,
  OPENAI_COMPATIBLE_VOICE_PROVIDER_ID,
  openAiCompatibleVoiceServer,
  VOICE_ROUTED_PROVIDERS,
  voiceCatalogEntry,
} from "@paibot/adapters";
import type { PrismaClient } from "@paibot/db";
import {
  assertMayUseModelEndpoint,
  maintainsOperatorModelConnections,
} from "../models/operator-model-providers.js";
import type { DeploymentVoice } from "./deployment-config.js";

/** The instance settings speech needs. `adminEmails` are the accounts that run the deployment. */
export interface VoiceDeploymentEnv {
  /** The instance flag (`MCP_ALLOW_PRIVATE_ENDPOINT`). */
  mcpAllowPrivateEndpoint?: boolean;
  deploymentVoice?: DeploymentVoice;
  /** Server admins (PAIBOT_ADMIN_EMAILS); they run the deployment's own connections. */
  adminEmails?: string[];
}

interface HostedVoiceDeps {
  prisma: PrismaClient;
  env?: Pick<VoiceDeploymentEnv, "adminEmails">;
}

/**
 * What an included voice is called. Members see the deployment's provider label, never
 * the provider behind it; whoever runs the deployment's connections also sees the real one.
 * Without a label the deployment keeps the names it always showed.
 */
export async function hostedVoiceLabels(
  deps: HostedVoiceDeps,
  userId: string,
  deployment: DeploymentVoice,
) {
  const providerLabel = modelCreditProviderLabel();
  if (!providerLabel) return {};
  const operator = await maintainsOperatorModelConnections(
    { prisma: deps.prisma, env: { adminEmails: deps.env?.adminEmails } },
    userId,
  );
  const real =
    deployment.connection.profile === "cortecs"
      ? "Cortecs"
      : voiceCatalogEntry(deployment.provider)?.name;
  const target = deployment.routedTo && VOICE_ROUTED_PROVIDERS[deployment.routedTo];
  return {
    hosted: {
      providerLabel,
      ...(deployment.voiceLabel ? { voiceLabel: deployment.voiceLabel } : {}),
      ...(operator ? { operatorProvider: [real, target].filter(Boolean).join(" / ") } : {}),
    },
  };
}

/**
 * Reserved host: a self-hosted speech server on the host of a provider only the operator may connect would
 * reach that provider with a member's own key. Refused unless the account runs the deployment's
 * connections, with the same error as for models.
 */
export async function assertMayConnectVoiceEndpoints(
  deps: HostedVoiceDeps,
  userId: string,
  input: { provider: string; baseUrl?: string; sttBaseUrl?: string },
): Promise<void> {
  if (input.provider !== OPENAI_COMPATIBLE_VOICE_PROVIDER_ID) return;
  const scope = { prisma: deps.prisma, env: { adminEmails: deps.env?.adminEmails } };
  for (const url of [input.baseUrl, input.sttBaseUrl])
    await assertMayUseModelEndpoint(scope, userId, url);
}

/**
 * A saved self-hosted connection whose server or transcription server sits on a reserved host is
 * not used for an account that does not run the deployment's connections (a connection saved
 * before the host was reserved, or one that inherited the address). Same idea as
 * `personalModelConnectionUsable` for models. Unreadable secrets and other providers pass.
 */
export async function savedVoiceConnectionUsable(
  deps: HostedVoiceDeps,
  userId: string,
  provider: string,
  plaintext: string,
): Promise<boolean> {
  if (provider !== OPENAI_COMPATIBLE_VOICE_PROVIDER_ID) return true;
  const server = openAiCompatibleVoiceServer(plaintext);
  if (!server) return true;
  if (!modelEndpointOperatorOnly(server.endpoint) && !modelEndpointOperatorOnly(server.sttEndpoint))
    return true;
  return maintainsOperatorModelConnections(
    { prisma: deps.prisma, env: { adminEmails: deps.env?.adminEmails } },
    userId,
  );
}
