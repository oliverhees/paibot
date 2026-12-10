// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

import { describe, expect, it, vi } from "vitest";
import { StripeBillingProvider } from "./stripe-billing.js";

/** A monthly credit plan whose price partly pays a plan fee, billed on its own line. */
function fixture(routes: Record<string, unknown> = {}) {
  const requests: Array<{ method: string; path: string; params: URLSearchParams }> = [];
  const provider = new StripeBillingProvider({
    secretKey: "sk_test_fixture",
    webhookSecret: "whsec_fixture",
    priceId: "price_legacy",
    fetch: vi.fn(async (input, init) => {
      const url = new URL(String(input));
      const params = new URLSearchParams(String(init?.body ?? ""));
      requests.push({ method: String(init?.method), path: url.pathname, params });
      const route = routes[`${init?.method} ${url.pathname}`] ?? routes[url.pathname];
      if (route) return Response.json(route);
      if (url.pathname === "/v1/checkout/sessions" && init?.method === "POST")
        return Response.json({ id: "cs_test", url: "https://checkout.example.test/session" });
      if (url.pathname === "/v1/prices" && init?.method === "POST")
        return Response.json({ id: `price_${params.get("unit_amount")}` });
      return Response.json({ data: [], has_more: false });
    }),
  });
  return { provider, requests };
}

const checkout = {
  customerId: "cus_fixture",
  amountCents: 3000,
  monthly: true,
  successUrl: "https://example.test/return",
  cancelUrl: "https://example.test/app",
};

function feePlan(amount: number, fee: number | null) {
  return {
    data: [
      {
        id: "sub_fixture",
        status: "active",
        created: 1,
        metadata: {
          paibot_credit_cents: String(amount),
          ...(fee ? { paibot_plan_fee_cents: String(fee) } : {}),
        },
        items: {
          data: [
            ...(fee
              ? [
                  {
                    id: "si_fee",
                    price: { id: "price_fee", lookup_key: `paibot_monthly_plan_fee_${fee}_eur` },
                  },
                ]
              : []),
            {
              id: "si_credit",
              price: { id: "price_credit", lookup_key: "paibot_monthly_credits_1500_eur" },
            },
          ],
        },
      },
    ],
    has_more: false,
  };
}

function invoice(reason: string, lines: number[], fee: number | null, paid: number) {
  return {
    "/v1/charges": {
      data: [
        {
          id: "ch_1",
          payment_intent: "pi_1",
          currency: "eur",
          paid: true,
          captured: true,
          disputed: false,
          amount: paid,
          amount_refunded: 0,
        },
      ],
      has_more: false,
    },
    "/v1/invoices": {
      data: [
        {
          id: "in_1",
          currency: "eur",
          amount_paid: paid,
          billing_reason: reason,
          lines: {
            data: lines.map((amount) => ({
              amount,
              period: { end: 2_000_000_000 },
              parent: {
                type: "subscription_item_details",
                subscription_item_details: { subscription: "sub_fixture" },
              },
            })),
          },
          parent: {
            subscription_details: {
              subscription: "sub_fixture",
              metadata: {
                paibot_credit_cents: "3000",
                ...(fee ? { paibot_plan_fee_cents: String(fee) } : {}),
              },
            },
          },
        },
      ],
      has_more: false,
    },
    "/v1/invoice_payments": {
      data: [{ id: "inpay_1", payment: { payment_intent: "pi_1" } }],
      has_more: false,
    },
  };
}

