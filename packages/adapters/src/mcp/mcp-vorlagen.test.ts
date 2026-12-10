import { describe, expect, it } from "vitest";
import { mcpSourcePresetsOffered } from "./mcp-vorlagen.js";

const ORIGIN = "https://paibot.self-hosted.example";
const ids = (source: NodeJS.ProcessEnv, configured: string[] = []) =>
  mcpSourcePresetsOffered(ORIGIN, configured, source).map(({ id }) => id);

describe("mcpSourcePresetsOffered", () => {
  it("leaves the Composio preset out while Composio is off", () => {
    expect(ids({})).not.toContain("composio");
    expect(ids({ COMPOSIO_API_KEY: "" })).not.toContain("composio");
    expect(ids({ COMPOSIO_API_KEY: "   " })).not.toContain("composio");
    // The other presets stay.
    expect(ids({})).toContain("linear");
  });

  it("offers the Composio preset again once Composio is switched on", () => {
    expect(ids({ COMPOSIO_API_KEY: "ck_test" })).toContain("composio");
  });

  it("still hides the preset when Composio is the integration provider", () => {
    expect(ids({ COMPOSIO_API_KEY: "ck_test" }, ["composio"])).not.toContain("composio");
  });

  it("is what the three surfaces use", async () => {
    const { readFileSync } = await import("node:fs");
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
    for (const file of [
      "../runs/assembly/run-runtime.ts",
      "../../../../apps/api/src/routes/capabilities.ts",
    ]) {
      const text = read(file);
      expect(text).toContain("mcpSourcePresetsOffered(");
      expect(text).not.toContain("mcpSourcePresetsFor(");
    }
  });
});
