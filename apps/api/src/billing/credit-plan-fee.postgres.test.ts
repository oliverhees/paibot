// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { BillingEmulator } from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import {
  asSystem,
  billingAccountForOrganization,
  createDb,
  sandboxAllowancePlan,
  unexpiredCreditAccount,
} from "@paibot/db";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createBillingService } from "./billing.js";

const dbTests = process.env.VERIFY_DATABASE && process.env.DATABASE_URL ? describe : describe.skip;
dbTests("monthly credits with a plan fee", () => {
  const stamp = `${process.pid}-${Date.now()}`;
  const provider = new BillingEmulator({ modelCredits: true, namespace: `plan-fee-${stamp}` });
  const organizations: string[] = [];
  const users: string[] = [];
  let prisma: PrismaClient, db: ReturnType<typeof createDb>;
  let settings: { modelCreditsEnabled: boolean } | null = null;

  /** A verified owner with their own organization, as signup leaves it. */
  async function owner(name: string): Promise<{ actor: Actor; organizationId: string }> {
    const userId = `${name}-owner-${stamp}`;
    const organizationId = `${name}-org-${stamp}`;
    const spaceId = `${name}-space-${stamp}`;
    const email = `${name}-${stamp}@paibot.test`;
    const createdAt = new Date();
    await prisma.user.create({
      data: { id: userId, name: "Demo owner", email, emailVerified: true },
    });
    await prisma.organization.create({
      data: { id: organizationId, name: "Fee fixture", slug: organizationId, createdAt },
    });
    await prisma.space.create({
      data: { id: spaceId, organizationId, name: "Personal", isDefault: true },
    });
    await prisma.member.create({
      data: { id: `${name}-member-${stamp}`, organizationId, userId, role: "owner", createdAt },
    });
    users.push(userId);
    organizations.push(organizationId);
    return { actor: { userId, spaceId, email, isDeploymentOwner: false }, organizationId };
  }

  /** Without `fee`, the service reads MODEL_CREDIT_PLAN_FEE_CENTS as the API does. */
  function service(fee?: number) {
    return createBillingService({
      prisma,
      provider,
      webOrigin: "https://example.test",
      modelCreditsRequirePlan: false,
      ...(fee === undefined ? {} : { modelCreditPlanFeeCents: fee }),
    });
  }

  /** Buys credits and pays for them, then syncs as the webhook would. */
  async function buy(
    billing: ReturnType<typeof service>,
    actor: Actor,
    organizationId: string,
    amountCents: 2000 | 3000,
    monthly: boolean,
  ) {
    await billing.purchaseCredits(actor, { amountCents, monthly });
    const { customerId } = (await billingAccountForOrganization(prisma, organizationId))!;
    provider.completeCreditCheckout(customerId);
    await billing.sync(customerId);
  }

  const euros = async (organizationId: string) =>
    Number((await unexpiredCreditAccount(prisma, organizationId)).balanceMicros) / 1_000_000;
  const allowance = async (organizationId: string) =>
    (await sandboxAllowancePlan(prisma, organizationId))?.limitCents;

  beforeAll(async () => {
    db = createDb(process.env.DATABASE_URL!);
    prisma = asSystem(db.prisma);
    settings = await prisma.deploymentSettings.findUnique({
      where: { id: "default" },
      select: { modelCreditsEnabled: true },
    });
    await prisma.deploymentSettings.upsert({
      where: { id: "default" },
      create: { id: "default", modelCreditsEnabled: true },
      update: { modelCreditsEnabled: true },
    });
  });
  afterAll(async () => {
    if (settings)
      await prisma.deploymentSettings.update({
        where: { id: "default" },
        data: { modelCreditsEnabled: settings.modelCreditsEnabled },
      });
    else await prisma.deploymentSettings.delete({ where: { id: "default" } });
    await prisma.organization.deleteMany({ where: { id: { in: organizations } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await db.prisma.$disconnect();
    await db.pool.end();
  });

  it("credits the whole price and a fifth of it in computer time without a fee", async () => {
    const { actor, organizationId } = await owner("nofee");
    const billing = service();
    expect(await billing.status(actor)).not.toHaveProperty("creditPlanFeeCents");
    await buy(billing, actor, organizationId, 3000, true);
    expect(await euros(organizationId)).toBe(30);
    expect(await allowance(organizationId)).toBe(600);
    expect(
      (await billingAccountForOrganization(prisma, organizationId))?.creditPlanFeeCents,
    ).toBeNull();
  });

  it("credits the price less the fee and includes Standard's computer time", async () => {
    const { actor, organizationId } = await owner("fee");
    vi.stubEnv("MODEL_CREDIT_PLAN_FEE_CENTS", "1500");
    const billing = service();
    vi.unstubAllEnvs();
    await expect(billing.status(actor)).resolves.toMatchObject({ creditPlanFeeCents: 1500 });
    await buy(billing, actor, organizationId, 3000, true);
    expect(await euros(organizationId)).toBe(15);
    expect(await allowance(organizationId)).toBe(500);
    await expect(billing.status(actor)).resolves.toMatchObject({
      monthlyAmountCents: 3000,
      creditPlanFeeCents: 1500,
    });
    // A top-up beside the plan is credit in full.
    await buy(billing, actor, organizationId, 2000, false);
    expect(await euros(organizationId)).toBe(35);
  });

  it("keeps the plan's own fee in the status when the setting changes", async () => {
    const { actor, organizationId } = await owner("kept");
    await buy(service(1500), actor, organizationId, 3000, true);
    await expect(service(0).status(actor)).resolves.toMatchObject({ creditPlanFeeCents: 1500 });
  });

  it("keeps a plan an admin granted when a top-up switches models to credits", async () => {
    const { actor, organizationId } = await owner("granted");
    await prisma.accessGrant.create({
      data: { email: actor.email, creditCents: 0, freeMonths: 1, byokTier: "standard" },
    });
    const billing = service(1500);
    // Reading the status applies the owner's grants.
    await billing.status(actor);
    expect(await allowance(organizationId)).toBe(500);
    await buy(billing, actor, organizationId, 2000, false);
    expect((await unexpiredCreditAccount(prisma, organizationId)).mode).toBe("credits");
    expect(await euros(organizationId)).toBe(20);
    expect(await allowance(organizationId)).toBe(500);
  });

  it("keeps a free period without a tier as Standard after a top-up", async () => {
    const { actor, organizationId } = await owner("freedays");
    const billing = service(1500);
    await billing.status(actor);
    await prisma.modelCreditAccount.update({
      where: { organizationId },
      data: { mode: "byok", byokFreeUntil: new Date(Date.now() + 10 * 86400000) },
    });
    expect(await allowance(organizationId)).toBe(500);
    await buy(billing, actor, organizationId, 2000, false);
    expect((await unexpiredCreditAccount(prisma, organizationId)).mode).toBe("credits");
    expect(await allowance(organizationId)).toBe(500);
  });
});
