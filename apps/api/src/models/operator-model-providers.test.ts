// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import type { CodexLiveCatalog } from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import { ModelConnectInputSchema } from "@paibot/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouterDeps } from "../router.js";
import { createModelConnector, prepareModelCredential } from "./model-credentials.js";
import { availableModel, setupModelSettings } from "./model-settings.test-support.js";
import {
  assertMayConnectModelProvider,
  assertMayUseModelEndpoint,
} from "./operator-model-providers.js";

const member = { userId: "member-example", spaceId: "space-example" } as Actor;
const offering = {
  id: "offering-example",
  connectionId: "operator-connection",
  provider: availableModel.provider,
  modelId: availableModel.id,
  price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 1 },
};
const stubOfferings = () =>
  vi.stubEnv(
    "MODEL_CREDIT_OFFERINGS",
    JSON.stringify({ defaultOfferingId: offering.id, offerings: [offering] }),
  );

/** An account that is no admin and owns no offering connection unless told otherwise. */
function operatorDeps(options: { admin?: boolean; ownsOfferingConnection?: boolean } = {}) {
  const credentialFindFirst = vi.fn(async () =>
    options.ownsOfferingConnection ? { id: offering.connectionId } : null,
  );
  const userFindUnique = vi.fn(async () => ({
    email: "betrieb@example.com",
    emailVerified: true,
  }));
  const deps = {
    prisma: {
      userModelCredential: { findFirst: credentialFindFirst },
      user: { findUnique: userFindUnique },
    },
    env: { adminEmails: options.admin ? ["betrieb@example.com"] : [] },
  } as unknown as RouterDeps;
  return { deps, credentialFindFirst, userFindUnique };
}

afterEach(() => vi.unstubAllEnvs());

describe("connecting a provider only the operator may connect", () => {
  it("refuses a member, with its own code", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    stubOfferings();
    const { deps } = operatorDeps();
    await expect(
      assertMayConnectModelProvider(deps, member.userId, "cortecs"),
    ).rejects.toMatchObject({
      code: "model_provider_operator_only",
      message: expect.stringContaining("only through its credits"),
    });
  });

  it("lets a server admin add the first connection before any offering names it", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = operatorDeps({ admin: true });
    await expect(
      assertMayConnectModelProvider(deps, member.userId, "cortecs"),
    ).resolves.toBeUndefined();
  });

  it("lets the owner of an offering's connection maintain it", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    stubOfferings();
    const { deps, credentialFindFirst } = operatorDeps({ ownsOfferingConnection: true });
    await expect(
      assertMayConnectModelProvider(deps, member.userId, "cortecs"),
    ).resolves.toBeUndefined();
    expect(credentialFindFirst).toHaveBeenCalledWith({
      where: { userId: member.userId, id: { in: [offering.connectionId] } },
      select: { id: true },
    });
  });

  it("leaves other providers and an empty setting alone, without reading accounts", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps, credentialFindFirst, userFindUnique } = operatorDeps();
    await expect(
      assertMayConnectModelProvider(deps, member.userId, "anthropic"),
    ).resolves.toBeUndefined();
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    await expect(
      assertMayConnectModelProvider(deps, member.userId, "cortecs"),
    ).resolves.toBeUndefined();
    expect(credentialFindFirst).not.toHaveBeenCalled();
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it("refuses saving a member's key before the key is stored", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = operatorDeps();
    const put = vi.fn();
    Object.assign(deps, { secrets: { put } });
    await expect(
      prepareModelCredential(
        deps,
        member,
        { provider: "cortecs", credentialId: null, plaintext: "fixture-key" },
        {} as CodexLiveCatalog,
      ),
    ).rejects.toThrow("only through its credits");
    expect(put).not.toHaveBeenCalled();
  });

  it("refuses testing a member's key before the provider is contacted", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = operatorDeps();
    const check = vi.fn();
    Object.assign(deps, { modelConnectionCheck: check });
    const { verifyModelConnection } = createModelConnector(deps, {} as CodexLiveCatalog);
    await expect(
      verifyModelConnection(
        member,
        ModelConnectInputSchema.parse({
          provider: "cortecs",
          apiKey: "fixture-key",
          modelId: "mistral-medium-3.5",
        }),
        undefined,
      ),
    ).rejects.toThrow("only through its credits");
    expect(check).not.toHaveBeenCalled();
  });
});

