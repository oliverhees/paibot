// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import type { Api, Context, Model } from "@earendil-works/pi-ai";
import type { AgentRuntimeEvent } from "@paibot/adapter-kit";
import { ConnectionSetupError } from "@paibot/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withDataRetention } from "../../../models/endpoints/data-retention.js";
import { modelProviderDefinition } from "../../../models/model-provider-registry.js";
import {
  catalogProviderProbeBaseUrl,
  creditsCanPriceModel,
  listPiCatalog,
  verifyCatalogProviderApiKey,
} from "../../../runtime/pi/models/pi-models.js";
import { paibotModels } from "../../../runtime/pi/models/pi-registry.js";
import { observedPiStream } from "../../../runtime/pi/usage/pi-usage.js";
import { cortecsProvider } from "./provider.js";
import { CORTECS_BASE_URL, CORTECS_COST_UNIT_HEADER, CORTECS_PROVIDER_ID } from "./provider-id.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

const context: Context = { messages: [{ role: "user", content: "Hi", timestamp: 0 }] };

const models = paibotModels();
const cortecsModels = () => models.getProvider(CORTECS_PROVIDER_ID)?.getModels() ?? [];
const model = () => {
  const found = cortecsModels().find((entry) => entry.id === "claude-haiku-5.5");
  if (!found) throw new Error("fixture model missing from the bundled list");
  return found;
};

type Wire = { headers: Headers; body: Record<string, unknown> };

