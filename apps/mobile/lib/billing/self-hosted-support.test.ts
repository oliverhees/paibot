import { beforeEach, describe, expect, it, vi } from "vitest";
import { selfHosted, showSelfHostedSupport } from "./self-hosted-support";

const native = vi.hoisted(() => ({
  apiBase: "https://chat.example.test",
  alert: vi.fn(),
}));

vi.mock("react-native", () => ({ Alert: { alert: native.alert } }));
vi.mock("../api/api", () => ({ currentApiBase: () => native.apiBase }));
vi.mock("../api/endpoint", () => ({
  usesCustomApiBase: (url: string) => url !== "https://app.example.test",
}));

describe("self-hosted support note", () => {
  beforeEach(() => {
    native.alert.mockClear();
    native.apiBase = "https://chat.example.test";
  });

  it("shows the contact address and one close button, with no paid plans", () => {
    showSelfHostedSupport();
    expect(native.alert).toHaveBeenCalledTimes(1);
    const [, message, buttons] = native.alert.mock.calls[0] as [
      string,
      string,
      Array<{ text: string; onPress?: () => void }>,
    ];
    expect(message).toContain("hi@paibot.de");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.onPress).toBeUndefined();
  });

  it("is a self-hosted note only on a custom server", () => {
    expect(selfHosted()).toBe(true);
    native.apiBase = "https://app.example.test";
    expect(selfHosted()).toBe(false);
  });
});