describe("the model list with a provider only the operator may connect", () => {
  const providerEntries = async (call: ReturnType<typeof setupModelSettings>["call"]) => {
    const response = await call("models/list", null);
    expect(response.response.status).toBe(200);
    const entries = (await response.response.json()).json as Array<{
      provider: string;
      creditOfferingId?: string;
    }>;
    return entries.filter((entry) => entry.provider === offering.provider);
  };

  it("hides the provider from members and keeps it for an empty setting", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", offering.provider);
    const { call } = setupModelSettings();
    expect(await providerEntries(call)).toEqual([]);
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    expect((await providerEntries(call)).length).toBeGreaterThan(0);
  });

  it("shows the provider to a server admin, who connects the operator's key", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", offering.provider);
    const { call, deps, prisma } = setupModelSettings();
    Object.assign(deps.env, { adminEmails: ["betrieb@example.com"] });
    Object.assign(prisma, {
      user: {
        findUnique: vi.fn(async () => ({ email: "betrieb@example.com", emailVerified: true })),
      },
    });
    expect((await providerEntries(call)).length).toBeGreaterThan(0);
  });

  it("keeps listing the provider's credit offerings for members", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", offering.provider);
    stubOfferings();
    const { call, deps, prisma } = setupModelSettings({ credits: true });
    deps.billing = { modelCreditsEnabled: true } as never;
    Object.assign(prisma.userModelCredential, {
      findUnique: vi.fn(async () => ({
        id: offering.connectionId,
        provider: offering.provider,
        userId: "operator-example",
        secretId: "operator-secret",
      })),
    });
    const entries = await providerEntries(call);
    expect(entries).toContainEqual(
      expect.objectContaining({ id: offering.modelId, creditOfferingId: offering.id }),
    );
    expect(entries.every((entry) => entry.creditOfferingId === offering.id)).toBe(true);
  });
});

describe("an OpenAI-compatible endpoint on a reserved provider's host", () => {
  const refusedCode = async (response: Response) => {
    expect(response.status).toBe(400);
    return ((await response.json()) as { json: { code?: string } }).json.code;
  };

  it.each([
    "https://api.cortecs.ai/v1",
    "https://eu.api.cortecs.ai/v1",
    "HTTPS://API.CORTECS.AI./v1",
    "https://api.cortecs.ai:8443/v1",
  ])("refuses a member probing and connecting %s", async (baseUrl) => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { call } = setupModelSettings();
    const probe = await call("models/probeOpenAiCompatible", { baseUrl, apiKey: "fixture-key" });
    expect(await refusedCode(probe.response)).toBe("model_provider_operator_only");
    const connect = await call("models/connect", {
      provider: "openai-compatible",
      baseUrl,
      modelId: "mistral-medium-3.5",
      apiKey: "fixture-key",
    });
    expect(await refusedCode(connect.response)).toBe("model_provider_operator_only");
  });

  it("refuses saving such an endpoint before the key is stored", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = operatorDeps();
    const put = vi.fn();
    Object.assign(deps, { secrets: { put } });
    await expect(
      prepareModelCredential(
        deps,
        member,
        {
          provider: "openai-compatible",
          credentialId: null,
          plaintext: JSON.stringify({
            kind: "openai_compatible",
            baseUrl: "https://api.cortecs.ai/v1",
            apiKey: "fixture-key",
          }),
        },
        {} as CodexLiveCatalog,
      ),
    ).rejects.toThrow("only through its credits");
    expect(put).not.toHaveBeenCalled();
  });

  it("lets an admin use it and leaves other hosts and an empty setting alone", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    await expect(
      assertMayUseModelEndpoint(
        operatorDeps({ admin: true }).deps,
        member.userId,
        "https://api.cortecs.ai/v1",
      ),
    ).resolves.toBeUndefined();
    const { deps } = operatorDeps();
    for (const other of [
      "https://api.cortecs.ai.example.com/v1",
      "https://notcortecs.ai/v1",
      "https://models.example.com/v1",
    ])
      await expect(assertMayUseModelEndpoint(deps, member.userId, other)).resolves.toBeUndefined();
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    await expect(
      assertMayUseModelEndpoint(deps, member.userId, "https://api.cortecs.ai/v1"),
    ).resolves.toBeUndefined();
  });
});
