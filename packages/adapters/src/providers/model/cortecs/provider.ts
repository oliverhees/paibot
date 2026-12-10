// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import type {
  Model,
  MutableModels,
  Provider,
  ProviderStreams,
  SimpleStreamOptions,
} from "@earendil-works/pi-ai";
import { createProvider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { inputModalities } from "../../../models/model-modalities.js";
import { REASONING_THINKING_LEVELS } from "../../../runtime/pi/models/pi-local-provider.js";
import type { BundledCortecsModel } from "./bundled-model.js";
import { bundledCortecsModelsSchema } from "./model-list.js";
import bundled from "./models.json" with { type: "json" };
import {
  CORTECS_BASE_URL,
  CORTECS_COST_UNIT,
  CORTECS_COST_UNIT_HEADER,
  CORTECS_PROVIDER_ID,
} from "./provider-id.js";
import { cortecsBodyFields, withoutCortecsRoutingFields } from "./routing.js";

/** The bundled list, checked once when the provider is built: a bad file fails here, not mid-run. */
function bundledModels(): BundledCortecsModel[] {
  return bundledCortecsModelsSchema.parse(bundled);
}

/**
 * Cortecs takes an OpenAI chat completions request. It does not take OpenRouter's `provider`
 * object, `store`, or the developer role, so those stay off (an unsupported field can fail the
 * whole request, per its API reference).
 */
function cortecsModel(entry: BundledCortecsModel): Model<"openai-completions"> {
  return {
    id: entry.id,
    name: entry.id,
    api: "openai-completions",
    provider: CORTECS_PROVIDER_ID,
    baseUrl: CORTECS_BASE_URL,
    reasoning: entry.reasoning,
    compat: {
      supportsStore: false,
      supportsDeveloperRole: false,
      supportsReasoningEffort: entry.reasoning,
      maxTokensField: "max_tokens",
      ...(entry.reasoning ? { thinkingFormat: "openai" as const } : {}),
    },
    ...(entry.reasoning ? { thinkingLevelMap: { ...REASONING_THINKING_LEVELS } } : {}),
    headers: { [CORTECS_COST_UNIT_HEADER]: CORTECS_COST_UNIT },
    input: inputModalities(entry.images),
    cost: { ...entry.cost },
    contextWindow: entry.contextWindow,
    maxTokens: entry.maxTokens,
  };
}

/**
 * Adds the routing a connection chose to the request body. PaiBot asks for model fallback to be
 * off on every request, so the model the user picked is the one that answers and the one the bill
 * names. Cortecs honours that only where the project allows a request to override its settings
 * (docs/models.md). Routing fields an earlier hook set are dropped first: a `fallbacks` list
 * would switch fallback back on.
 */
function withCortecsBody<O extends SimpleStreamOptions | undefined>(options: O): O {
  const previous = options?.onPayload;
  return {
    ...options,
    async onPayload(payload, model) {
      const replaced = await previous?.(payload, model);
      const body = replaced ?? payload;
      // A body that is not an object cannot carry the fields; sending it would leave the
      // protection off without a sign, so the request stops here.
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new Error("The Cortecs request body is not an object");
      }
      return {
        ...withoutCortecsRoutingFields(body as Record<string, unknown>),
        ...cortecsBodyFields(model),
        enable_model_fallback: false,
      };
    },
    // `O` is the caller's own options type (SimpleStreamOptions or undefined); the spread above
    // keeps every field of it, only `onPayload` is replaced.
  } as O;
}

function cortecsApi(): ProviderStreams {
  const api = openAICompletionsApi();
  return {
    stream: (model, context, options) => api.stream(model, context, withCortecsBody(options)),
    streamSimple: (model, context, options) =>
      api.streamSimple(model, context, withCortecsBody(options)),
  };
}

export function cortecsProvider(): Provider {
  return createProvider({
    id: CORTECS_PROVIDER_ID,
    name: "Cortecs",
    baseUrl: CORTECS_BASE_URL,
    auth: {
      apiKey: {
        name: "Cortecs API key",
        login: async (interaction) => {
          interaction.signal.throwIfAborted();
          const key = await interaction.prompt({
            type: "secret",
            message: "Enter Cortecs API key",
          });
          interaction.signal.throwIfAborted();
          return { type: "api_key", key };
        },
        // A saved connection only: no environment variable names a key for this provider.
        resolve: async ({ credential, signal }) => {
          signal.throwIfAborted();
          return credential?.key
            ? { auth: { apiKey: credential.key }, env: credential.env, source: "stored credential" }
            : undefined;
        },
      },
    },
    models: bundledModels().map(cortecsModel),
    api: cortecsApi(),
  });
}

export function registerCortecsProvider(models: MutableModels): MutableModels {
  models.setProvider(cortecsProvider());
  return models;
}
