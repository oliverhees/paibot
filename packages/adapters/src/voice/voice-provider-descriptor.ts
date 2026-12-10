import type { VoiceProvider, VoiceUsage } from "@paibot/adapter-kit";
import type { VoiceCatalogEntry } from "@paibot/contracts";

export interface VoiceProviderOptions {
  /** The caller's decision that this connection may reach a private address. */
  allowPrivateEndpoint?: boolean;
}

/** Shared connection fields accepted by deployment speech and provider validation. */
export interface VoiceConnectionFields {
  plaintext: string;
  baseUrl?: string;
  sttBaseUrl?: string;
  sttApiKey?: string;
  ttsModel?: string;
  sttModel?: string;
  /** PaiBot: a documented server profile, set by the deployment only. */
  profile?: "cortecs";
}

/** One voice provider: everything the factory, the catalog Settings reads, and tests read about it. */
export interface VoiceProviderDefinition {
  /** What Settings shows and what the connection form needs; the id is the registry key. */
  catalog: Omit<VoiceCatalogEntry, "id">;
  /** Whether this server can run it at all; without it the id is unknown here. */
  available?(): boolean;
  /** Whether Settings offers it, beyond being available. */
  listed?(options: VoiceProviderOptions): boolean;
  /** The connection can route synthesis and recognition to operator-specified servers. */
  customEndpoints?: boolean;
  /** Reuse dispatch credential validation before advertising a deployment connection. */
  validateConnection?(connection: VoiceConnectionFields, options: VoiceProviderOptions): void;
  /** A fixed synthesis model when the endpoint has no model selector. */
  synthesisModel?: string;
  /** A fixed recognition model when the deployment supports one model. */
  transcriptionModel?: string;
  /** An explicit endpoint used by this credential instead of the provider's default. */
  endpoint?(credential: string, operation: "synthesize" | "transcribe"): string | undefined;
  /** The unit this transcription model reliably reports and a deployment policy can price. */
  transcriptionUsageUnit?(
    model: string,
    connection?: VoiceConnectionFields,
  ): VoiceUsage["unit"] | undefined;
  create(options: VoiceProviderOptions): VoiceProvider;
}

/** Origin a profile belongs to; any other server must not be believed on its reported usage. */
const PROFILE_ORIGINS: Record<string, string> = { cortecs: "https://api.cortecs.ai" };

/** PaiBot: true when every server the connection names is the profile's own origin. */
export function profileHostMatches(connection: {
  profile?: string;
  baseUrl?: string;
  sttBaseUrl?: string;
}): boolean {
  const origin = connection.profile === undefined ? undefined : PROFILE_ORIGINS[connection.profile];
  if (origin === undefined) return connection.profile === undefined;
  return [connection.baseUrl, connection.sttBaseUrl].every((value) => {
    if (value === undefined) return true;
    try {
      const url = new URL(value);
      // `user:pw@` in front of the host is never part of the trusted origin.
      return url.origin === origin && url.username === "" && url.password === "";
    } catch {
      return false;
    }
  });
}
