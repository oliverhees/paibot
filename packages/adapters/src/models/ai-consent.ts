import { createHash } from "node:crypto";
import type { AiDataUse, AiRecipient } from "@paibot/contracts";
import { localBaseUrl } from "../runtime/pi/models/pi-local-provider.js";
import { listPiCatalog } from "../runtime/pi/models/pi-models.js";
import { voiceCatalogEntry } from "../voice/voice-factory.js";

const PRIVACY_URLS: Record<string, string> = {
  cursor: "https://cursor.com/privacy",
  openrouter: "https://openrouter.ai/privacy",
  // PaiBot: Cortecs privacy policy, linked from its documentation.
  cortecs: "https://cortecs.ai/privacy-policy",
  openai: "https://openai.com/policies/privacy-policy/",
  "openai-codex": "https://openai.com/policies/privacy-policy/",
  anthropic: "https://www.anthropic.com/legal/privacy",
  google: "https://policies.google.com/privacy",
  "vercel-ai-gateway": "https://vercel.com/legal/privacy-policy",
  elevenlabs: "https://elevenlabs.io/privacy-policy",
  cartesia: "https://cartesia.ai/legal/privacy",
  "fish-audio": "https://fish.audio/privacy/",
  xai: "https://x.ai/legal/privacy-policy",
  // PaiBot: Mistral voice recipient.
  mistral: "https://legal.mistral.ai/terms/privacy-policy",
  supermemory: "https://supermemory.ai/privacy",
  honcho: "https://app.honcho.dev/privacy",
  hindsight: "https://vectorize.io/privacy",
  mnemoverse: "https://mnemoverse.com/docs/legal/privacy-policy",
};

/** PaiBot: speech providers a router may forward to, with the name shown in the disclosure. */
export const VOICE_ROUTED_PROVIDERS = { mistral: "Mistral" } as const;
export type VoiceRoutedProvider = keyof typeof VOICE_ROUTED_PROVIDERS;

/** Never expose endpoint paths, query parameters, user info, or credentials in a disclosure. */
export function aiRecipient(input: {
  provider: string;
  use: AiDataUse;
  baseUrl?: string;
  /** PaiBot: a deployment connection to a router profile is disclosed as that router. */
  profile?: "cortecs";
  /** PaiBot: the speech provider the router forwards to; only meaningful with a profile. */
  routedTo?: VoiceRoutedProvider;
}): Omit<AiRecipient, "allowed"> | null {
  if (input.provider === "scripted") return null;
  const endpoint = input.baseUrl ?? (input.provider === "local" ? localBaseUrl() : undefined);
  const origin = endpoint ? new URL(endpoint).origin : undefined;
  const routed = input.profile ? input.routedTo : undefined;
  const name = input.profile === "cortecs" ? "Cortecs" : recipientName(input.provider, input.use);
  // One approval per service: switching models never asks again, while a different custom
  // endpoint is a different recipient. Private URL components stay out of the disclosure.
  const key = createHash("sha256")
    .update(
      JSON.stringify(
        // A router profile and its target change who receives the data, so they change the key
        // and ask again; every other recipient keeps the key it always had.
        input.profile
          ? [input.use, input.provider, endpoint ?? "", input.profile, routed ?? ""]
          : [input.use, input.provider, endpoint ?? ""],
      ),
    )
    .digest("hex");
  return {
    key,
    name: origin ? `${name} (${origin})` : name,
    use: input.use,
    detail: routerDetail(input.provider, input.profile, routed),
    privacyUrl: PRIVACY_URLS[input.profile ?? input.provider],
  };
}

function routerDetail(
  provider: string,
  profile: "cortecs" | undefined,
  routed: VoiceRoutedProvider | undefined,
) {
  // PaiBot: Cortecs passes speech on to the speech provider it picks; only name the
  // provider the deployment has recorded, never a guess.
  if (profile === "cortecs")
    return routed
      ? `Forwards to speech providers, currently ${VOICE_ROUTED_PROVIDERS[routed]}`
      : "Forwards to speech providers";
  // PaiBot: Cortecs is a router like OpenRouter.
  return ["openrouter", "vercel-ai-gateway", "cortecs"].includes(provider)
    ? "Forwards to model providers"
    : "";
}

function recipientName(provider: string, use: AiDataUse) {
  if (use === "voice") return voiceCatalogEntry(provider)?.name ?? provider;
  if (use === "memory") {
    if (provider === "supermemory") return "Supermemory";
    if (provider === "honcho") return "Honcho";
    if (provider === "hindsight") return "Hindsight";
    if (provider === "mnemoverse") return "Mnemoverse";
    return provider;
  }
  if (provider === "cursor") return "Cursor";
  if (provider === "t3code") return "T3 Code";
  return listPiCatalog().find((entry) => entry.provider === provider)?.providerName ?? provider;
}
