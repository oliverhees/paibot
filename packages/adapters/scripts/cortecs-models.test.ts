// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
// Tests for scripts/cortecs-models.ts. Run with `bun test packages/adapters/scripts/cortecs-models`.
import { describe, expect, test } from "bun:test";
import { parseModelList } from "../src/providers/model/cortecs/model-list.ts";
import { bundledModels } from "./cortecs-models.ts";

const entry = (over: Record<string, unknown> = {}) => ({
  id: "model-a",
  pricing: { input_token: 1, output_token: 2, cache_read_cost: 0.5, cache_write_cost: null },
  context_size: 128_000,
  max_output_tokens: 8_000,
  input_modalities: ["text", "image"],
  supported_features: ["tools", "reasoning"],
  unknown_field: "dropped",
  ...over,
});

describe("bundledModels", () => {
  test("turns a listed model into a bundled one and drops unknown fields", () => {
    expect(bundledModels({ data: [entry()] })).toEqual([
      {
        id: "model-a",
        reasoning: true,
        images: true,
        contextWindow: 128_000,
        maxTokens: 8_000,
        cost: { input: 1, output: 2, cacheRead: 0.5, cacheWrite: 0 },
      },
    ]);
  });

  test("keeps only models with tool calls, sorted by id", () => {
    const out = bundledModels({
      data: [entry({ id: "b" }), entry({ id: "a" }), entry({ id: "c", supported_features: [] })],
    });
    expect(out.map((model) => model.id)).toEqual(["a", "b"]);
  });

  test("rejects a broken entry and counts it, without stopping the rest", () => {
    const bad = [
      entry({ id: "has space" }),
      entry({ id: "x".repeat(129) }),
      entry({ id: "line\nbreak" }),
      entry({ context_size: 1e12 }),
      entry({ max_output_tokens: 0 }),
      entry({ pricing: { input_token: -1, output_token: 2 } }),
      entry({ pricing: { input_token: 1e6, output_token: 2 } }),
      entry({ pricing: { input_token: "1", output_token: 2 } }),
      entry({ supported_features: "tools" }),
      null,
    ];
    const parsed = parseModelList({ data: [...bad, entry({ id: "good" })] });
    expect(parsed.models.map((model) => model.id)).toEqual(["good"]);
    expect(parsed.rejected).toBe(bad.length);
  });

  test("throws when the body has no data array", () => {
    expect(() => bundledModels({})).toThrow("no data array");
    expect(() => bundledModels(null)).toThrow("no data array");
  });
});
