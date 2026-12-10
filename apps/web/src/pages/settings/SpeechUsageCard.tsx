// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import { Trans, useLingui } from "@lingui/react/macro";
import { BILLING_CURRENCY } from "@paibot/contracts";
import { SectionHeading } from "@paibot/ui-web";
import { useQuery } from "@tanstack/react-query";
import { SettingsCard } from "../../components/settings/SettingsRows";
import { useSpaceQueries } from "../../lib/query/query";

/** A micro is a millionth of the billing currency; below a cent reads "<0.01". */
function speechAmount(locale: string, micros: number): string {
  const format = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: BILLING_CURRENCY.toUpperCase(),
  });
  return micros > 0 && micros < 10_000
    ? `<${format.format(0.01)}`
    : format.format(Math.round(micros / 10_000) / 100);
}

/**
 * The speech included in the plan: what this period used of what it allows, with seconds
 * recognized and characters spoken. Shown only to accounts that have included speech; the server
 * answers nothing for the rest. It names no provider, model or price.
 */
export function SpeechUsageCard() {
  const { i18n } = useLingui();
  const queries = useSpaceQueries();
  const { data } = useQuery({ ...queries.usage.speech.queryOptions(), staleTime: 30_000 });
  if (!data) return null;
  const used = speechAmount(i18n.locale, data.usedMicros);
  const limit = data.limitMicros === null ? null : speechAmount(i18n.locale, data.limitMicros);
  const count = new Intl.NumberFormat(i18n.locale);
  const seconds = count.format(data.seconds);
  const characters = count.format(data.characters);
  return (
    <SettingsCard className="py-3" data-testid="speech-usage">
      <SectionHeading variant="label" className="mb-2">
        <Trans>Speech (included in your plan)</Trans>
      </SectionHeading>
      <p className="text-body text-foreground">
        {limit === null ? (
          <Trans>{used} used</Trans>
        ) : (
          <Trans>
            {used} of {limit} used
          </Trans>
        )}
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-3 text-body-sm">
        <div>
          <dt className="text-muted-foreground">
            <Trans>Recognized</Trans>
          </dt>
          <dd className="tabular-nums" data-testid="speech-usage-seconds">
            <Trans>{seconds} seconds</Trans>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">
            <Trans>Spoken</Trans>
          </dt>
          <dd className="tabular-nums" data-testid="speech-usage-characters">
            <Trans>{characters} characters</Trans>
          </dd>
        </div>
      </dl>
    </SettingsCard>
  );
}
