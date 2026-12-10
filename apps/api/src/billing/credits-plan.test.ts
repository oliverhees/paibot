// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { describe, expect, it } from "vitest";
import {
  creditPlanFee,
  holdsPlanForCredits,
  modelCreditPlanFeeCents,
  modelCreditsRequirePlan,
} from "./credits-plan.js";

const now = new Date("2026-12-09T12:00:00Z");
const noFreePeriod = { byokFreeUntil: null };
const freePeriod = { byokFreeUntil: new Date("2027-01-09T12:00:00Z") };
const endedFreePeriod = { byokFreeUntil: new Date("2026-12-01T12:00:00Z") };

describe("MODEL_CREDITS_REQUIRE_PLAN", () => {
  it("is off unless set, so deployments that never set it sell credits as before", () => {
    expect(modelCreditsRequirePlan({})).toBe(false);
    expect(modelCreditsRequirePlan({ MODEL_CREDITS_REQUIRE_PLAN: "" })).toBe(false);
    expect(modelCreditsRequirePlan({ MODEL_CREDITS_REQUIRE_PLAN: "false" })).toBe(false);
    expect(modelCreditsRequirePlan({ MODEL_CREDITS_REQUIRE_PLAN: "true" })).toBe(true);
    expect(modelCreditsRequirePlan({ MODEL_CREDITS_REQUIRE_PLAN: "1" })).toBe(true);
  });

  it("refuses a value that is neither on nor off", () => {
    expect(() => modelCreditsRequirePlan({ MODEL_CREDITS_REQUIRE_PLAN: "yes please" })).toThrow(
      "MODEL_CREDITS_REQUIRE_PLAN must be true or false",
    );
  });
});

describe("holdsPlanForCredits", () => {
  it("counts a paid subscription", () => {
    expect(holdsPlanForCredits(noFreePeriod, "active", now)).toBe(true);
  });

  it("counts a free period of the plan, as an admin grants it", () => {
    expect(holdsPlanForCredits(freePeriod, null, now)).toBe(true);
    expect(holdsPlanForCredits(freePeriod, "canceled", now)).toBe(true);
  });

  it("does not count a trial, a free period that ended, or no plan at all", () => {
    expect(holdsPlanForCredits(noFreePeriod, "trialing", now)).toBe(false);
    expect(holdsPlanForCredits(endedFreePeriod, null, now)).toBe(false);
    expect(holdsPlanForCredits(noFreePeriod, null, now)).toBe(false);
    expect(holdsPlanForCredits(noFreePeriod, "canceled", now)).toBe(false);
    expect(holdsPlanForCredits(noFreePeriod, "incomplete", now)).toBe(false);
  });

  it("does not count a subscription waiting for a payment, even beside a free period", () => {
    for (const status of ["past_due", "unpaid", "paused"])
      expect(holdsPlanForCredits(freePeriod, status, now)).toBe(false);
  });
});

describe("MODEL_CREDIT_PLAN_FEE_CENTS", () => {
  it("is 0 unless set, and whole cents below the smallest credit amount", () => {
    expect(modelCreditPlanFeeCents({})).toBe(0);
    expect(modelCreditPlanFeeCents({ MODEL_CREDIT_PLAN_FEE_CENTS: " " })).toBe(0);
    expect(modelCreditPlanFeeCents({ MODEL_CREDIT_PLAN_FEE_CENTS: "1500" })).toBe(1500);
    expect(modelCreditPlanFeeCents({ MODEL_CREDIT_PLAN_FEE_CENTS: "0" })).toBe(0);
    for (const wrong of ["15.00", "-1", "2000", "15 €", "abc"])
      expect(() => modelCreditPlanFeeCents({ MODEL_CREDIT_PLAN_FEE_CENTS: wrong })).toThrow(
        "MODEL_CREDIT_PLAN_FEE_CENTS",
      );
  });

  it("reports a running plan's own fee, else the fee a new plan would carry", () => {
    const plan = (status: string, creditPlanFeeCents: number | null) => ({
      creditAmountCents: 3000,
      creditPlanFeeCents,
      status,
    });
    expect(creditPlanFee(null, 1500)).toEqual({ creditPlanFeeCents: 1500 });
    expect(creditPlanFee(null, 0)).toEqual({});
    expect(creditPlanFee(plan("active", null), 1500)).toEqual({});
    expect(creditPlanFee(plan("active", 1500), 0)).toEqual({ creditPlanFeeCents: 1500 });
    expect(creditPlanFee(plan("canceled", null), 1500)).toEqual({ creditPlanFeeCents: 1500 });
  });
});
