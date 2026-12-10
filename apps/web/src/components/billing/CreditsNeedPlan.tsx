// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { Trans } from "@lingui/react/macro";
import type { BillingStatus } from "@paibot/contracts";
import { Button } from "@paibot/ui-web";
import { useBilling } from "./SubscriptionGate";

/**
 * Where the deployment sells credits only in addition to a plan: says so and offers the way to
 * one. A running trial starts its plan; an organization without a plan picks one. A subscription
 * waiting for a payment is resumed from the billing portal, so it gets no button here.
 */
export function CreditsNeedPlan({
  status,
  onStartPlan,
}: {
  status: BillingStatus;
  onStartPlan: () => void;
}) {
  const { showPlans } = useBilling();
  const trial = status.state === "trialing" && !status.cancelAtPeriodEnd;
  const noPlan = ["none", "canceled", "incomplete"].includes(status.state);
  return (
    <div data-testid="credits-need-plan" className="flex flex-wrap items-center gap-3">
      <p className="text-body text-muted-foreground">
        <Trans>Credits come in addition to a plan.</Trans>
      </p>
      {trial ? (
        <Button variant="secondary" onClick={onStartPlan}>
          <Trans>Start plan now</Trans>
        </Button>
      ) : noPlan ? (
        <Button variant="secondary" onClick={showPlans}>
          <Trans>Choose a plan</Trans>
        </Button>
      ) : null}
    </div>
  );
}
