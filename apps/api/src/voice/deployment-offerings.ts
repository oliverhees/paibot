import type { VoiceRoutedProvider } from "@paibot/adapters";
import { VOICE_ROUTED_PROVIDERS } from "@paibot/adapters";
import type { PrismaClient } from "@paibot/db";
import { organizationHasCreditPlan } from "@paibot/db";
import { z } from "zod";
import type { DeploymentVoice } from "./deployment-config.js";
import { deploymentVoiceFromEnv } from "./deployment-config.js";

// PaiBot: a catalog of hosted speech offerings. Each offering resolves to the same policy a single
// DEPLOYMENT_VOICE holds, so the speech path, consent and cost records work on it unchanged.

const OFFERINGS_ERROR = "Invalid DEPLOYMENT_VOICE_OFFERINGS";
const CONNECTIONS_ERROR = "Invalid DEPLOYMENT_VOICE_CONNECTIONS";
const AUDIENCE_ERROR = "Invalid DEPLOYMENT_VOICE_AUDIENCE";
/** Cost records of the single DEPLOYMENT_VOICE keep their own pricing version. */
const LEGACY_OFFERING_ID = "deployment";

// Lower case only, so `a` and `A` can never be two offerings that look alike.
const key = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/);
const httpEndpoint = z.url({ protocol: /^https?$/ });
const connectionSchema = z
  .object({
    provider: z.enum(["openai-compatible", "mistral"]),
    plaintext: z.string().trim().min(1),
    baseUrl: httpEndpoint.optional(),
    sttBaseUrl: httpEndpoint.optional(),
    sttApiKey: z.string().optional(),
    profile: z.literal("cortecs").optional(),
  })
  .strict();
const connectionsSchema = z
  .record(key, connectionSchema)
  .refine((v) => Object.keys(v).length <= 20);
const voiceSchema = z
  .object({
    id: z.string().trim().min(1).max(200),
    label: z.string().trim().min(1).max(80),
    language: z.string().trim().min(2).max(16).optional(),
  })
  .strict();
const evidenceSchema = z
  .object({
    evidence: z.string().trim().min(1).max(500),
    checkedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((value) => !Number.isNaN(Date.parse(value))),
  })
  .strict();
const offeringSchema = z
  .object({
    id: key,
    label: z.string().trim().min(1).max(80).optional(),
    connection: key,
    default: z.boolean().optional(),
    voices: z.array(voiceSchema).min(1).max(50),
    defaultVoice: z.string().min(1),
    allowUnmeteredUsage: z.boolean().optional(),
    // Validated by deploymentVoiceFromEnv, which owns the price rules.
    pricing: z.object({ synthesize: z.unknown(), transcribe: z.unknown() }).strict(),
    euResidency: evidenceSchema.optional(),
    // The speech provider a router forwards to, named in the consent. Only providers the
    // disclosure knows by name and privacy link are accepted.
    routedTo: z.enum(Object.keys(VOICE_ROUTED_PROVIDERS) as [VoiceRoutedProvider]).optional(),
  })
  .strict();
const offeringsSchema = z.object({ offerings: z.array(offeringSchema).min(1).max(20) }).strict();

export interface DeploymentVoiceOffering {
  id: string;
  label?: string;
  policy: DeploymentVoice;
  voices: Array<{ id: string; label: string; language?: string }>;
  /** Evidence that this offering is hosted in the EU, with the day it was checked. */
  euResidency?: { evidence: string; checkedAt: string };
}

export interface DeploymentVoiceCatalog {
  offerings: DeploymentVoiceOffering[];
  default: DeploymentVoiceOffering;
}

export interface DeploymentVoiceEnvironment {
  /** The default offering's policy: what today's single-offering speech path uses. */
  deploymentVoice?: DeploymentVoice;
  catalog?: DeploymentVoiceCatalog;
  audience: "all" | "credit-plan";
}

type Source = Partial<
  Record<
    | "DEPLOYMENT_VOICE"
    | "DEPLOYMENT_VOICE_OFFERINGS"
    | "DEPLOYMENT_VOICE_CONNECTIONS"
    | "DEPLOYMENT_VOICE_AUDIENCE",
    string | undefined
  >
>;

/** Messages never carry input: it can contain keys. */
function parseJson<T>(raw: string, schema: z.ZodType<T>, message: string): T {
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    throw new Error(message);
  }
}