describe("Stripe monthly credits with a plan fee", () => {
  it("bills the fee and the credit on two lines, and keeps one line without a fee", async () => {
    const withFee = fixture();
    await withFee.provider.createCreditCheckout({ ...checkout, planFeeCents: 1500 });
    const body = withFee.requests.at(-1)!.params;
    expect(body.get("line_items[0][price]")).toBe("price_1500");
    expect(body.get("line_items[1][price]")).toBe("price_1500");
    expect(body.get("subscription_data[metadata][paibot_credit_cents]")).toBe("3000");
    expect(body.get("subscription_data[metadata][paibot_plan_fee_cents]")).toBe("1500");
    const prices = withFee.requests.filter((r) => r.method === "POST" && r.path === "/v1/prices");
    expect(prices.map((r) => [r.params.get("lookup_key"), r.params.get("unit_amount")])).toEqual([
      ["paibot_monthly_credits_1500_eur", "1500"],
      ["paibot_monthly_plan_fee_1500_eur", "1500"],
    ]);
    expect(prices[1]!.params.get("product_data[name]")).toBe("PaiBot plan fee");

    const without = fixture();
    await without.provider.createCreditCheckout(checkout);
    const plain = without.requests.at(-1)!.params;
    expect(plain.get("line_items[0][price]")).toBe("price_3000");
    expect(plain.has("line_items[1][price]")).toBe(false);
    expect(plain.has("subscription_data[metadata][paibot_plan_fee_cents]")).toBe(false);
  });

  it("charges a top-up in full, ignoring a plan fee", async () => {
    const { provider, requests } = fixture();
    await provider.createCreditCheckout({ ...checkout, monthly: false, planFeeCents: 1500 });
    const body = requests.at(-1)!.params;
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("3000");
    expect(body.has("line_items[1][price]")).toBe(false);
    expect(body.has("payment_intent_data[metadata][paibot_plan_fee_cents]")).toBe(false);
  });

  it("refuses a fee that leaves no credit, without contacting Stripe", async () => {
    const { provider, requests } = fixture();
    await expect(
      provider.createCreditCheckout({ ...checkout, amountCents: 2000, planFeeCents: 2000 }),
    ).rejects.toThrow("Invalid plan fee");
    expect(requests.some((r) => r.path === "/v1/checkout/sessions" && r.method === "POST")).toBe(
      false,
    );
  });

  it("grants the price less the fee for a period, and the whole charge for a change", async () => {
    const period = fixture(invoice("subscription_create", [1500, 1500], 1500, 3000));
    expect(await period.provider.listCreditPurchases("cus_fixture")).toEqual([
      { id: "in_1", amountCents: 1500, expiresAt: "2033-05-18T03:33:20.000Z" },
    ]);
    const renewal = fixture(invoice("subscription_cycle", [1500, 1500], 1500, 3000));
    expect((await renewal.provider.listCreditPurchases("cus_fixture"))[0]!.amountCents).toBe(1500);
    // Without a fee the whole price is credit, as before.
    const plain = fixture(invoice("subscription_cycle", [3000], null, 3000));
    expect((await plain.provider.listCreditPurchases("cus_fixture"))[0]!.amountCents).toBe(3000);
    // Raising the amount bills only the credit line's difference, which is all credit.
    const upgrade = fixture(invoice("subscription_update", [-750, 1750], 1500, 1000));
    expect((await upgrade.provider.listCreditPurchases("cus_fixture"))[0]!.amountCents).toBe(1000);
  });

  it("reports the fee and the credit line, and changes only the credit line", async () => {
    const { provider, requests } = fixture({ "/v1/subscriptions": feePlan(3000, 1500) });
    const snapshot = await provider.getCustomerSubscription("cus_fixture");
    expect(snapshot).toMatchObject({
      creditAmountCents: 3000,
      creditPlanFeeCents: 1500,
      subscriptionItemId: "si_credit",
    });
    await provider.setMonthlyCredits("cus_fixture", 5000);
    const body = requests.at(-1)!.params;
    expect(body.get("items[0][id]")).toBe("si_credit");
    expect(body.get("items[0][price]")).toBe("price_3500");
    expect(body.has("items[1][id]")).toBe(false);
    expect(body.get("metadata[paibot_credit_cents]")).toBe("5000");

    const plain = fixture({ "/v1/subscriptions": feePlan(3000, null) });
    const plainSnapshot = await plain.provider.getCustomerSubscription("cus_fixture");
    expect(plainSnapshot?.creditPlanFeeCents).toBeUndefined();
  });
});
