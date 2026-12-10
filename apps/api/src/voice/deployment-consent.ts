import { aiRecipient } from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import { AI_DISCLOSURE_VERSION } from "@paibot/contracts";
import { ClientError } from "@paibot/core";
import type { PrismaClient } from "@paibot/db";
import type { DeploymentVoice } from "./deployment-config.js";

/** A router profile is disclosed as the router that receives the data, with where it forwards. */
function recipientOf(deployment: DeploymentVoice, baseUrl: string | undefined) {
  const { provider, connection, routedTo } = deployment;
  return aiRecipient({ provider, use: "voice", baseUrl, profile: connection.profile, routedTo });
}

/** Shared disclosure identity for each operation's actual deployment endpoint. */
export function deploymentVoiceRecipients(
  deployment: DeploymentVoice,
  operations: { synthesize: boolean; transcribe: boolean },
) {
  const { connection } = deployment;
  const recipients = [];
  if (operations.synthesize || (operations.transcribe && !connection.sttBaseUrl))
    recipients.push(recipientOf(deployment, connection.baseUrl));
  if (operations.transcribe && connection.sttBaseUrl)
    recipients.push(recipientOf(deployment, connection.sttBaseUrl));
  return recipients.filter((recipient) => recipient !== null);
}

/** Deployment speech may share data only with the recipients the owner already approved. */
export async function hasDeploymentVoiceConsent(
  prisma: Pick<PrismaClient, "aiDataConsent">,
  owner: Pick<Actor, "userId" | "spaceId">,
  deployment: DeploymentVoice,
  operations: { synthesize: boolean; transcribe: boolean },
): Promise<boolean> {
  const recipients = deploymentVoiceRecipients(deployment, operations);
  if (!recipients.length) return true;
  const consents = await prisma.aiDataConsent.findMany({
    where: {
      userId: owner.userId,
      spaceId: owner.spaceId,
      version: AI_DISCLOSURE_VERSION,
      recipientKey: { in: recipients.map((recipient) => recipient.key) },
    },
    select: { recipientKey: true },
  });
  const allowed = new Set(consents.map((consent) => consent.recipientKey));
  return recipients.every((recipient) => allowed.has(recipient.key));
}

export async function requireDeploymentVoiceConsent(
  prisma: Pick<PrismaClient, "aiDataConsent">,
  owner: Pick<Actor, "userId" | "spaceId">,
  deployment: DeploymentVoice,
  operation: "synthesize" | "transcribe",
): Promise<void> {
  if (
    !(await hasDeploymentVoiceConsent(prisma, owner, deployment, {
      synthesize: operation === "synthesize",
      transcribe: operation === "transcribe",
    }))
  )
    throw new ClientError(
      "FORBIDDEN",
      "Review voice data sharing before continuing.",
      "AI_CONSENT_REQUIRED",
    );
}
