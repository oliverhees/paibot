// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { afterEach, describe, expect, it, vi } from "vitest";
import { availableModel, setupModelSettings } from "./model-settings.test-support.js";

const offering = {
  id: "offering-example",
  connectionId: "operator-connection",
  provider: availableModel.provider,
  modelId: availableModel.id,
  price: { input: 1, output: 2, cacheRead: 0, cacheWrite: 1 },
};
const realName = availableModel.providerName;

afterEach(() => vi.unstubAllEnvs());

/** The model list as a member with funded credits sees it; `admin` makes them a server admin. */
async function creditEntries(options: { admin?: boolean } = {}) {
  vi.stubEnv(
    "MODEL_CREDIT_OFFERINGS",
    JSON.stringify({ defaultOfferingId: offering.id, offerings: [offering] }),
  );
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
  if (options.admin) {
    Object.assign(deps.env, { adminEmails: ["betrieb@example.com"] });
    Object.assign(prisma, {
      user: {
        findUnique: vi.fn(async () => ({ email: "betrieb@example.com", emailVerified: true })),
      },
    });
  }
  const response = await call("models/list", null);
  expect(response.response.status).toBe(200);
  const entries = (await response.response.json()).json as Array<{
    provider: string;
    providerName?: string;
    billing: string;
    creditOfferingId?: string;
  }>;
  const credit = entries.filter((entry) => entry.creditOfferingId === offering.id);
  expect(credit.length).toBeGreaterThan(0);
  return credit;
}

describe("the name members see for the provider behind the credits", () => {
  it("names the provider by the deployment's label for a member", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "PaiBot Router");
    for (const entry of await creditEntries()) {
      expect(entry.providerName).toBe("PaiBot Router");
      expect(entry.billing).not.toContain(realName);
    }
  });

  it("keeps the provider's own name without a label", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "");
    for (const entry of await creditEntries()) expect(entry.providerName).toBe(realName);
  });

  it("shows the real provider to a server admin, who maintains its connection", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "PaiBot Router");
    for (const entry of await creditEntries({ admin: true }))
      expect(entry.providerName).toBe(realName);
  });
});
