// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { describe, expect, it, vi } from "vitest";
import { buildChain } from "./fixtures.test-support.js";
import type { ReceiptEntry } from "./receipt.js";
import { chainStatus, createStatusCache } from "./status.js";

const NOW = new Date("2026-12-08T10:00:00.000Z");

describe("chain status", () => {
  it("calls a whole chain valid and counts its receipts", () => {
    expect(chainStatus(buildChain(3), NOW)).toEqual({
      zustand: "gueltig",
      anzahl: 4,
      geprueftAm: NOW.toISOString(),
    });
  });

  it("calls a chain without receipts empty, not valid", () => {
    expect(chainStatus([], NOW)).toMatchObject({ zustand: "leer", anzahl: 0 });
  });

  it("names the first changed receipt and the check that failed", () => {
    const chain = buildChain(4);
    const changed = structuredClone(chain);
    const target = changed[3] as ReceiptEntry;
    if (target.body.art === "ereignis") target.body.ereignis.aktion = "credential.deleted";
    expect(chainStatus(changed, NOW)).toMatchObject({
      zustand: "ungueltig",
      problem: { art: "inhalt", seq: 4 },
    });
  });

  it("names a removed receipt as a broken link at the receipt after it", () => {
    const chain = buildChain(4);
    const cut = chain.filter((entry) => entry.seq !== 3);
    expect(chainStatus(cut, NOW)).toMatchObject({
      zustand: "ungueltig",
      problem: { art: "kette", seq: 4 },
    });
  });

  it("names a chain without start receipt", () => {
    expect(chainStatus(buildChain(2).slice(1), NOW)).toMatchObject({
      zustand: "ungueltig",
      problem: expect.objectContaining({ art: expect.any(String) }),
    });
  });
});

describe("status cache", () => {
  function setUp(intervalMs: number) {
    let time = NOW.getTime();
    const read = vi.fn(async () => buildChain(2));
    const status = createStatusCache({ read, intervalMs, now: () => new Date(time) });
    return { read, status, advance: (ms: number) => (time += ms) };
  }

  it("checks once within the interval and again after it", async () => {
    const { read, status, advance } = setUp(60_000);
    await status();
    advance(59_000);
    await status();
    expect(read).toHaveBeenCalledTimes(1);
    advance(2_000);
    await status();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("lets calls during a check wait for it", async () => {
    const { read, status } = setUp(60_000);
    const [a, b] = await Promise.all([status(), status()]);
    expect(read).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it("does not keep a failed read: the next call tries again", async () => {
    const read = vi
      .fn<() => Promise<ReceiptEntry[]>>()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue(buildChain(1));
    const status = createStatusCache({ read, intervalMs: 60_000, now: () => NOW });
    await expect(status()).rejects.toThrow("down");
    await expect(status()).resolves.toMatchObject({ zustand: "gueltig" });
  });
});
