// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { BillingEmulator } from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import {
  asSystem,
  billingAccountForOrganization,
  createBillingAccount,
  createDb,
} from "@paibot/db";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createBillingService } from "./billing.js";

const dbTests = process.env.VERIFY_DATABASE && process.env.DATABASE_URL ? describe : describe.skip;
dbTests("credits only in addition to a plan", () => {
  const stamp = `${process.pid}-${Date.now()}`;
  const provider = new BillingEmulator({ modelCredits: true, namespace: `plan-credits-${stamp}` });
  const organizations: string[] = [];
  const users: string[] = [];
  let prisma: PrismaClient, db: ReturnType<typeof createDb>;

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
      data: { id: organizationId, name: "Plan fixture", slug: organizationId, createdAt },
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

  /** Stores a subscription snapshot as a provider sync would. */
  async function subscription(actor: Actor, organizationId: string, status: string) {
    const { customerId } = await provider.createCustomer({ email: actor.email, organizationId });
    await createBillingAccount(prisma, { organizationId, customerId });
    await prisma.billingAccount.update({
      where: { organizationId },
      data: { status, subscriptionId: `sub_${organizationId}`, byokPriceCents: 1500 },
    });
  }

  /** Without `requirePlan`, the service reads MODEL_CREDITS_REQUIRE_PLAN as the API does. */
  function service(requirePlan?: boolean) {
    return createBillingService({
      prisma,
      provider,
      webOrigin: "https://example.test",
      ...(requirePlan === undefined ? {} : { modelCreditsRequirePlan: requirePlan }),
    });
  }

  beforeAll(() => {
    db = createDb(process.env.DATABASE_URL!);
    prisma = asSystem(db.prisma);
  });
  afterAll(async () => {
    await prisma.organization.deleteMany({ where: { id: { in: organizations } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await db.prisma.$disconnect();
    await db.pool.end();
  });

  it("sells credits without a plan while the setting is unset", async () => {
    const { actor } = await owner("off");
    const billing = service();
    expect(await billing.status(actor)).not.toHaveProperty("creditsNeedPlan");
    await expect(
      billing.purchaseCredits(actor, { amountCents: 2000, monthly: false }),
    ).resolves.toMatchObject({ url: expect.any(String) });
  });

  it("refuses monthly credits and top-ups without a plan, before any checkout", async () => {
    const { actor, organizationId } = await owner("none");
    vi.stubEnv("MODEL_CREDITS_REQUIRE_PLAN", "true");
    const billing = service();
    vi.unstubAllEnvs();
    await expect(billing.status(actor)).resolves.toMatchObject({ creditsNeedPlan: true });
    for (const monthly of [true, false])
      await expect(
        billing.purchaseCredits(actor, { amountCents: 2000, monthly }),
      ).rejects.toMatchObject({ code: "CREDITS_REQUIRE_PLAN" });
    expect(await billingAccountForOrganization(prisma, organizationId)).toBeNull();
  });

  it("refuses credits during a trial", async () => {
    const { actor, organizationId } = await owner("trial");
    await subscription(actor, organizationId, "trialing");
    const billing = service(true);
    await expect(billing.status(actor)).resolves.toMatchObject({ creditsNeedPlan: true });
    await expect(
      billing.purchaseCredits(actor, { amountCents: 2000, monthly: false }),
    ).rejects.toMatchObject({ code: "CREDITS_REQUIRE_PLAN" });
    expect(
      provider.creditCheckouts.has(
        (await billingAccountForOrganization(prisma, organizationId))!.customerId,
      ),
    ).toBe(false);
  });

  it("sells credits beside a paid plan", async () => {
    const { actor, organizationId } = await owner("paid");
    await subscription(actor, organizationId, "active");
    const billing = service(true);
    expect(await billing.status(actor)).not.toHaveProperty("creditsNeedPlan");
    await expect(
      billing.purchaseCredits(actor, { amountCents: 2000, monthly: false }),
    ).resolves.toMatchObject({ url: expect.any(String) });
  });

  it("sells credits beside a plan an admin granted for free", async () => {
    const { actor } = await owner("granted");
    await prisma.accessGrant.create({
      data: { email: actor.email, creditCents: 0, freeMonths: 1, byokTier: "standard" },
    });
    const billing = service(true);
    // Reading the status applies the owner's grants.
    expect(await billing.status(actor)).not.toHaveProperty("creditsNeedPlan");
    await expect(
      billing.purchaseCredits(actor, { amountCents: 2000, monthly: true }),
    ).resolves.toMatchObject({ url: expect.any(String) });
  });
});
