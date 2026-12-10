// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import type { SpeechUsage } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import { organizationForMember, speechUsageThisPeriod } from "@paibot/db";
import type { DeploymentVoice } from "./deployment-config.js";
import { hostedSpeechAllowed } from "./deployment-offerings.js";

/**
 * What the speech included in the account's plan used this period, or null when the account has
 * no included speech (no hosted speech on this deployment, or a plan that does not include it:
 * the same condition as `includedVoice`) or is not the owner of the Space's organization. The organization is the actor's own Space's; nothing
 * of the figure comes from input, and it names no provider, model or price.
 */
export async function readSpeechUsage(
  deps: {
    prisma: PrismaClient;
    deploymentVoice?: DeploymentVoice;
  },
  actor: { spaceId: string; userId: string },
  now = new Date(),
): Promise<SpeechUsage | null> {
  if (!deps.deploymentVoice) return null;
  // the figures are the whole organization's, over all its Spaces and people, so only
  // its owner sees them (like `billing.computerUsage`). A member, and a guest of a shared Space
  // (whose billing organization is their own, not the host's), get nothing.
  const found = await organizationForMember(deps.prisma, actor);
  const space = await deps.prisma.space.findUnique({
    where: { id: actor.spaceId },
    select: { organizationId: true },
  });
  if (!found?.isOwner || !space || found.organizationId !== space.organizationId) return null;
  if (!(await hostedSpeechAllowed(deps.prisma, deps.deploymentVoice, actor.spaceId))) return null;
  const usage = await speechUsageThisPeriod(deps.prisma, actor.spaceId, now);
  return {
    usedMicros: Number(usage.usedMicros),
    limitMicros: usage.limitMicros === null ? null : Number(usage.limitMicros),
    since: usage.since.toISOString(),
    characters: usage.characters,
    seconds: usage.seconds,
  };
}
