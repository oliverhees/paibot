import { describe, expect, it, vi } from "vitest";
import { isCreditPlanBilling, organizationHasCreditPlan } from "./audience.js";

describe("who gets hosted speech", () => {
  it("counts a live credit plan, with a price and no own-key price", () => {
    expect(
      isCreditPlanBilling({ status: "active", creditAmountCents: 3000, byokPriceCents: null }),
    ).toBe(true);
  });
  it.each([
    ["no billing at all", null],
    [
      "a lapsed subscription",
      { status: "canceled", creditAmountCents: 3000, byokPriceCents: null },
    ],
    ["no status", { status: null, creditAmountCents: 3000, byokPriceCents: null }],
    ["a plan without a price", { status: "active", creditAmountCents: 0, byokPriceCents: null }],
    ["an unset price", { status: "active", creditAmountCents: null, byokPriceCents: null }],
    ["an own-key plan", { status: "active", creditAmountCents: 3000, byokPriceCents: 1500 }],
  ])("refuses %s", (_name, billing) => {
    expect(isCreditPlanBilling(billing)).toBe(false);
  });

  it("a trial does not count, even with a plan price", () => {
    expect(
      isCreditPlanBilling({ status: "trialing", creditAmountCents: 3000, byokPriceCents: null }),
    ).toBe(false);
  });

  it.each([
    ["an organization without billing", { billing: null }],
    ["an organization without an organization row", null],
    [
      "an own-key plan",
      { billing: { status: "active", creditAmountCents: 3000, byokPriceCents: 1500 } },
    ],
    [
      "a cancelled plan",
      { billing: { status: "canceled", creditAmountCents: 3000, byokPriceCents: null } },
    ],
    ["a trial", { billing: { status: "trialing", creditAmountCents: 3000, byokPriceCents: null } }],
  ])("a found space with %s gets no hosted speech", async (_name, organization) => {
    const prisma = {
      space: { findUnique: vi.fn().mockResolvedValue({ organizationId: "org-1" }) },
      organization: { findUnique: vi.fn().mockResolvedValue(organization) },
    };
    await expect(organizationHasCreditPlan(prisma as never, "space-1")).resolves.toBe(false);
  });

  it("reads the billing of the space's organization and refuses an unknown space", async () => {
    const findSpace = vi.fn().mockResolvedValueOnce({ organizationId: "org-1" });
    const findOrganization = vi.fn().mockResolvedValue({
      billing: { status: "active", creditAmountCents: 3000, byokPriceCents: null },
    });
    const prisma = {
      space: { findUnique: findSpace },
      organization: { findUnique: findOrganization },
    };
    await expect(organizationHasCreditPlan(prisma as never, "space-1")).resolves.toBe(true);
    expect(findOrganization).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "org-1" } }),
    );
    findSpace.mockResolvedValueOnce(null);
    await expect(organizationHasCreditPlan(prisma as never, "space-x")).resolves.toBe(false);
  });
});
