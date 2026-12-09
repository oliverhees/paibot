// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BotAvatar } from "./bot-avatar.js";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // jsdom here has no media queries; the avatar asks for reduced motion.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => vi.unstubAllGlobals());

it("gives another bot a fresh PaiBot avatar, so its new loops join the shared clock", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  // Small enough to stay still, which keeps motion observers out of jsdom.
  const avatar = (identity: string, color: string) => (
    <BotAvatar avatarSet="paibot" identity={identity} color={color} size={20} />
  );
  act(() => root.render(avatar("bot-a", "#8B5CF6")));
  const first = container.querySelector("svg");
  act(() => root.render(avatar("bot-a", "#3EC5A8")));
  expect(container.querySelector("svg")).toBe(first);
  act(() => root.render(avatar("bot-b", "#3EC5A8")));
  expect(container.querySelector("svg")).not.toBe(first);
  act(() => root.unmount());
});
