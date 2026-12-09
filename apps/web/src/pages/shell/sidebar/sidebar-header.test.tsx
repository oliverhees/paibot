// @vitest-environment jsdom

import type { PaiBotDesktop } from "@paibot/contracts";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SidebarHeader } from "./sidebar-header";

vi.mock("@lingui/react/macro", () => ({
  useLingui: () => ({ t: (parts: TemplateStringsArray) => parts.join("") }),
  Trans: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../../../components/IconTooltip", () => ({
  IconTooltip: ({ children }: { children: ReactNode }) => children,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete window.paibotDesktop;
  vi.unstubAllGlobals();
});

const noop = () => undefined;

function renderHeader(mini = false) {
  act(() =>
    root.render(
      <SidebarHeader
        mini={mini}
        createMenuOpen={false}
        setCreateMenuOpen={noop}
        activityMode={false}
        toggleActivityMode={noop}
        setBotsSidebarCollapsedPref={noop}
        bots={[]}
        setMobileSidebarOpen={noop}
        setPanel={noop}
        navigate={noop}
        setNewSpaceOpen={noop}
        openAgentImport={noop}
        setCreateBotOpen={noop}
      />,
    ),
  );
  return host.firstElementChild!;
}

it.each([
  ["in a browser", undefined],
  ["with a native Windows frame", { platform: "win32", nativeWindowFrame: true } as PaiBotDesktop],
] as const)("uses the compact header %s", (_surface, desktop) => {
  window.paibotDesktop = desktop;
  const header = renderHeader();
  const leadingActions = header.firstElementChild!;
  // PaiBot: the app's mark sits before the toggle.
  expect(leadingActions.children).toHaveLength(2);
  expect(leadingActions.firstElementChild?.classList).toContain("paibot-mark");
  expect(leadingActions.lastElementChild?.getAttribute("aria-label")).toBe("Minimize bots");

  const miniHeader = renderHeader(true);
  expect(miniHeader.classList).toContain("pt-0.5");
  expect(miniHeader.classList).not.toContain("pt-5");
});

it("clears the macOS traffic lights with the rail disabled", () => {
  window.paibotDesktop = { platform: "darwin" } as PaiBotDesktop;
  const header = renderHeader();
  const spacer = header.querySelector<HTMLDivElement>('div.app-drag[aria-hidden="true"]');
  expect(spacer?.style.width).toBe("72px");

  expect(renderHeader(true).classList).toContain("pt-5");
});

it("shows frameless Linux controls with the rail disabled", () => {
  window.paibotDesktop = { platform: "linux" } as PaiBotDesktop;
  const header = renderHeader();
  const chrome = header.querySelector("div.app-drag");
  const buttons = [...(chrome?.querySelectorAll("button") ?? [])];
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
    "Close",
    "Minimize",
    "Fullscreen",
  ]);

  expect(renderHeader(true).classList).toContain("pt-5");
});
