import { describe, expect, it, vi } from "vitest";
import { CALL_LATENCY_STAGES, createCallLatency } from "./call-latency.js";

function clock() {
  let now = 1_000;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

describe("call latency", () => {
  it("reports the time between stages of one turn, once, when sound starts", () => {
    const time = clock();
    const sink = vi.fn();
    const latency = createCallLatency({ now: time.now, sink });
    latency.begin();
    time.advance(600);
    latency.mark("transcript");
    time.advance(40);
    latency.mark("sent");
    time.advance(2_500);
    latency.mark("sentence");
    time.advance(100);
    latency.mark("prepared");
    time.advance(1_200);
    latency.mark("rendered");
    time.advance(30);
    latency.mark("playing");
    expect(sink).toHaveBeenCalledExactlyOnceWith({
      transcript: 600,
      sent: 40,
      sentence: 2_500,
      prepared: 100,
      rendered: 1_200,
      playing: 30,
      total: 4_470,
    });
  });

  it("counts a stage only the first time and ignores marks outside a turn", () => {
    const time = clock();
    const sink = vi.fn();
    const latency = createCallLatency({ now: time.now, sink });
    latency.mark("transcript");
    latency.begin();
    time.advance(10);
    latency.mark("transcript");
    time.advance(10);
    latency.mark("transcript");
    time.advance(10);
    latency.mark("playing");
    latency.mark("playing");
    expect(sink).toHaveBeenCalledExactlyOnceWith({ transcript: 10, playing: 20, total: 30 });
  });

  it("starts over on a new turn and drops a turn that never reached sound", () => {
    const time = clock();
    const sink = vi.fn();
    const latency = createCallLatency({ now: time.now, sink });
    latency.begin();
    time.advance(500);
    latency.mark("transcript");
    latency.begin();
    time.advance(5);
    latency.mark("playing");
    expect(sink).toHaveBeenCalledExactlyOnceWith({ playing: 5, total: 5 });
  });

  it("reports only stage names and numbers, never text", () => {
    const time = clock();
    const sink = vi.fn();
    const latency = createCallLatency({ now: time.now, sink });
    latency.begin();
    // A caller that passed words by mistake still cannot get them into the line.
    latency.mark("secret words" as never);
    latency.mark("playing");
    const line = sink.mock.calls[0]?.[0] as Record<string, unknown>;
    for (const [key, value] of Object.entries(line)) {
      expect([...CALL_LATENCY_STAGES, "total"]).toContain(key);
      expect(typeof value).toBe("number");
    }
  });
});
