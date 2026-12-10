// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import type { ModelCatalogEntry } from "@paibot/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  modelCreditProviderLabel,
  modelCreditProviderLabelApplies,
  withModelCreditProviderLabel,
} from "./provider-label.js";

const entry = (overrides: Partial<ModelCatalogEntry>): ModelCatalogEntry => ({
  provider: "cortecs",
  providerName: "Cortecs",
  id: "model-example",
  label: "model-example",
  billing: "Uses your Cortecs API key. PaiBot does not pay for model usage.",
  ...overrides,
});

afterEach(() => vi.unstubAllEnvs());

describe("the name members see for the credit provider", () => {
  it("reads the setting, collapses spaces and treats blank as unset", () => {
    expect(modelCreditProviderLabel({ MODEL_CREDIT_PROVIDER_LABEL: "  PaiBot   Router " })).toBe(
      "PaiBot Router",
    );
    expect(modelCreditProviderLabel({ MODEL_CREDIT_PROVIDER_LABEL: "   " })).toBeUndefined();
    expect(modelCreditProviderLabel({})).toBeUndefined();
    expect(modelCreditProviderLabel({ MODEL_CREDIT_PROVIDER_LABEL: "x".repeat(100) })).toHaveLength(
      64,
    );
  });

  it("applies to credit offerings and to reserved providers only", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    expect(modelCreditProviderLabelApplies({ provider: "anthropic" })).toBe(false);
    expect(modelCreditProviderLabelApplies({ provider: "cortecs" })).toBe(false);
    expect(
      modelCreditProviderLabelApplies({ provider: "anthropic", creditOfferingId: "offering" }),
    ).toBe(true);
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    expect(modelCreditProviderLabelApplies({ provider: "cortecs" })).toBe(true);
    expect(modelCreditProviderLabelApplies({ provider: "anthropic" })).toBe(false);
  });

  it("names a credit entry by the label, in its provider name and every text shown with it", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    const [credit, own] = withModelCreditProviderLabel(
      [
        entry({ creditOfferingId: "offering-example", authHint: "Key from the cortecs console" }),
        entry({ provider: "anthropic", providerName: "Anthropic", billing: "Uses your key." }),
      ],
      "PaiBot Router",
    );
    expect(credit).toMatchObject({
      providerName: "PaiBot Router",
      billing: "Uses your PaiBot Router API key. PaiBot does not pay for model usage.",
    });
    // Members never enter a key for a credit model, so the key hint is not shown at all.
    expect(credit).not.toHaveProperty("authHint");
    // The id stays: requests and saved choices address the provider by it, never shown as a name.
    const { provider, ...shown } = credit!;
    expect(provider).toBe("cortecs");
    expect(JSON.stringify(shown)).not.toMatch(/cortecs/i);
    expect(own).toMatchObject({ providerName: "Anthropic", billing: "Uses your key." });
  });

  it("never rewrites the provider's name inside a host or an address", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const [renamed] = withModelCreditProviderLabel(
      [
        entry({
          billing:
            "Cortecs bills via api.cortecs.ai, see https://cortecs.ai/pricing or ask help@cortecs.ai. Cortecs.",
          authHint: "Create a key at cortecs.ai",
          oauthLabel: "Sign in to cortecs.ai",
        }),
      ],
      "PaiBot Router",
    );
    expect(renamed?.billing).toBe(
      "PaiBot Router bills via api.cortecs.ai, see https://cortecs.ai/pricing or ask help@cortecs.ai. PaiBot Router.",
    );
    expect(renamed?.billing).not.toMatch(/Router\.ai/);
    expect(renamed?.authHint ?? "").not.toMatch(/Router\.ai/);
    expect(renamed).not.toHaveProperty("authHint");
    expect(renamed).not.toHaveProperty("oauthLabel");
  });

  it("renames a reserved provider's entries without a credit offering", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const [renamed] = withModelCreditProviderLabel([entry({})], "PaiBot Router");
    expect(renamed?.providerName).toBe("PaiBot Router");
  });

  it("leaves every entry as it is without a label", () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    const entries = [entry({ creditOfferingId: "offering-example" })];
    expect(withModelCreditProviderLabel(entries, undefined)).toEqual(entries);
  });
});
