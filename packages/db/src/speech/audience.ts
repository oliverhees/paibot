import type { PrismaClient } from "../database/client.js";
import { runAsSystem } from "../database/row-security.js";

interface PlanBilling {
  status: string | null;
  creditAmountCents: number | null;
  byokPriceCents: number | null;
}

/**
 * PaiBot: a live credit plan is a subscription with a monthly credit price and no own-key price.
 * Own-key tiers, trials without a credit price, admin-granted credit and lapsed plans do not count.
 */
export function isCreditPlanBilling(billing: PlanBilling | null | undefined): boolean {
  return (
    !!billing &&
    // only a paid, running plan; a trial does not count.
    billing.status === "active" &&
    (billing.creditAmountCents ?? 0) > 0 &&
    !billing.byokPriceCents
  );
}

/** Whether the space's organization holds a credit plan; an unknown space never does. */
export async function organizationHasCreditPlan(
  prisma: Pick<PrismaClient, "space" | "organization">,
  spaceId: string,
): Promise<boolean> {
  return runAsSystem("hosted speech audience for an organization's Space", async () => {
    const space = await prisma.space.findUnique({
      where: { id: spaceId },
      select: { organizationId: true },
    });
    if (!space) return false;
    const organization = await prisma.organization.findUnique({
      where: { id: space.organizationId },
      select: {
        billing: {
          select: { status: true, creditAmountCents: true, byokPriceCents: true },
        },
      },
    });
    return isCreditPlanBilling(organization?.billing);
  });
}
