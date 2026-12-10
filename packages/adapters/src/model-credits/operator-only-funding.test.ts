// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import type * as Db from "@paibot/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasHostedModelCredits } from "../models/model-selection.js";
import type { ExecutorDeps } from "../runs/executor/executor-deps.js";
import { resolveConnectedModelKey, resolveModelKey } from "../runs/turn/run-model.js";

vi.mock("@paibot/db", async (original) => ({
  ...(await original<typeof Db>()),
  organizationForMember: async () => ({ organizationId: "organization-example" }),
  creditAccount: async () => ({ mode: "credits", balanceMicros: 1000000n }),
}));

const scope = { userId: "member-example", spaceId: "space-example" };
const offering = {
  id: "offering-example",
  connectionId: "operator-connection",
  provider: "cortecs",
  modelId: "mistral-medium-3.5",
  price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 1 },
};
const personal = { id: "personal-connection", secretId: "personal-secret", provider: "cortecs" };

function setup() {
  vi.stubEnv(
    "MODEL_CREDIT_OFFERINGS",
    JSON.stringify({ defaultOfferingId: offering.id, offerings: [offering] }),
  );
  const findUnique = vi.fn(async () => ({
    id: offering.connectionId,
    provider: offering.provider,
    userId: "operator-example",
    secretId: "operator-secret",
  }));
  // Honors the id filter the reserved-provider rule adds to the personal-precedence lookup.
  const credentialFindFirst = vi.fn(async ({ where }: { where: { id?: { in: string[] } } }) =>
    where.id && !where.id.in.includes(personal.id) ? null : personal,
  );
  const load = vi.fn(async (sealed: string) =>
    JSON.stringify({
      kind: "api_key",
      key: sealed === "operator-secret" ? "fake-operator-key" : "fake-personal-key",
    }),
  );
  const deps = {
    billingEnabled: true,
    prisma: {
      userModelCredential: { findUnique, findFirst: credentialFindFirst },
      userModelPreference: { findFirst: vi.fn(async () => null) },
      space: {
        findFirst: vi.fn(async () => ({
          organization: { modelCredits: { mode: "credits", balanceMicros: 1000000n } },
        })),
      },
      secret: {
        findFirst: vi.fn(async ({ where }: { where: { id: string } }) => ({
          id: where.id,
          ciphertext: where.id,
        })),
      },
      organizationModelConnection: {
        findFirst: vi.fn(async () => ({ secretId: "org-secret", ciphertext: "sealed-org" })),
      },
    },
    secretStore: { load },
  } as unknown as ExecutorDeps;
  return { deps, load, findUnique, credentialFindFirst };
}

afterEach(() => vi.unstubAllEnvs());

describe("a provider only the operator may connect", () => {
  it("never calls a member's own key and keeps it from taking precedence over credits", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps, load } = setup();
    const result = await resolveModelKey(
      deps,
      scope.userId,
      scope.spaceId,
      personal,
      offering.provider,
      offering.modelId,
    ).catch((error: unknown) => error);
    // Whatever the run does next, the member's own key is never loaded or sent.
    expect(load).not.toHaveBeenCalledWith("personal-secret", "personal-secret");
    expect(JSON.stringify(result)).not.toContain("fake-personal-key");
    expect(result).toMatchObject({ apiKey: "fake-operator-key", billing: "credits" });
  });

  it("lets credits fund the provider although the member stored a key for it", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = setup();
    await expect(hasHostedModelCredits(deps.prisma, scope, "cortecs")).resolves.toBe(true);
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    // Without the setting the member's own connection takes precedence, as before.
    await expect(hasHostedModelCredits(deps.prisma, scope, "cortecs")).resolves.toBe(false);
  });

  it("keeps the credit offering running unchanged", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps, load } = setup();
    const { credential, resolved } = await resolveConnectedModelKey(
      deps,
      scope,
      offering.provider,
      offering.modelId,
      undefined,
      true,
      `credits:${offering.id}`,
    );
    expect(credential).toBeNull();
    expect(resolved).toMatchObject({
      apiKey: "fake-operator-key",
      connectionId: `credits:${offering.id}`,
      callObserver: expect.any(Object),
      billing: "credits",
    });
    expect(load).toHaveBeenCalledWith("operator-secret", "operator-secret");
  });

  it("still lets the operator's own offering connection run as a personal connection", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps } = setup();
    const operator = {
      id: offering.connectionId,
      secretId: "operator-secret",
      provider: "cortecs",
    };
    const result = await resolveModelKey(
      deps,
      "operator-example",
      scope.spaceId,
      operator,
      offering.provider,
      offering.modelId,
    );
    expect(result).toMatchObject({
      apiKey: "fake-operator-key",
      connectionId: offering.connectionId,
      ownCredential: true,
    });
  });

  it("refuses an organization's own key to that provider before loading it", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps, load } = setup();
    await expect(
      resolveModelKey(
        deps,
        scope.userId,
        scope.spaceId,
        null,
        offering.provider,
        offering.modelId,
        undefined,
        { connectionId: "organization:team-connection" },
      ),
    ).rejects.toThrow("only through its credits");
    expect(load).not.toHaveBeenCalled();
  });

  it("never runs a stored OpenAI-compatible connection on that provider's host", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const { deps, load } = setup();
    load.mockImplementation(async () =>
      JSON.stringify({
        kind: "openai_compatible",
        baseUrl: "https://EU.api.cortecs.ai.:443/v1",
        apiKey: "fake-personal-key",
      }),
    );
    const compatible = {
      id: "compatible-connection",
      secretId: "c-secret",
      provider: "openai-compatible",
    };
    await expect(
      resolveModelKey(
        deps,
        scope.userId,
        scope.spaceId,
        compatible,
        "openai-compatible",
        "mistral-medium-3.5",
      ),
    ).rejects.toThrow("only through its credits");
  });

  it("changes nothing while the setting is empty", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    const { deps, findUnique } = setup();
    const result = await resolveModelKey(
      deps,
      scope.userId,
      scope.spaceId,
      personal,
      offering.provider,
      offering.modelId,
    );
    expect(result).toMatchObject({
      apiKey: "fake-personal-key",
      ownCredential: true,
      billing: "api_key",
    });
    expect(findUnique).not.toHaveBeenCalled();
  });
});
