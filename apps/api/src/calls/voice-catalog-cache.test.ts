import { deferred } from "@paibot/core/test-async";
import { describe, expect, it, vi } from "vitest";
import { createVoiceCatalogCache } from "./voice-catalog-cache.js";

describe("voice catalog cache request signal", () => {
  it("ends only the waiting of a caller whose request was aborted", async () => {
    const cache = createVoiceCatalogCache();
    const gate = deferred<string[]>();
    const load = vi.fn(() => gate.promise);
    const gone = new AbortController();
    const first = cache.get(["k"], load, gone.signal);
    const second = cache.get(["k"], load);
    const firstResult = expect(first).rejects.toMatchObject({ name: "AbortError" });
    gone.abort();
    await firstResult;
    gate.resolve(["voice"]);
    await expect(second).resolves.toEqual(["voice"]);
    expect(load).toHaveBeenCalledTimes(1);
    // The shared call finished, so its result is cached for the next caller.
    await expect(cache.get(["k"], load)).resolves.toEqual(["voice"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("rejects at once for a request that is already aborted", async () => {
    const cache = createVoiceCatalogCache();
    await cache.get(["k"], async () => ["v"]);
    const gone = new AbortController();
    gone.abort();
    await expect(cache.get(["k"], async () => ["v"], gone.signal)).rejects.toBe(gone.signal.reason);
  });
});
