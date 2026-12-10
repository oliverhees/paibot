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

import { SpaceRpcProvider } from "../../lib/query/space-rpc";
import { CreditChoice } from "./CreditChoice";
import { ModelCreditsSettings } from "./ModelCredits";

i18n.activate("en");

/** An owner on credits with no plan, as a cloud that requires one reports it. */
const noPlan = {
  funding: "credits",
  state: "none",
  canManage: true,
  creditPurchasesEnabled: true,
  balanceUsd: 5,
  monthlyAmountCents: null,
  cancelAtPeriodEnd: false,
  hasCustomer: false,
  trialAvailable: false,
  trialDays: 7,
  byokPriceCents: 1500,
  creditsNeedPlan: true,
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

function buttonTexts(container: HTMLElement) {
  return [...container.querySelectorAll("button")].map((button) => button.textContent);
}

afterEach(() => {
  document.body.replaceChildren();
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

it("offers no credit purchase in Billing without a plan, and leads to the plans", async () => {
  const { container, root } = await render(
    <ModelCreditsSettings status={noPlan as never} refresh={async () => undefined} />,
  );
  expect(container.textContent).toContain("Credits come in addition to a plan.");
  expect(buttonTexts(container)).not.toContain("Add credits");
  expect(buttonTexts(container)).not.toContain("Subscribe");
  await act(async () => {
    [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Choose a plan")
      ?.click();
  });
  expect(showPlans).toHaveBeenCalledOnce();
  act(() => root.unmount());
});

it("offers starting the plan during a trial instead of the plans", async () => {
  const { container, root } = await render(
    <ModelCreditsSettings
      status={{ ...noPlan, funding: "byok", state: "trialing" } as never}
      refresh={async () => undefined}
    />,
  );
  expect(buttonTexts(container)).toContain("Start plan now");
  expect(buttonTexts(container)).not.toContain("Choose a plan");
  act(() => root.unmount());
});

it("keeps buying credits as before when no plan is required", async () => {
  const { creditsNeedPlan: _, ...anyone } = noPlan;
  const { container, root } = await render(
    <ModelCreditsSettings status={anyone as never} refresh={async () => undefined} />,
  );
  expect(container.textContent).not.toContain("Credits come in addition to a plan.");
  expect(buttonTexts(container)).toContain("Add credits");
  expect(buttonTexts(container)).toContain("Subscribe");
  act(() => root.unmount());
});

it("shows the plan choice without a credits checkout when a plan is required", async () => {
  const { container, root } = await render(
    <CreditChoice status={noPlan as never} client={{ billing } as never} dismissible />,
  );
  expect(container.textContent).toContain("Credits come in addition to a plan.");
  expect(container.querySelector('button[aria-label="Subscribe to credits"]')).toBeNull();
  act(() => root.unmount());

  const { creditsNeedPlan: _, ...anyone } = noPlan;
  const again = await render(
    <CreditChoice status={anyone as never} client={{ billing } as never} dismissible />,
  );
  expect(again.container.querySelector('button[aria-label="Subscribe to credits"]')).not.toBeNull();
  act(() => again.root.unmount());
});
