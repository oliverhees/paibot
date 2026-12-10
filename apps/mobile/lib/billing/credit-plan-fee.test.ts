// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { i18n } from "@lingui/core";
import { expect, it } from "vitest";
import { creditPlanFeeText } from "./credit-plan-fee";

i18n.loadAndActivate({ locale: "en", messages: {} });
const money = (cents: number) => `€${cents / 100}`;

it("splits a monthly credit plan's price into plan fee and credit, EU only with evidence", () => {
  const fee = { creditPlanFeeCents: 1500 };
  expect(creditPlanFeeText({ ...fee, creditOfferingsEuResident: true }, 3000, money)).toBe(
    "€30 / month: €15 plan fee + €15 credit for EU-hosted AI models, computer hours included.",
  );
  expect(creditPlanFeeText({ ...fee, creditOfferingsEuResident: false }, 5000, money)).toBe(
    "€50 / month: €15 plan fee + €35 credit for AI models, computer hours included.",
  );
});

it("says nothing without a plan fee, where the whole price is credit", () => {
  expect(creditPlanFeeText({ creditOfferingsEuResident: true }, 3000, money)).toBeNull();
  expect(creditPlanFeeText({ creditPlanFeeCents: 3000 }, 3000, money)).toBeNull();
});
