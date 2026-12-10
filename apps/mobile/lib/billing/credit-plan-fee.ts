// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { ph, t } from "@lingui/core/macro";
import type { BillingStatus } from "@paibot/contracts";

/**
 * How a monthly credit plan with a plan fee splits its price: the fee, and the credit the rest
 * buys. Null without a fee, where the whole price is credit. "EU" only with the server's evidence.
 */
export function creditPlanFeeText(
  status: Pick<BillingStatus, "creditPlanFeeCents" | "creditOfferingsEuResident">,
  amountCents: number,
  money: (cents: number) => string,
): string | null {
  const feeCents = status.creditPlanFeeCents;
  if (!feeCents || feeCents >= amountCents) return null;
  const price = money(amountCents);
  const fee = money(feeCents);
  const credit = money(amountCents - feeCents);
  return status.creditOfferingsEuResident
    ? t`${ph({ price })} / month: ${ph({ fee })} plan fee + ${ph({ credit })} credit for EU-hosted AI models, computer hours included.`
    : t`${ph({ price })} / month: ${ph({ fee })} plan fee + ${ph({ credit })} credit for AI models, computer hours included.`;
}
