import { describe, expect, it, vi } from "vitest";
import { speechUsageThisPeriod } from "./costs.js";

const NOW = new Date("2026-12-10T12:00:00Z");

function fakePrisma(options: {
  space?: { organizationId: string } | null;
  modelCreditsEnabled?: boolean;
  creditAmountCents?: number;
  groups?: Array<{ unit: string; accounted: bigint | null; units: number | null }>;
}) {
  const groupBy = vi.fn().mockResolvedValue(
    (options.groups ?? []).map((group) => ({
      unit: group.unit,
      _sum: { accountedMicros: group.accounted, units: group.units },
    })),
  );
  const prisma = {
    space: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          options.space === undefined ? { organizationId: "org-1" } : options.space,
        ),
    },
    deploymentSettings: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ modelCreditsEnabled: options.modelCreditsEnabled ?? true }),
    },
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        modelCredits: null,
        billing: {
          creditAmountCents: options.creditAmountCents ?? 3000,
          status: "active",
          cancelAtPeriodEnd: false,
          currentPeriodStartsAt: new Date("2026-12-01T00:00:00Z"),
          currentPeriodEndsAt: new Date("2027-01-01T00:00:00Z"),
          byokInterval: null,
          byokTier: null,
          byokPriceCents: null,
        },
      }),
    },
    accessGrant: {
      aggregate: vi
        .fn()
        .mockResolvedValue({ _sum: { creditCents: null }, _min: { appliedAt: null } }),
    },
    speechCost: { groupBy },
  };
  return { prisma, groupBy };
}

describe("speechUsageThisPeriod", () => {
  it("sums the accounted amount, characters and seconds of the organization this period", async () => {
    const { prisma, groupBy } = fakePrisma({
      groups: [
        { unit: "characters", accounted: 4000n, units: 400 },
        { unit: "seconds", accounted: 6000n, units: 12.4 },
      ],
    });
    const usage = await speechUsageThisPeriod(prisma as never, "space-1", NOW);
    expect(usage).toEqual({
      usedMicros: 10000n,
      // A 30.00 plan: a fifth of it, in micros (a cent is 10,000).
      limitMicros: 6_000_000n,
      since: new Date("2026-12-01T00:00:00Z"),
      characters: 400,
      seconds: 12,
    });
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: "org-1", createdAt: { gte: new Date("2026-12-01T00:00:00Z") } },
      }),
    );
  });

  it("reads the organization of the space, so another organization's costs never count", async () => {
    const { prisma, groupBy } = fakePrisma({ space: { organizationId: "org-9" } });
    await speechUsageThisPeriod(prisma as never, "space-1", NOW);
    expect(groupBy.mock.calls[0]?.[0].where.organizationId).toBe("org-9");
  });

  it("reports no limit when the deployment does not limit speech", async () => {
    const { prisma } = fakePrisma({ modelCreditsEnabled: false });
    const usage = await speechUsageThisPeriod(prisma as never, "space-1", NOW);
    expect(usage.limitMicros).toBeNull();
    expect(usage.since).toEqual(new Date("2026-12-01T00:00:00Z"));
  });

  it("does not count tokens as characters or seconds, and an empty period is zero", async () => {
    const { prisma } = fakePrisma({
      groups: [{ unit: "tokens", accounted: 500n, units: 99 }],
    });
    const usage = await speechUsageThisPeriod(prisma as never, "space-1", NOW);
    expect(usage).toMatchObject({ usedMicros: 500n, characters: 0, seconds: 0 });
    const empty = await speechUsageThisPeriod(fakePrisma({}).prisma as never, "space-1", NOW);
    expect(empty).toMatchObject({ usedMicros: 0n, characters: 0, seconds: 0 });
  });

  it("an unknown space has nothing", async () => {
    const { prisma, groupBy } = fakePrisma({ space: null });
    const usage = await speechUsageThisPeriod(prisma as never, "nope", NOW);
    expect(usage).toMatchObject({ usedMicros: 0n, limitMicros: null });
    expect(groupBy).not.toHaveBeenCalled();
  });
});
