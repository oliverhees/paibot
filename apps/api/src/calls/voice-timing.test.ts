import { describe, expect, it } from "vitest";
import { voiceServerTiming, voiceTimingFields } from "./voice-timing.js";

const timing = {
  kind: "speak",
  startedAt: 1_000,
  endedAt: 2_250.4,
  inputSize: 42,
  outputSize: 18_000,
  call: true,
} as const;

describe("voice timing", () => {
  it("states the duration and sizes of one request", () => {
    expect(voiceTimingFields(timing)).toEqual({
      "voice.kind": "speak",
      "voice.total_ms": 1_250,
      "voice.input_size": 42,
      "voice.output_size": 18_000,
      "voice.call": true,
    });
    expect(voiceServerTiming(timing)).toBe("voice;dur=1250");
  });

  it("holds only numbers, a flag and the kind, so no spoken or heard words can end up in it", () => {
    const fields = voiceTimingFields({ ...timing, kind: "transcribe" });
    for (const [key, value] of Object.entries(fields)) {
      expect(key).toMatch(/^voice\.(kind|total_ms|input_size|output_size|call)$/);
      expect(["number", "boolean"].includes(typeof value) || value === "transcribe").toBe(true);
    }
  });

  it("never reports a negative duration", () => {
    expect(voiceTimingFields({ ...timing, endedAt: 900 })["voice.total_ms"]).toBe(0);
  });
});
