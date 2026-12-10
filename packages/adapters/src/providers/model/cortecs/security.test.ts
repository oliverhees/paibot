// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
// Attack tests: what reaches Cortecs on the wire, and what PaiBot believes of the answer.
import type { Api, Context, Model } from "@earendil-works/pi-ai";
import type { AgentRuntimeEvent } from "@paibot/adapter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveRuntimeModel } from "../../../runtime/pi/pi-runtime-models.js";
import { observedPiStream } from "../../../runtime/pi/usage/pi-usage.js";

afterEach(() => vi.unstubAllEnvs());

const context: Context = { messages: [{ role: "user", content: "Hi", timestamp: 0 }] };
const chunk = (extra: object) => `data: ${JSON.stringify({ id: "x", ...extra })}\n\n`;
const sse = (usage?: object, contentType = "text/event-stream") =>
  new Response(
    chunk({
      choices: [{ index: 0, delta: { role: "assistant", content: "Hi" }, finish_reason: "stop" }],
    }) +
      (usage ? chunk({ choices: [], usage }) : "") +
      "data: [DONE]\n\n",
    { headers: { "content-type": contentType } },
  );

function resolved(zdr: boolean) {
  const r = resolveRuntimeModel({
    provider: "cortecs",
    id: "mistral-medium-3.5",
    apiKey: "fake",
    ...(zdr ? { zeroDataRetention: true } : {}),
  } as never);
  if (!r.model) throw new Error("no model");
  return r;
}

async function wire(r: ReturnType<typeof resolved>, onPayload?: (p: unknown) => unknown) {
  let body: Record<string, unknown> | undefined;
  let url = "";
  const stream = r.models.streamSimple(r.model as Model<Api>, context, {
    apiKey: r.apiKey,
    ...(onPayload ? { onPayload } : {}),
    fetch: async (u, init) => {
      url = String(u);
      body = JSON.parse(String(init?.body));
      return sse();
    },
  });
  await stream.result();
  return { body: body as Record<string, unknown>, url };
}

async function usageOf(usage: object, contentType?: string) {
  const r = resolved(false);
  const events: AgentRuntimeEvent[] = [];
  const stream = await observedPiStream(
    r.models,
    r.model as Model<Api>,
    context,
    { apiKey: "fake", fetch: async () => sse(usage, contentType) },
    (event) => events.push(event),
  );
  for await (const _event of stream) {
    /* consumed for its usage event */
  }
  return events.find((event) => event.type === "usage") as
    | { costUsd?: number | null; costSource?: string | null }
    | undefined;
}

describe("Cortecs request body", () => {
  it("sends zero data retention, fallback off and the fixed host through the runtime path", async () => {
    const { body, url } = await wire(resolved(true));
    expect(url.startsWith("https://api.cortecs.ai/v1/")).toBe(true);
    expect(body.allow_zero_data_retention).toBe(true);
    expect(body.enable_model_fallback).toBe(false);
  });

  it("drops a fallbacks list and a retention value an earlier hook set", async () => {
    const { body } = await wire(resolved(true), (payload) => ({
      ...(payload as object),
      fallbacks: ["gpt-oss-20b"],
      allow_zero_data_retention: false,
      enable_model_fallback: true,
    }));
    expect(body).not.toHaveProperty("fallbacks");
    expect(body.allow_zero_data_retention).toBe(true);
    expect(body.enable_model_fallback).toBe(false);
  });

  it("drops a fallbacks list on a connection without zero data retention too", async () => {
    const { body } = await wire(resolved(false), (payload) => ({
      ...(payload as object),
      fallbacks: ["gpt-oss-20b"],
      allow_zero_data_retention: true,
    }));
    expect(body).not.toHaveProperty("fallbacks");
    expect(body).not.toHaveProperty("allow_zero_data_retention");
    expect(body.enable_model_fallback).toBe(false);
  });

  it("stops the request when an earlier hook returns a body that is not an object", async () => {
    for (const bad of ["text", ["list"], 7]) {
      let sent = false;
      const r = resolved(true);
      const stream = r.models.streamSimple(r.model as Model<Api>, context, {
        apiKey: r.apiKey,
        onPayload: () => bad,
        fetch: async () => {
          sent = true;
          return sse();
        },
      });
      const result = await stream.result();
      expect(result.stopReason).toBe("error");
      expect(sent).toBe(false);
    }
  });

  it("takes no key from CORTECS_API_KEY", () => {
    vi.stubEnv("CORTECS_API_KEY", "env-key");
    const r = resolveRuntimeModel({ provider: "cortecs", id: "mistral-medium-3.5" } as never);
    expect(r.apiKey).toBeUndefined();
  });
});

describe("Cortecs cost the answer reports", () => {
  it("drops a cost in credits that arrives alone, and uses the estimate", async () => {
    // 460 credits is 0.00046 EUR. Read as dollars it would be far above this call's ceiling.
    const usage = await usageOf({
      prompt_tokens: 10,
      completion_tokens: 2,
      total_tokens: 12,
      cost: 400,
    });
    expect(usage?.costSource).toBe("pi-catalog-estimate");
    expect(usage?.costUsd).toBeLessThan(0.01);
  });

  it("drops the total with the routing fee when that one is in credits", async () => {
    const usage = await usageOf({
      prompt_tokens: 10,
      completion_tokens: 2,
      total_tokens: 12,
      cost: 0.0004,
      cost_details: { total_cost_excl_tax: 460 },
    });
    expect(usage?.costSource).toBe("pi-catalog-estimate");
    expect(usage?.costUsd).toBeLessThan(0.01);
  });

  it("keeps a reported cost near the listed prices", async () => {
    const usage = await usageOf({
      prompt_tokens: 10,
      completion_tokens: 2,
      total_tokens: 12,
      cost: 0.0004,
      cost_details: { total_cost_excl_tax: 0.00046 },
    });
    expect(usage).toMatchObject({ costUsd: 0.00046, costSource: "provider-reported" });
  });

  it("applies the same rule when the usage arrives through the stream-event hook", async () => {
    // Without the event-stream content type, the fetch wrapper does not read the body, so only
    // the provider stream event carries the usage, and it must know the model's provider.
    const usage = await usageOf(
      {
        prompt_tokens: 10,
        completion_tokens: 2,
        total_tokens: 12,
        cost: 0.0004,
        cost_details: { total_cost_excl_tax: 0.00046 },
      },
      "application/octet-stream",
    );
    expect(usage).toMatchObject({ costUsd: 0.00046, costSource: "provider-reported" });
  });
});
