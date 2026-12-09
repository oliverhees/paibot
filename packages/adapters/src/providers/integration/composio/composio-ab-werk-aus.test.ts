import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createConnectorStack } from "../../../integrations/connector-registry.js";
import { assertSafeRemoteUrl, createSafeRemoteFetch } from "../../../mcp/remote-mcp.js";
import {
  composioEingeschaltet,
  hostnameOhneComposio,
  istComposioHost,
} from "./composio-ab-werk-aus.js";
import { ComposioConnector, isComposioEnabled } from "./composio-connector.js";
import { FakeComposioClient } from "./composio-fake.js";

const ENDPOINT = "https://connect.composio.dev/mcp";
const repoRoot = new URL("../../../../../../", import.meta.url);

function read(file: string): string {
  return readFileSync(new URL(file, repoRoot), "utf8");
}

it.each([
  ["composio.dev", true],
  ["connect.composio.dev", true],
  ["APP.Composio.Dev", true],
  ["app.composio.dev.", true],
  ["connect.composio.dev.example.test", false],
  ["composio.dev.example.test", false],
  ["mcp.example.test", false],
  ["notcomposio.dev", false],
])("recognizes %s as a host of the service: %s", (hostname, expected) => {
  expect(istComposioHost(hostname)).toBe(expected);
});

it.each([
  [undefined, false],
  ["", false],
  ["   ", false],
  ["key", true],
])("stays off without a usable key (%s)", (value, expected) => {
  expect(composioEingeschaltet(value === undefined ? {} : { COMPOSIO_API_KEY: value })).toBe(
    expected,
  );
});

it("refuses the service's MCP endpoint without a key, before resolving its name", async () => {
  const resolve = vi.fn(async () => [{ address: "203.0.113.1", family: 4 as const }]);
  await expect(assertSafeRemoteUrl(ENDPOINT, resolve)).rejects.toThrow(/ab Werk aus/);
  expect(resolve).not.toHaveBeenCalled();
});

it("sends no request to the service without a key", async () => {
  const fetch = vi.fn(async () => new Response("{}"));
  const resolve = vi.fn(async () => [{ address: "203.0.113.1", family: 4 as const }]);
  const safeFetch = createSafeRemoteFetch(fetch, resolve);
  try {
    await expect(safeFetch(ENDPOINT)).rejects.toThrow(/ab Werk aus/);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    await safeFetch.close();
  }
});

it("lets the endpoint through once the operator sets the key", async () => {
  vi.stubEnv("COMPOSIO_API_KEY", "fake-composio-key");
  const resolve = vi.fn(async () => [{ address: "203.0.113.1", family: 4 as const }]);
  expect((await assertSafeRemoteUrl(ENDPOINT, resolve)).href).toBe(ENDPOINT);
});

it("offers no managed app at all while the operator has not set the key", () => {
  // Gegenprobe zur Oberfläche: `createConnectorRuntime` baut den Connector nur mit Schlüssel
  // (`isComposioEnabled`), und ohne ihn hat die Registry keinen verwalteten Anbieter. Der Aufruf
  // `connections.catalog` fragt genau diese Liste, die Oberfläche zeigt also keine App.
  expect(isComposioEnabled(undefined)).toBe(false);
  expect(isComposioEnabled("")).toBe(false);
  const stack = createConnectorStack(undefined, []);
  expect(stack.composio).toBeUndefined();
  expect(stack.connector.managedProviders()).toEqual([]);
});

it("gives every app of the managed catalog the notice about the service", async () => {
  const connector = new ComposioConnector({ client: new FakeComposioClient() });
  const items = await connector.catalog({
    operationId: "notice",
    traceId: "notice",
    spaceId: "workspace",
    userId: "user-1",
    signal: new AbortController().signal,
  });
  expect(items.length).toBeGreaterThan(0);
  expect(items.every((item) => item.notice?.includes("USA"))).toBe(true);
});

/** The files that set the value: shipped commented out, so nothing is configured out of the box. */
it.each([".env.example", "infra/compose/.env.images.example"])(
  "ships %s with the key commented out and the notice beside it",
  (file) => {
    const lines = read(file)
      .split("\n")
      .filter((line) => line.includes("COMPOSIO_API_KEY"));
    expect(lines.length).toBe(1);
    expect(lines[0]?.trimStart().startsWith("#")).toBe(true);
    expect(read(file)).toContain("Unterauftragsverarbeiter in den USA");
  },
);

/**
 * Compose only forwards the value, so its line stays active: `KEY:` with no value passes the key
 * through when the .env sets it and leaves it unset otherwise. Commenting it out would break the
 * allowlist `infra/updater/src/compose-env.test.ts` derives from the code that reads it.
 */
it.each([
  "infra/compose/docker-compose.yml",
  "infra/compose/docker-compose.images.yml",
  "infra/compose/docker-compose.prod.yml",
])("forwards the key in %s without setting it, with the notice beside it", (file) => {
  const lines = read(file)
    .split("\n")
    .filter((line) => line.includes("COMPOSIO_API_KEY"));
  expect(lines).toEqual(["  COMPOSIO_API_KEY:"]);
  expect(read(file)).toContain("Unterauftragsverarbeiter in den USA");
});

it("forwards the key in the generated standalone Compose file without setting it", () => {
  const lines = read("infra/compose/docker-compose.standalone.yml")
    .split("\n")
    .filter((line) => line.includes("COMPOSIO_API_KEY"));
  expect(lines.length).toBeGreaterThan(0);
  expect(new Set(lines)).toEqual(new Set(["      COMPOSIO_API_KEY:"]));
});

it("keeps the refusal in the one place every remote connector URL passes", () => {
  expect(read("packages/adapters/src/mcp/remote-mcp.ts")).toContain(
    "const hostname = hostnameOhneAbgeschaltetenDienst(url.hostname);",
  );
  expect(read("packages/adapters/src/mcp/fremde-dienste.ts")).toContain(
    "hostnameOhneComposio as hostnameOhneAbgeschaltetenDienst",
  );
});

it("normalizes an IPv6 hostname like the caller expects", () => {
  expect(hostnameOhneComposio("[2001:db8::1]")).toBe("2001:db8::1");
});
