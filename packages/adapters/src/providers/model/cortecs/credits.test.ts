// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approvedModelCreditCatalogEntry,
  approvedModelCreditMaterial,
  ModelCreditConnectionUnavailableError,
  modelCreditUsageLookup,
} from "../../../model-credits/routing.js";
import { CORTECS_PROVIDER_ID } from "./provider-id.js";

vi.mock("@paibot/db", () => ({ runAsSystem: (_label: string, work: () => unknown) => work() }));

const offering = {
  id: "cortecs-offering",
  connectionId: "operator-connection",
  provider: CORTECS_PROVIDER_ID,
  modelId: "claude-haiku-5.5",
  price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 1 },
};

function setup(
  secret: object = { kind: "api_key", key: "fake-cortecs-key" },
  provider = "cortecs",
) {
  vi.stubEnv(
    "MODEL_CREDIT_OFFERINGS",
    JSON.stringify({ defaultOfferingId: offering.id, offerings: [offering] }),
  );
  const findUnique = vi.fn(async () => ({
    id: offering.connectionId,
    provider,
    userId: "operator",
    secretId: "operator-secret",
  }));
  const findFirst = vi.fn(async () => ({ id: "operator-secret", ciphertext: "fake-sealed" }));
  const load = vi.fn(async () => JSON.stringify(secret));
  return {
    prisma: { userModelCredential: { findUnique }, secret: { findFirst } } as never,
    secrets: { load },
    findUnique,
    load,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("a Cortecs offering", () => {
  it("runs on the operator's Cortecs connection and carries its zero data retention", async () => {
    const deps = setup({ kind: "api_key", key: "fake-cortecs-key", zeroDataRetention: true });
    await expect(
      approvedModelCreditMaterial(deps.prisma, deps.secrets, CORTECS_PROVIDER_ID, offering.modelId),
    ).resolves.toMatchObject({ apiKey: "fake-cortecs-key", zeroDataRetention: true });
  });

  it("describes the approved model from the bundled list", async () => {
    const deps = setup();
    const entry = await approvedModelCreditCatalogEntry(
      deps.prisma,
      deps.secrets,
      CORTECS_PROVIDER_ID,
      offering.modelId,
    );
    expect(entry).toMatchObject({ provider: CORTECS_PROVIDER_ID, id: offering.modelId });
  });

  it("describes an approved model the bundled list does not have, borrowing a sibling's limits", async () => {
    const deps = setup();
    const modelId = "claude-haiku-5.5-20991231";
    vi.stubEnv(
      "MODEL_CREDIT_OFFERINGS",
      JSON.stringify({
        defaultOfferingId: offering.id,
        offerings: [{ ...offering, modelId }],
      }),
    );
    const entry = await approvedModelCreditCatalogEntry(
      deps.prisma,
      deps.secrets,
      CORTECS_PROVIDER_ID,
      modelId,
    );
    expect(entry).toMatchObject({ provider: CORTECS_PROVIDER_ID, id: modelId, live: true });
  });

  it("refuses a connection of another provider and a custom endpoint", async () => {
    const other = setup(undefined, "openrouter");
    await expect(
      approvedModelCreditMaterial(
        other.prisma,
        other.secrets,
        CORTECS_PROVIDER_ID,
        offering.modelId,
      ),
    ).rejects.toBeInstanceOf(ModelCreditConnectionUnavailableError);
    expect(other.load).not.toHaveBeenCalled();
    const custom = setup({
      kind: "openai_compatible",
      baseUrl: "https://api.cortecs.ai/v1",
      apiKey: "k",
    });
    await expect(
      approvedModelCreditMaterial(
        custom.prisma,
        custom.secrets,
        CORTECS_PROVIDER_ID,
        offering.modelId,
      ),
    ).rejects.toThrow("requires an API key");
  });

  it("has no usage lookup, so an unknown outcome stays reserved", async () => {
    const deps = setup();
    await expect(
      modelCreditUsageLookup(deps.prisma, deps.secrets, offering),
    ).resolves.toBeUndefined();
    expect(deps.findUnique).not.toHaveBeenCalled();
  });
});
