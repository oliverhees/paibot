// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import { useLingui } from "@lingui/react/macro";
import type { VoiceStatus } from "@paibot/contracts";
import { StyleSheet, Text, View } from "react-native";
import { native, useThemedStyles } from "../../lib/native/native";

const createStyles = () =>
  StyleSheet.create({
    box: { borderRadius: 14, backgroundColor: native.fill, padding: 14, gap: 2 },
    title: { color: native.label, fontSize: 15, fontWeight: "600" },
    line: { color: native.secondaryLabel, fontSize: 13 },
  });

/**
 * Speech included in the plan, as on the web: the deployment's label (never the provider behind
 * it, except for operators), that it is on by default and needs no key of the member's own, that
 * an own provider can replace it, and where its use shows.
 */
export function HostedVoiceNotice({ hosted }: { hosted: NonNullable<VoiceStatus["hosted"]> }) {
  const { t } = useLingui();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{t`Voice included in your plan`}</Text>
      <Text style={styles.line}>{hosted.providerLabel}</Text>
      {hosted.voiceLabel ? <Text style={styles.line}>{hosted.voiceLabel}</Text> : null}
      {hosted.operatorProvider ? (
        <Text style={styles.line}>
          {t`Behind it (visible to operators only): ${hosted.operatorProvider}`}
        </Text>
      ) : null}
      <Text style={styles.line}>
        {t`Speech is part of your plan and is on by default. You don't need your own API key. You can connect your own provider instead. You can see what you use in the web app under Settings → Usage.`}
      </Text>
    </View>
  );
}
