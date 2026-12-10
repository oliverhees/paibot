// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { useLingui } from "@lingui/react/macro";
import type { BillingStatus } from "@paibot/contracts";
import { BILLING_CURRENCY } from "@paibot/contracts";
import { formatBillingAmount } from "@paibot/i18n/billing";

/**
 * How a monthly credit plan with a plan fee splits its price: the fee, and the credit the rest
 * buys. Null without a fee, where the whole price is credit. "EU" only with the server's evidence.
 */
export function useCreditPlanFeeText(
  status: Pick<BillingStatus, "creditPlanFeeCents" | "creditOfferingsEuResident">,
  amountCents: number,
): string | null {
  const { t, i18n } = useLingui();
  const feeCents = status.creditPlanFeeCents;
  if (!feeCents || feeCents >= amountCents) return null;
  const money = (cents: number) => formatBillingAmount(cents, BILLING_CURRENCY, i18n.locale);
  const price = money(amountCents);
  const fee = money(feeCents);
  const credit = money(amountCents - feeCents);
  return status.creditOfferingsEuResident
    ? t`${price} / month: ${fee} plan fee + ${credit} credit for EU-hosted AI models, computer hours included.`
    : t`${price} / month: ${fee} plan fee + ${credit} credit for AI models, computer hours included.`;
}
