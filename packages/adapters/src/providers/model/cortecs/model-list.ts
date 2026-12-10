// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
//
// The two shapes of Cortecs model data that cross a boundary: the provider's public list (read by
// packages/adapters/scripts/cortecs-models.ts) and the bundled models.json (read at startup).
// Both are checked with
// Zod. This lives in the package, not in scripts/, because only the package resolves `zod`.
import { z } from "zod";

/** An id is a plain name; anything else could carry control characters into code and logs. */
const modelId = z.string().regex(/^[A-Za-z0-9._:/-]{1,128}$/);
/** USD per million tokens. The dearest listed model is around 60; far above that is not a price. */
const price = z.number().finite().min(0).max(1000);
/** Context and output sizes. The largest listed window is around 1M. */
const limit = z.number().int().positive().max(10_000_000);

export const bundledCortecsModelSchema = z.object({
  id: modelId,
  reasoning: z.boolean(),
  images: z.boolean(),
  contextWindow: limit,
  maxTokens: limit,
  cost: z.object({ input: price, output: price, cacheRead: price, cacheWrite: price }),
});

export const bundledCortecsModelsSchema = z.array(bundledCortecsModelSchema);

/** The fields of the provider's list that are read; every other field is dropped, not copied. */
const listedModelSchema = z.object({
  id: modelId,
  pricing: z.object({
    input_token: price,
    output_token: price,
    cache_read_cost: price.nullish(),
    cache_write_cost: price.nullish(),
  }),
  context_size: limit,
  max_output_tokens: limit,
  input_modalities: z.array(z.string()),
  supported_features: z.array(z.string()),
});

export type ParsedModelList = {
  /** Models a run can use (tool calls), in a stable order. */
  models: z.infer<typeof bundledCortecsModelsSchema>;
  /** Entries that did not match the shape and were left out, not guessed. */
  rejected: number;
};

/** Models a run can use, from the body of the provider's list. A bad entry is left out and counted. */
export function parseModelList(body: unknown): ParsedModelList {
  const data = z.object({ data: z.array(z.unknown()) }).safeParse(body);
  if (!data.success) throw new Error("Cortecs model list has no data array");
  const models: ParsedModelList["models"] = [];
  let rejected = 0;
  for (const raw of data.data.data) {
    const parsed = listedModelSchema.safeParse(raw);
    if (!parsed.success) {
      rejected += 1;
      continue;
    }
    const model = parsed.data;
    if (!model.supported_features.includes("tools")) continue;
    models.push({
      id: model.id,
      reasoning: model.supported_features.includes("reasoning"),
      images: model.input_modalities.includes("image"),
      contextWindow: model.context_size,
      maxTokens: model.max_output_tokens,
      cost: {
        input: model.pricing.input_token,
        output: model.pricing.output_token,
        cacheRead: model.pricing.cache_read_cost ?? 0,
        cacheWrite: model.pricing.cache_write_cost ?? 0,
      },
    });
  }
  models.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { models, rejected };
}
