// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
// @vitest-environment jsdom

import { i18n } from "@lingui/core";
import { flush } from "@paibot/core/test-async";
import type { ComponentProps, ReactNode } from "react";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { createQueryRoot as createRoot } from "../../lib/query/query-root.test-support";

const showPlans = vi.hoisted(() => vi.fn());
const billing = vi.hoisted(() => ({ purchaseCredits: vi.fn() }));

vi.mock("./SubscriptionGate", () => ({ useBilling: () => ({ status: null, showPlans }) }));
vi.mock("../account/AccountMenu", () => ({ AccountMenu: () => null }));
vi.mock("@paibot/ui-web", () => {
  const Button = ({
    variant: _variant,
    size: _size,
    ...props
  }: ComponentProps<"button"> & { variant?: string; size?: string }) => (
    <button type="button" {...props} />
  );
  const Container = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Button,
    cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
    toast: { error: vi.fn() },
    SectionHeading: Container,
    Card: Container,
    CardContent: Container,
    CardFooter: Container,
    CardHeader: Container,
    AlertDialog: Container,
    AlertDialogAction: Button,
    AlertDialogCancel: Button,
    AlertDialogContent: Container,
    AlertDialogDescription: Container,
    AlertDialogFooter: Container,
    AlertDialogHeader: Container,
    AlertDialogTitle: Container,
    Dialog: Container,
    DialogContent: Container,
    DialogDescription: Container,
    DialogHeader: Container,
    DialogTitle: Container,
    Select: Container,
    SelectContent: Container,
    SelectGroup: Container,
    SelectItem: Container,
    SelectTrigger: Container,
    SelectValue: Container,
    ToggleGroup: Container,
    ToggleGroupItem: Button,
  };
});

import { BILLING_CURRENCY } from "@paibot/contracts";
import { formatBillingAmount } from "@paibot/i18n/billing";
import { SpaceRpcProvider } from "../../lib/query/space-rpc";
import { CreditChoice } from "./CreditChoice";
import { ModelCreditsSettings } from "./ModelCredits";

i18n.activate("en");

const money = (cents: number) => formatBillingAmount(cents, BILLING_CURRENCY, "en");
const split = `${money(3000)} / month: ${money(1500)} plan fee + ${money(1500)} credit for`;
const whole = `All ${money(3000)} is available to you as credit.`;

/** An owner with a plan who may add monthly credits, on a cloud with a plan fee. */
const owner = {
  funding: "byok",
  state: "active",
  canManage: true,
  creditPurchasesEnabled: true,
  balanceUsd: 0,
  monthlyAmountCents: null,
  cancelAtPeriodEnd: false,
  hasCustomer: true,
  trialAvailable: false,
  trialDays: 7,
  byokPriceCents: 1500,
  creditPlanFeeCents: 1500,
  creditOfferingsEuResident: true,
};

async function render(node: ReactNode) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<SpaceRpcProvider spaceId="space-a">{node}</SpaceRpcProvider>);
    await flush();
  });
  return { container, root };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

it("splits the credits card's price into plan fee and credit, EU only with evidence", async () => {
  const eu = await render(
    <CreditChoice status={owner as never} client={{ billing } as never} dismissible />,
  );
  expect(eu.container.textContent).toContain(
    `${split} EU-hosted AI models, computer hours included.`,
  );
  expect(eu.container.textContent).not.toContain(whole);
  act(() => eu.root.unmount());

  const neutral = await render(
    <CreditChoice
      status={{ ...owner, creditOfferingsEuResident: false } as never}
      client={{ billing } as never}
      dismissible
    />,
  );
  expect(neutral.container.textContent).toContain(`${split} AI models, computer hours included.`);
  expect(neutral.container.textContent).not.toContain("EU-hosted AI models, computer hours");
  act(() => neutral.root.unmount());
});

it("keeps the whole price as credit on the card without a plan fee", async () => {
  const { creditPlanFeeCents: _, ...noFee } = owner;
  const { container, root } = await render(
    <CreditChoice status={noFee as never} client={{ billing } as never} dismissible />,
  );
  expect(container.textContent).toContain(whole);
  expect(container.textContent).not.toContain("plan fee");
  act(() => root.unmount());
});

it("shows the split under monthly credits in Billing, and nothing without a fee", async () => {
  const withFee = await render(
    <ModelCreditsSettings status={owner as never} refresh={async () => undefined} />,
  );
  expect(withFee.container.textContent).toContain(split);
  act(() => withFee.root.unmount());

  const { creditPlanFeeCents: _, ...noFee } = owner;
  const without = await render(
    <ModelCreditsSettings status={noFee as never} refresh={async () => undefined} />,
  );
  expect(without.container.textContent).not.toContain("plan fee");
  act(() => without.root.unmount());
});
