import { t } from "@lingui/core/macro";
import { Alert } from "react-native";
import { currentApiBase } from "../api/api";
import { usesCustomApiBase } from "../api/endpoint";

export function selfHosted(): boolean {
  return usesCustomApiBase(currentApiBase());
}

export function showSelfHostedSupport(): void {
  // PaiBot: plain contact note; there are no paid support plans.
  Alert.alert(
    t`Support PaiBot`,
    t`PaiBot is free to self-host. Questions? Write to hi@paibot.de.`,
    [{ text: t`Close`, style: "cancel" }],
  );
}
