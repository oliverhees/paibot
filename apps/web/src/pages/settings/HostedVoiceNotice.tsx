// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import { Trans } from "@lingui/react/macro";
import type { VoiceStatus } from "@paibot/contracts";

/**
 * The block for speech included in the plan: what it is called, that it is on by default and
 * needs no key of the member's own, that an own provider can replace it, and where its use shows.
 * Members see the deployment's label only; the provider behind it is for operators.
 */
export function HostedVoiceNotice({ hosted }: { hosted: NonNullable<VoiceStatus["hosted"]> }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2.5 text-body-sm">
      <p className="font-medium">
        <Trans>Voice included in your plan</Trans>
      </p>
      <p className="text-muted-foreground">{hosted.providerLabel}</p>
      {hosted.voiceLabel ? <p className="text-muted-foreground">{hosted.voiceLabel}</p> : null}
      {hosted.operatorProvider ? (
        <p className="text-muted-foreground">
          <Trans>Behind it (visible to operators only): {hosted.operatorProvider}</Trans>
        </p>
      ) : null}
      <p className="mt-2 text-muted-foreground">
        <Trans>
          Speech is part of your plan and is on by default. You don't need your own API key. You can
          connect your own provider instead. What you use shows under Usage.
        </Trans>
      </p>
    </div>
  );
}
