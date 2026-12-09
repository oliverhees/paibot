// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PaiBotDesktop } from "../../lib/platform/desktop";
import { createQueryRoot } from "../../lib/query/query-root.test-support";

vi.mock("@lingui/react/macro", () => ({
  Trans: ({ children }: { children: ReactNode }) => children,
  useLingui: () => ({ t: (parts: TemplateStringsArray) => parts.join("") }),
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock("@paibot/ui-web", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@paibot/ui-web")>()),
  toast: { error: toastError },
}));
vi.mock("@paibot/i18n/app-icon", () => ({ appIconLabel: (icon: string) => icon }));
vi.mock("../../lib/query/rpc", () => ({
  rpc: {},
  rpcForSpace: () => ({}),
  createSpaceRpc: () => ({}),
  selectedSpaceId: () => null,
}));

import { AppIconPicker } from "./AppIconPicker";

let root: ReturnType<typeof createQueryRoot>;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createQueryRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete window.paibotDesktop;
  vi.unstubAllGlobals();
});

it("shows no app icon choice, even in the desktop app", async () => {
  window.paibotDesktop = {
    appIcon: { get: async () => "default", set: vi.fn() },
  } as unknown as PaiBotDesktop;
  await act(async () => root.render(<AppIconPicker />));

  expect(container.querySelector("[data-testid=app-icon-select]")).toBeNull();
  expect(container.textContent).not.toContain("App icon");
});