function resolveOffering(
  entry: z.infer<typeof offeringSchema>,
  connections: z.infer<typeof connectionsSchema>,
  audience: "all" | "credit-plan",
  allowPrivateEndpoint: boolean,
): DeploymentVoiceOffering {
  // Own properties only: a name like `constructor` must not find an inherited value.
  const connection = Object.hasOwn(connections, entry.connection)
    ? connections[entry.connection]
    : undefined;
  if (!connection || !entry.voices.some((voice) => voice.id === entry.defaultVoice))
    throw new Error(OFFERINGS_ERROR);
  if (new Set(entry.voices.map((voice) => voice.id)).size !== entry.voices.length)
    throw new Error(OFFERINGS_ERROR);
  const { provider, ...fields } = connection;
  let policy: DeploymentVoice | undefined;
  try {
    policy = deploymentVoiceFromEnv(
      JSON.stringify({
        provider,
        connection: fields,
        voiceId: entry.defaultVoice,
        allowUnmeteredUsage: entry.allowUnmeteredUsage,
        pricing: entry.pricing,
      }),
      allowPrivateEndpoint,
    );
  } catch {
    throw new Error(OFFERINGS_ERROR);
  }
  if (!policy) throw new Error(OFFERINGS_ERROR);
  // A forwarding target only makes sense for a router profile; anything else would be a claim
  // the deployment cannot back.
  if (entry.routedTo !== undefined && connection.profile !== "cortecs")
    throw new Error(OFFERINGS_ERROR);
  // The offering id travels in every cost record, so a bill can be traced to its offering.
  const traced = (price: DeploymentVoice["pricing"]["synthesize"]) => ({
    ...price,
    version: `deployment-voice:${entry.id}:${price.version}`,
  });
  return {
    id: entry.id,
    label: entry.label,
    voices: entry.voices,
    euResidency: entry.euResidency,
    policy: {
      ...policy,
      offeringId: entry.id,
      routedTo: entry.routedTo,
      voiceLabel: entry.voices.find((voice) => voice.id === entry.defaultVoice)?.label,
      audience,
      pricing: {
        synthesize: traced(policy.pricing.synthesize),
        transcribe: traced(policy.pricing.transcribe),
      },
    },
  };
}

export function deploymentVoiceEnvironment(
  source: Source,
  allowPrivateEndpoint = false,
): DeploymentVoiceEnvironment {
  const offeringsRaw = source.DEPLOYMENT_VOICE_OFFERINGS || undefined;
  const connectionsRaw = source.DEPLOYMENT_VOICE_CONNECTIONS || undefined;
  const legacyRaw = source.DEPLOYMENT_VOICE || undefined;
  const chosen = source.DEPLOYMENT_VOICE_AUDIENCE || undefined;
  if (chosen !== undefined && chosen !== "all" && chosen !== "credit-plan")
    throw new Error(AUDIENCE_ERROR);

  if (offeringsRaw === undefined) {
    // Without a catalog the single setting stays as it was, open to every account.
    const audience: "all" | "credit-plan" = chosen ?? "all";
    const policy = deploymentVoiceFromEnv(legacyRaw, allowPrivateEndpoint);
    if (!policy) return { audience };
    const resolved = { ...policy, offeringId: LEGACY_OFFERING_ID, audience };
    const only: DeploymentVoiceOffering = {
      id: LEGACY_OFFERING_ID,
      policy: resolved,
      voices: [{ id: policy.voiceId, label: policy.voiceId }],
    };
    return { deploymentVoice: resolved, catalog: { offerings: [only], default: only }, audience };
  }

  if (legacyRaw !== undefined) throw new Error(`${OFFERINGS_ERROR}: DEPLOYMENT_VOICE is also set`);
  if (connectionsRaw === undefined) throw new Error(OFFERINGS_ERROR);
  const audience: "all" | "credit-plan" = chosen ?? "credit-plan";
  const connections = parseJson(connectionsRaw, connectionsSchema, CONNECTIONS_ERROR);
  const { offerings } = parseJson(offeringsRaw, offeringsSchema, OFFERINGS_ERROR);
  const resolved = offerings.map((entry) =>
    resolveOffering(entry, connections, audience, allowPrivateEndpoint),
  );
  const defaults = offerings.filter((entry) => entry.default === true);
  if (
    new Set(offerings.map((entry) => entry.id)).size !== offerings.length ||
    defaults.length !== 1
  )
    throw new Error(OFFERINGS_ERROR);
  const standard = resolved.find((entry) => entry.id === defaults[0]?.id);
  if (!standard) throw new Error(OFFERINGS_ERROR);
  return {
    deploymentVoice: standard.policy,
    catalog: { offerings: resolved, default: standard },
    audience,
  };
}

/** True only when every offering has evidence of EU hosting; any doubt is false (E-81). */
export function deploymentVoiceOfferingsEuResident(
  catalog: DeploymentVoiceCatalog | undefined,
): boolean {
  return (
    !!catalog &&
    catalog.offerings.length > 0 &&
    catalog.offerings.every((entry) => entry.euResidency !== undefined)
  );
}

/**
 * Whether the organization of `spaceId` may use the hosted speech: everyone when the audience is
 * "all", otherwise only an organization with a credit plan.
 */
export async function hostedSpeechAllowed(
  prisma: Pick<PrismaClient, "space" | "organization">,
  deployment: Pick<DeploymentVoice, "audience">,
  spaceId: string,
): Promise<boolean> {
  // anything but an explicit "all" needs a plan.
  return deployment.audience === "all" || organizationHasCreditPlan(prisma, spaceId);
}
