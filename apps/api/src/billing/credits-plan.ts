// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { modelCreditOfferingsEuResident } from "@paibot/adapters";
import { MODEL_CREDIT_AMOUNTS } from "@paibot/contracts";
import { ClientError, parseEnvFlag } from "@paibot/core";
import type { PrismaClient } from "@paibot/db";
import {
  billingAccountForOrganization,
  byokFreeUntil,
  creditAccount,
  needsBillingPortal,
} from "@paibot/db";

/**
 * Whether model credits are sold only in addition to a plan, read from MODEL_CREDITS_REQUIRE_PLAN
 * on the API. Off unless set, so a deployment that never sets it sells credits as before.
 */
export function modelCreditsRequirePlan(env: NodeJS.ProcessEnv = process.env): boolean {
  return parseEnvFlag("MODEL_CREDITS_REQUIRE_PLAN", env.MODEL_CREDITS_REQUIRE_PLAN, false);
}

/**
 * The part of a new monthly credit plan's price that is a plan fee, in cents, read from
 * MODEL_CREDIT_PLAN_FEE_CENTS on the API. The rest of the price is credit, and the plan includes
 * Standard's computer hours. 0 unless set, so monthly credits stay credit in full. A value that is
 * no whole number of cents, or leaves the smallest amount no credit, stops the start.
 */
export function modelCreditPlanFeeCents(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.MODEL_CREDIT_PLAN_FEE_CENTS?.trim();
  if (!raw) return 0;
  const smallest = Math.min(...MODEL_CREDIT_AMOUNTS);
  if (!/^\d+$/.test(raw) || Number(raw) >= smallest)
    throw new Error(
      `MODEL_CREDIT_PLAN_FEE_CENTS must be whole cents from 0 to ${smallest - 1}, got "${raw}"`,
    );
  return Number(raw);
}

/**
 * Whether the organization holds a plan that credits can be added to: a paid subscription, or a
 * free period of the plan granted to it (by an admin, an invite reward or as an early user). A
 * trial does not count, nor does a subscription waiting for a payment.
 */
export function holdsPlanForCredits(
  credits: { byokFreeUntil: Date | null },
  subscriptionStatus: string | null,
  now = new Date(),
): boolean {
  if (subscriptionStatus === "active") return true;
  return !needsBillingPortal(subscriptionStatus) && byokFreeUntil(credits, now) !== null;
}

export class CreditsRequirePlanError extends ClientError {
  constructor() {
    super(
      "FORBIDDEN",
      "Credits come in addition to a plan. Choose a plan first.",
      "CREDITS_REQUIRE_PLAN",
    );
  }
}

/** A monthly plan in these states is changed, not bought again. */
const RUNNING = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);

/**
 * The plan fee the billing status reports: a monthly plan's own fee while it has one, otherwise
 * the fee a new monthly plan would carry. Absent when none, so the price is credit in full.
 */
export function creditPlanFee(
  account: {
    creditAmountCents: number | null;
    creditPlanFeeCents: number | null;
    status: string | null;
  } | null,
  newPlanFeeCents: number,
): { creditPlanFeeCents?: number } {
  const running = account?.creditAmountCents && RUNNING.has(account.status ?? "");
  const fee = running ? account.creditPlanFeeCents : newPlanFeeCents;
  return fee ? { creditPlanFeeCents: fee } : {};
}

/**
 * Refuses a credit purchase while the organization holds no plan. Runs before anything is created
 * at the payment provider, so a refused purchase leaves no customer there.
 */
export async function assertPlanForCredits(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  const [credits, subscription] = await Promise.all([
    creditAccount(prisma, organizationId),
    billingAccountForOrganization(prisma, organizationId),
  ]);
  if (!holdsPlanForCredits(credits, subscription?.status ?? null))
    throw new CreditsRequirePlanError();
}

/**
 * The PaiBot fields of the billing status: whether credits need a plan first, the plan fee, and
 * whether every credit offering has EU-hosting evidence (from `deps`, else the deployment).
 */
export function creditPlanStatus(input: {
  requirePlan: boolean;
  credits: { byokFreeUntil: Date | null };
  account: Parameters<typeof creditPlanFee>[0];
  planFee: number;
  now: Date;
  deps: { creditOfferingsEuResident?: boolean };
}): { creditsNeedPlan?: true; creditPlanFeeCents?: number; creditOfferingsEuResident: boolean } {
  const { requirePlan, credits, account, planFee, now } = input;
  return {
    ...(requirePlan &&
      !holdsPlanForCredits(credits, account?.status ?? null, now) && {
        creditsNeedPlan: true as const,
      }),
    ...creditPlanFee(account, planFee),
    creditOfferingsEuResident:
      input.deps.creditOfferingsEuResident ?? modelCreditOfferingsEuResident(),
  };
}
