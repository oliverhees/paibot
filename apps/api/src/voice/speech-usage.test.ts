import { describe, expect, it, vi } from "vitest";
import type { DeploymentVoice } from "./deployment-config.js";
import { readSpeechUsage } from "./speech-usage.js";

const ACTOR = { spaceId: "space-1", userId: "user-1" };
const NOW = new Date("2026-12-10T12:00:00Z");

function voice(audience: "all" | "credit-plan"): DeploymentVoice {
  return { audience } as unknown as DeploymentVoice;
}

/** `role` is the caller's role in the Space's organization; a guest owns an organization of their own. */
function fakePrisma(billing: object | null, role = "owner", ownOrganization = "org-guest") {
  const groupBy = vi.fn().mockResolvedValue([
    { unit: "characters", _sum: { accountedMicros: 10_000n, units: 1200 } },
    { unit: "seconds", _sum: { accountedMicros: 5_000n, units: 30 } },
  ]);
  return {
    prisma: {
      space: { findUnique: vi.fn().mockResolvedValue({ organizationId: "org-1" }) },
      member: {
        findUnique: vi.fn().mockResolvedValue(role === "none" ? null : { role }),
        findMany: vi.fn().mockResolvedValue([{ organizationId: ownOrganization, role: "owner" }]),
      },
      deploymentSettings: { findUnique: vi.fn().mockResolvedValue({ modelCreditsEnabled: true }) },
      organization: {
        findUnique: vi.fn().mockResolvedValue({ modelCredits: null, billing }),
      },
      accessGrant: {
        aggregate: vi
          .fn()
          .mockResolvedValue({ _sum: { creditCents: null }, _min: { appliedAt: null } }),
      },
      speechCost: { groupBy },
    },
    groupBy,
  };
}

const plan = {
  status: "active",
  creditAmountCents: 3000,
  byokPriceCents: null,
  cancelAtPeriodEnd: false,
  currentPeriodStartsAt: new Date("2026-12-01T00:00:00Z"),
  currentPeriodEndsAt: new Date("2027-01-01T00:00:00Z"),
  byokInterval: null,
  byokTier: null,
};

describe("readSpeechUsage", () => {
  it("reports used, allowed, characters and seconds for an account with included speech", async () => {
    const { prisma } = fakePrisma(plan);
    const usage = await readSpeechUsage(
      { prisma: prisma as never, deploymentVoice: voice("credit-plan") },
      ACTOR,
      NOW,
    );
    expect(usage).toEqual({
      usedMicros: 15_000,
      limitMicros: 6_000_000,
      since: "2026-12-01T00:00:00.000Z",
      characters: 1200,
      seconds: 30,
    });
  });

  it("reports nothing when the deployment has no hosted speech", async () => {
    const { prisma, groupBy } = fakePrisma(plan);
    await expect(readSpeechUsage({ prisma: prisma as never }, ACTOR, NOW)).resolves.toBeNull();
    expect(groupBy).not.toHaveBeenCalled();
  });

  it.each([
    ["no billing", null],
    ["an own-key plan", { ...plan, byokPriceCents: 1500 }],
    ["a cancelled plan", { ...plan, status: "canceled" }],
  ])("reports nothing for %s when hosted speech needs a plan", async (_name, billing) => {
    const { prisma, groupBy } = fakePrisma(billing);
    await expect(
      readSpeechUsage(
        { prisma: prisma as never, deploymentVoice: voice("credit-plan") },
        ACTOR,
        NOW,
      ),
    ).resolves.toBeNull();
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("an audience of everyone needs no plan", async () => {
    const { prisma } = fakePrisma(null);
    const usage = await readSpeechUsage(
      { prisma: prisma as never, deploymentVoice: voice("all") },
      ACTOR,
      NOW,
    );
    expect(usage?.characters).toBe(1200);
  });

  it("carries no provider, model or price", async () => {
    const { prisma } = fakePrisma(plan);
    const usage = await readSpeechUsage(
      { prisma: prisma as never, deploymentVoice: voice("credit-plan") },
      ACTOR,
      NOW,
    );
    expect(Object.keys(usage ?? {}).sort()).toEqual([
      "characters",
      "limitMicros",
      "seconds",
      "since",
      "usedMicros",
    ]);
  });

  // not checked against a database, only against a fake that answers like one.
  it.each([
    ["a member", "member"],
    ["an admin", "admin"],
    ["a guest of the Space (their billing organization is their own)", "guest"],
    ["someone who is not in the organization", "none"],
  ])("reports nothing to %s, and never reads the organization's costs", async (_name, role) => {
    const { prisma, groupBy } = fakePrisma(plan, role);
    await expect(
      readSpeechUsage(
        { prisma: prisma as never, deploymentVoice: voice("credit-plan") },
        ACTOR,
        NOW,
      ),
    ).resolves.toBeNull();
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("reports the figures to the owner", async () => {
    const { prisma } = fakePrisma(plan, "owner");
    const usage = await readSpeechUsage(
      { prisma: prisma as never, deploymentVoice: voice("credit-plan") },
      ACTOR,
      NOW,
    );
    expect(usage?.limitMicros).toBe(6_000_000);
  });
});
