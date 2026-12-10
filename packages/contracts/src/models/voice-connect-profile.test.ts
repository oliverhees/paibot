import { describe, expect, it } from "vitest";
import { modelsRpc } from "./models-rpc.js";

describe("voice.connect", () => {
  // PaiBot: the Cortecs profile makes a server's reported duration count as a bill. Only the
  // deployment's own configuration may set it, so a member's request must never carry it through.
  it("drops a profile sent by the client", () => {
    const connect = modelsRpc.voice.connect["~orpc"].inputSchema!;
    const parsed = connect["~standard"].validate({
      provider: "openai-compatible",
      baseUrl: "https://api.cortecs.ai/v1",
      apiKey: "fake-key-123456",
      profile: "cortecs",
    }) as { value: Record<string, unknown>; issues?: unknown };
    expect(parsed.issues).toBeUndefined();
    expect(parsed.value).not.toHaveProperty("profile");
    expect(JSON.stringify(parsed.value)).not.toContain('cortecs"}');
  });
});
