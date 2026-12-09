import { useLingui } from "@lingui/react/macro";
import { formatTimeSeparator } from "@paibot/core";
import { typeScale } from "@paibot/ui-tokens";
import { Text } from "react-native";
import { mobileTokens } from "../../lib/appearance/appearance";
import { useDateLocale } from "../../lib/i18n/i18n";

export function TimeSeparator({ createdAt }: { createdAt?: string }) {
  const { t } = useLingui();
  const dateLocale = useDateLocale();
  if (!createdAt) return null;
  return (
    <Text
      accessibilityRole="header"
      selectable={false}
      style={{
        color: mobileTokens().faintForeground,
        ...typeScale.caption,
        textAlign: "center",
        marginVertical: 12,
      }}
    >
      {formatTimeSeparator(createdAt, dateLocale, {
        today: t`Today`,
        yesterday: t`Yesterday`,
      })}
    </Text>
  );
}