/** One real turn through pi-ai's chat completions client, answered by a fixture instead of the network. */
async function wire(
  target: Model<Api>,
  options: { onPayload?: (payload: unknown) => unknown } = {},
): Promise<Wire> {
  let sent: Wire | undefined;
  const stream = models.streamSimple(target, context, {
    apiKey: "fake-cortecs-key",
    ...options,
    fetch: async (_url, init) => {
      sent = {
        headers: new Headers(init?.headers),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      };
      return new Response(
        `data: ${JSON.stringify({ id: "x", choices: [{ index: 0, delta: { role: "assistant", content: "Hi" }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
        { headers: { "content-type": "text/event-stream" } },
      );
    },
  });
  await stream.result();
  if (!sent) throw new Error("no request was sent");
  return sent;
}

describe("Cortecs provider", () => {
  it("is added to the registry PaiBot runs on, and listed in the catalog", () => {
    expect(models.getProvider(CORTECS_PROVIDER_ID)?.name).toBe("Cortecs");
    expect(cortecsModels().length).toBeGreaterThan(50);
    expect(listPiCatalog().some((entry) => entry.provider === CORTECS_PROVIDER_ID)).toBe(true);
  });

  it("sends every model to the Cortecs endpoint over chat completions", () => {
    for (const entry of cortecsModels()) {
      expect(entry).toMatchObject({
        api: "openai-completions",
        provider: CORTECS_PROVIDER_ID,
        baseUrl: CORTECS_BASE_URL,
      });
      expect(entry.input).toContain("text");
    }
  });

  it("asks for costs in US dollars on every model, because the default unit is credits", () => {
    for (const entry of cortecsModels()) {
      expect(entry.headers, entry.id).toEqual({ [CORTECS_COST_UNIT_HEADER]: "USD" });
    }
  });

  it("puts that cost unit on the wire", async () => {
    const sent = await wire(model());
    expect(sent.headers.get(CORTECS_COST_UNIT_HEADER)).toBe("USD");
    expect(sent.headers.get("authorization")).toBe("Bearer fake-cortecs-key");
  });

  it("turns model fallback off, so the model the user picked is the one that answers", async () => {
    const { body } = await wire(model());
    expect(body.enable_model_fallback).toBe(false);
    expect(body.model).toBe("claude-haiku-5.5");
  });

  it("keeps OpenRouter's and OpenAI's own fields out of the request", async () => {
    const { body } = await wire(model());
    expect(body).not.toHaveProperty("provider");
    expect(body).not.toHaveProperty("store");
    expect(body).not.toHaveProperty("allow_zero_data_retention");
    expect(body).not.toHaveProperty("eu_native");
  });

  it("lets a caller's own payload hook run first, and still adds its fields after it", async () => {
    const { body } = await wire(model(), {
      onPayload: (payload) => ({ ...(payload as object), enable_model_fallback: true, marker: 1 }),
    });
    expect(body).toMatchObject({ marker: 1, enable_model_fallback: false });
  });

  it("sends allow_zero_data_retention, and never a provider object, when the connection asks", async () => {
    const protectedModel = withDataRetention(model(), { zeroDataRetention: true });
    const { body } = await wire(protectedModel);
    expect(body.allow_zero_data_retention).toBe(true);
    expect(body).not.toHaveProperty("provider");
    // The flag is the connection's, so another connection of the same model stays without it.
    expect(await wire(withDataRetention(model(), {}))).toMatchObject({
      body: { enable_model_fallback: false },
    });
    expect((await wire(model())).body).not.toHaveProperty("allow_zero_data_retention");
  });

  it("offers the zero data retention switch in the catalog", () => {
    const entry = listPiCatalog().find((item) => item.provider === CORTECS_PROVIDER_ID);
    expect(entry?.dataRetentionControl).toBe(true);
  });

  it("marks reasoning models with effort levels and the others without", () => {
    const reasoning = cortecsModels().find((entry) => entry.reasoning);
    expect(reasoning?.compat).toMatchObject({ supportsReasoningEffort: true });
    expect(reasoning?.thinkingLevelMap).toMatchObject({ off: "none" });
    const plain = cortecsModels().find((entry) => !entry.reasoning);
    expect(plain?.compat).toMatchObject({ supportsReasoningEffort: false });
    expect(plain?.thinkingLevelMap).toBeUndefined();
  });

  it("recommends a bundled model", () => {
    const recommended = modelProviderDefinition(CORTECS_PROVIDER_ID)?.recommendedModel;
    expect(cortecsModels().map((entry) => entry.id)).toContain(recommended);
  });
});

describe("Cortecs key", () => {
  const resolve = (credential: { type: "api_key"; key: string } | undefined) => {
    const auth = cortecsProvider().auth.apiKey;
    return auth?.resolve({
      ctx: { env: async () => "key-from-the-environment" } as never,
      credential,
      signal: new AbortController().signal,
    });
  };

  it("takes the key of a saved connection and nothing from the environment", async () => {
    vi.stubEnv("CORTECS_API_KEY", "key-from-the-environment");
    await expect(resolve({ type: "api_key", key: "saved-key" })).resolves.toMatchObject({
      auth: { apiKey: "saved-key" },
    });
    await expect(resolve(undefined)).resolves.toBeUndefined();
  });

  const check = (status: number) =>
    verifyCatalogProviderApiKey(
      { provider: CORTECS_PROVIDER_ID, apiKey: "fake-key" },
      vi.fn<typeof fetch>(async () => new Response("{}", { status })),
    );

  it("refuses a key Cortecs answers 401 for", async () => {
    await expect(check(401)).rejects.toBeInstanceOf(ConnectionSetupError);
  });

  it("accepts an inference key, which Cortecs answers 403 for because it is no management key", async () => {
    await expect(check(403)).resolves.toBeUndefined();
  });

  it("refuses a management key, which Cortecs answers 200 for: it can manage the account", async () => {
    await expect(check(200)).rejects.toBeInstanceOf(ConnectionSetupError);
  });

  it("does not block saving a key because Cortecs is down", async () => {
    await expect(check(503)).resolves.toBeUndefined();
  });

  it("checks the key on the management endpoint, not the open models list", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response("{}", { status: 403 }));
    await verifyCatalogProviderApiKey({ provider: CORTECS_PROVIDER_ID, apiKey: "k" }, fetchImpl);
    expect(String(fetchImpl.mock.calls[0]?.[0])).toBe(`${CORTECS_BASE_URL}/manage/api-keys`);
  });

  it("lists live models from the pinned Cortecs address", () => {
    expect(catalogProviderProbeBaseUrl(CORTECS_PROVIDER_ID)).toBe(CORTECS_BASE_URL);
  });
});

describe("Cortecs cost", () => {
  async function costOf(usage: object) {
    const events: AgentRuntimeEvent[] = [];
    const stream = await observedPiStream(
      models,
      model(),
      context,
      {
        apiKey: "fake-cortecs-key",
        fetch: async () =>
          new Response(
            `data: ${JSON.stringify({ id: "x", choices: [{ index: 0, delta: { role: "assistant", content: "Hi" }, finish_reason: "stop" }] })}\n\n` +
              `data: ${JSON.stringify({ id: "x", choices: [], usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12, ...usage } })}\n\ndata: [DONE]\n\n`,
            { headers: { "content-type": "text/event-stream" } },
          ),
      },
      (event) => events.push(event),
    );
    for await (const _event of stream) {
      /* consumed for its usage event */
    }
    return events.find((event) => event.type === "usage");
  }

  it("charges the total with the routing fee, as dollars", async () => {
    const usage = await costOf({
      cost: 0.0004,
      cost_details: { total_cost_excl_tax: 0.00046, routing_fee_cost: 0.00006 },
    });
    expect(usage).toMatchObject({ costUsd: 0.00046, costSource: "provider-reported" });
  });

  it("ignores the credit-scaled number a request without the unit header would return", async () => {
    // 460 credits is 0.00046 EUR. Read as dollars it would be about a million times too high.
    const usage = await costOf({ cost: 400, cost_details: { total_cost_excl_tax: 0.00046 } });
    expect(usage).toMatchObject({ costUsd: 0.00046 });
  });

  it("falls back to the cost without the fee when no total comes back", async () => {
    expect(await costOf({ cost: 0.0004 })).toMatchObject({
      costUsd: 0.0004,
      costSource: "provider-reported",
    });
  });
});

describe("Cortecs and PaiBot credits", () => {
  const id = "claude-haiku-5.5";

  it("is not offered for credits without an approved offering, because its listed prices are minimums", () => {
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", undefined);
    expect(creditsCanPriceModel({ provider: CORTECS_PROVIDER_ID, id })).toBe(false);
    // The gate is Cortecs' own: a provider with real prices still passes.
    const deepseek = listPiCatalog().find((entry) => entry.provider === "deepseek");
    expect(creditsCanPriceModel({ provider: "deepseek", id: deepseek?.id ?? "" })).toBe(true);
  });

  it("is offered once an operator approves it with a price", () => {
    vi.stubEnv(
      "MODEL_CREDIT_OFFERINGS",
      JSON.stringify({
        defaultOfferingId: "cortecs-offering",
        offerings: [
          {
            id: "cortecs-offering",
            connectionId: "operator-connection",
            provider: CORTECS_PROVIDER_ID,
            modelId: id,
            price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 1 },
          },
        ],
      }),
    );
    expect(creditsCanPriceModel({ provider: CORTECS_PROVIDER_ID, id })).toBe(true);
  });
});
