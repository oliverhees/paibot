// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { describe, expect, it } from "vitest";
import { usageFormatters } from "./usage-model-labels.js";

// Intl puts a no-break space between number and sign; compare with plain spaces.
const plain = (text: string) => text.replace(/ | /g, " ");
const cost = (locale: string, creditBilling?: boolean) => {
  const format = usageFormatters(locale, "day", creditBilling).cost;
  return (value: number | null | undefined, creditCost?: number | null) =>
    plain(format(value, creditCost));
};

describe("model costs in usage", () => {
  it("shows what credits paid in euro, like the credit balance", () => {
    expect(cost("de-DE", true)(0.004, 0.004)).toBe("<0,01 €");
    expect(cost("de-DE", true)(1.5, 1.5)).toBe("1,50 €");
    expect(cost("en-US", true)(2, 2)).toBe("€2.00");
  });

  it("keeps US dollars for a member's own key, priced from the provider's list", () => {
    expect(cost("de-DE", true)(1.5, 0)).toBe("1,50 $");
    expect(cost("de-DE")(0.004, 0)).toBe("<0,01 $");
  });

  it("keeps US dollars where the server sends no credit share (no credit billing, older server)", () => {
    expect(cost("en-US")(1.5)).toBe("$1.50");
    expect(cost("en-US")(0.004, null)).toBe("<$0.01");
  });

  it("names both shares when credits and an own key were used", () => {
    expect(cost("de-DE", true)(1.75, 1.5)).toBe("1,50 € + 0,25 $");
  });

  it("reads nothing in euro only where the server bills credits", () => {
    expect(cost("de-DE", true)(0, 0)).toBe("0,00 €");
    expect(cost("de-DE")(0, 0)).toBe("0,00 $");
  });

  it("keeps an unknown cost unknown", () => {
    expect(cost("de-DE", true)(null, null)).toBe("—");
  });
});
