// PaiBot: first start of a release build without a built-in server address.
vi.mock("../settings/ai-consent", () => ({ promptAiConsent: vi.fn() }));
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("expo-secure-store", () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock("../notifications/live-notifications.js", () => ({
  resumeLiveNotifications: vi.fn(async () => undefined),
  stopLiveNotifications: vi.fn(async () => undefined),
}));
vi.mock("./network-cache.js", () => ({ clearNetworkCache: vi.fn() }));

import * as SecureStore from "expo-secure-store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function load(options: { dev: boolean; env?: string }) {
  vi.resetModules();
  vi.stubGlobal("__DEV__", options.dev);
  if (options.env !== undefined) vi.stubEnv("EXPO_PUBLIC_API_URL", options.env);
  else vi.stubEnv("EXPO_PUBLIC_API_URL", "");
  const config = await import("./server-config.js");
  const endpoint = await import("./endpoint.js");
  const api = await import("./api.js");
  const server = await import("./api-server.js");
  const chosen = await import("./server-chosen.js");
  return { config, endpoint, api, server, chosen };
}

beforeEach(() => {
  vi.mocked(SecureStore.getItemAsync).mockReset();
  vi.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("built-in server address", () => {
  it("has none in a release build without EXPO_PUBLIC_API_URL", async () => {
    const { config, endpoint } = await load({ dev: false });
    expect(config.DEFAULT_API).toBeNull();
    expect(endpoint.builtInApiBase()).toBeNull();
  });

  it("keeps 127.0.0.1:3100 as the default in development", async () => {
    const { config, endpoint } = await load({ dev: true });
    expect(config.DEFAULT_API).toBe("http://127.0.0.1:3100");
    expect(endpoint.builtInApiBase()).toBe("http://127.0.0.1:3100");
  });

  it("uses the address built in at build time in a release build", async () => {
    const { endpoint } = await load({ dev: false, env: "https://cloud.example.org/" });
    expect(endpoint.builtInApiBase()).toBe("https://cloud.example.org");
  });

  it("has none when the built-in address is unusable in a release build", async () => {
    const { endpoint } = await load({ dev: false, env: "ftp://files.example.com" });
    expect(endpoint.builtInApiBase()).toBeNull();
  });

  it("counts every chosen server as custom when there is no built-in address", async () => {
    const { endpoint } = await load({ dev: false });
    expect(endpoint.usesCustomApiBase("https://my.example.de")).toBe(true);
    expect(endpoint.usesCustomApiBase("http://127.0.0.1:3100")).toBe(true);
  });
});

describe("server setup on the first start", () => {
  it("is needed in a release build without a built-in or saved server", async () => {
    const { server, chosen } = await load({ dev: false });
    await server.loadApiBase();
    expect(chosen.serverSetupNeeded()).toBe(true);
  });

  it("is not needed once the person saved a server", async () => {
    const { api, server, chosen } = await load({ dev: false });
    await server.loadApiBase();
    await expect(server.saveApiBase("https://my.example.de")).resolves.toMatchObject({ ok: true });
    expect(chosen.serverSetupNeeded()).toBe(false);
    expect(api.currentApiBase()).toBe("https://my.example.de");
  });

  it("is not needed with a server saved on an earlier start", async () => {
    vi.mocked(SecureStore.getItemAsync).mockImplementation(async (key) =>
      key === "paibot.api_base" ? "https://my.example.de" : null,
    );
    const { api, server, chosen } = await load({ dev: false });
    await server.loadApiBase();
    expect(chosen.serverSetupNeeded()).toBe(false);
    expect(api.currentApiBase()).toBe("https://my.example.de");
  });

  it("is not needed with a built-in address", async () => {
    const { api, server, chosen } = await load({ dev: false, env: "https://cloud.example.org" });
    await server.loadApiBase();
    expect(chosen.serverSetupNeeded()).toBe(false);
    expect(api.currentApiBase()).toBe("https://cloud.example.org");
  });

  it("is not needed in development", async () => {
    const { api, server, chosen } = await load({ dev: true });
    await server.loadApiBase();
    expect(chosen.serverSetupNeeded()).toBe(false);
    expect(api.currentApiBase()).toBe("http://127.0.0.1:3100");
  });

  it("keeps a saved loopback address instead of treating it as the default", async () => {
    const { server, chosen } = await load({ dev: false });
    await server.loadApiBase();
    await server.saveApiBase("http://127.0.0.1:3100");
    expect(chosen.serverSetupNeeded()).toBe(false);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      "paibot.api_base",
      "http://127.0.0.1:3100",
    );
  });

  it("has no default server to go back to", async () => {
    const { server } = await load({ dev: false });
    await server.loadApiBase();
    await expect(server.resetApiBase()).resolves.toMatchObject({ ok: false });
  });
});
