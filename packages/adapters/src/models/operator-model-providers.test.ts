// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import type { PrismaClient } from "@paibot/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { savedCatalogSelections } from "../runtime/pi/models/pi-live-catalog.js";
import { listModelCredentials } from "./model-credential-list.js";
import { findConnectedModelCredential } from "./model-selection.js";
import {
  modelEndpointOperatorOnly,
  modelProviderOperatorOnly,
  OperatorOnlyModelProviderError,
  operatorModelConnectionIds,
  operatorOnlyModelProviders,
  personalModelConnectionUsable,
  usablePersonalConnectionFilter,
} from "./operator-model-providers.js";

const offerings = (connectionId: string) =>
  JSON.stringify({
    defaultOfferingId: "offering-example",
    offerings: [
      {
        id: "offering-example",
        connectionId,
        provider: "cortecs",
        modelId: "mistral-medium-3.5",
        price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 },
      },
    ],
  });

afterEach(() => vi.unstubAllEnvs());

describe("operator-only model providers", () => {
  it("reserves nothing while the setting is unset or blank", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", undefined);
    expect(operatorOnlyModelProviders().size).toBe(0);
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "  ");
    expect(operatorOnlyModelProviders().size).toBe(0);
    expect(modelProviderOperatorOnly("cortecs")).toBe(false);
    expect(personalModelConnectionUsable({ id: "any", provider: "cortecs" })).toBe(true);
    expect(usablePersonalConnectionFilter("cortecs")).toEqual({});
  });

  it("reads a comma-separated, case-insensitive list", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", " Cortecs , openrouter,");
    expect(operatorOnlyModelProviders()).toEqual(new Set(["cortecs", "openrouter"]));
    expect(modelProviderOperatorOnly("cortecs")).toBe(true);
    expect(modelProviderOperatorOnly("anthropic")).toBe(false);
  });

  it("lets only the connections the credit offerings point at run", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", offerings("operator-connection"));
    expect(operatorModelConnectionIds()).toEqual(new Set(["operator-connection"]));
    expect(personalModelConnectionUsable({ id: "operator-connection", provider: "cortecs" })).toBe(
      true,
    );
    expect(personalModelConnectionUsable({ id: "member-connection", provider: "cortecs" })).toBe(
      false,
    );
    // Other providers keep working with the member's own key.
    expect(personalModelConnectionUsable({ id: "member-connection", provider: "anthropic" })).toBe(
      true,
    );
    expect(usablePersonalConnectionFilter("cortecs")).toEqual({
      id: { in: ["operator-connection"] },
    });
    expect(usablePersonalConnectionFilter("anthropic")).toEqual({});
  });

  it("serves no personal connection of a reserved provider when the offerings are invalid", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", "{not json");
    expect(operatorModelConnectionIds().size).toBe(0);
    expect(personalModelConnectionUsable({ id: "operator-connection", provider: "cortecs" })).toBe(
      false,
    );
  });

  it("matches a reserved provider's host, its subdomains, any case, trailing dot and port", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    for (const url of [
      "https://api.cortecs.ai/v1",
      "https://eu.api.cortecs.ai/v1",
      "HTTPS://API.CORTECS.AI./v1",
      "https://api.cortecs.ai:8443/v1",
      "api.cortecs.ai/v1",
    ])
      expect(modelEndpointOperatorOnly(url)).toBe(true);
    for (const url of [
      "https://api.cortecs.ai.example.com/v1",
      "https://notapi.cortecs.ai.evil/v1",
      "https://xapi.cortecs.ai/v1",
      "https://models.example.com/v1",
      "not a url",
      "",
    ])
      expect(modelEndpointOperatorOnly(url)).toBe(false);
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    expect(modelEndpointOperatorOnly("https://api.cortecs.ai/v1")).toBe(false);
  });

  it("refuses with a clear, coded client error", () => {
    const error = new OperatorOnlyModelProviderError();
    expect(error.message).toContain("only through its credits");
    expect(error.code).toBe("model_provider_operator_only");
  });
});

describe("runtime selection with a reserved provider", () => {
  const scope = { userId: "member-example", spaceId: "space-example" };
  const row = (id: string) => ({
    id,
    userId: scope.userId,
    provider: "cortecs",
    label: "Cortecs",
    secretId: `${id}-secret`,
    createdAt: new Date("2026-12-09T10:00:00Z"),
    updatedAt: new Date("2026-12-09T10:00:00Z"),
    isDefault: false,
    reconnectRequired: false,
    userPreferences: [],
  });

  it("does not select a member's stored connection", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", offerings("operator-connection"));
    const prisma = {
      userModelCredential: { findFirst: vi.fn(async () => row("member-connection")) },
    } as unknown as PrismaClient;
    await expect(
      findConnectedModelCredential(prisma, { load: vi.fn() }, scope, "cortecs", null, {
        credentialId: "member-connection",
      }),
    ).resolves.toBeNull();
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    await expect(
      findConnectedModelCredential(prisma, { load: vi.fn() }, scope, "cortecs", null, {
        credentialId: "member-connection",
      }),
    ).resolves.toMatchObject({ id: "member-connection" });
  });

  it("lists a member's connection for settings, but not as runnable", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", offerings("operator-connection"));
    const prisma = {
      userModelCredential: { findMany: vi.fn(async () => [row("member-connection")]) },
      secret: {
        findMany: vi.fn(async () => [
          { id: "member-connection-secret", ciphertext: "member-connection-secret" },
        ]),
      },
    } as unknown as PrismaClient;
    const secretStore = {
      load: vi.fn(async () => JSON.stringify({ kind: "api_key", key: "fake-member-key" })),
    };
    const listed = await listModelCredentials({ prisma, secretStore }, scope);
    expect(listed.map((credential) => credential.id)).toEqual(["member-connection"]);
    secretStore.load.mockClear();
    const runnable = await listModelCredentials({ prisma, secretStore }, scope, { runnable: true });
    expect(runnable).toEqual([]);
    expect(secretStore.load).toHaveBeenCalledTimes(0);
  });

  it("keeps no saved selection listed for a member's unused connection", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    vi.stubEnv("MODEL_CREDIT_OFFERINGS", offerings("operator-connection"));
    const none = { findMany: vi.fn(async () => []) };
    const prisma = {
      userModelCredential: {
        findMany: vi.fn(async () => [
          { id: "member-connection", provider: "cortecs", userPreferences: [{ modelId: "m-1" }] },
          { id: "other", provider: "anthropic", userPreferences: [{ modelId: "m-2" }] },
        ]),
      },
      bot: none,
      routine: none,
      userModelRoleChoice: none,
      spaceModelRoleChoice: none,
      deploymentSettings: { findFirst: vi.fn(async () => null) },
    } as unknown as PrismaClient;
    const selections = await savedCatalogSelections(prisma, scope.userId);
    expect(selections.has("cortecs:m-1")).toBe(false);
    expect(selections.has("anthropic:m-2")).toBe(true);
  });
});
