// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createAuditEventForwarder } from "@paibot/adapters";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditEvent } from "../chain/fixtures.test-support.js";
import type { ReceiptEvent } from "../chain/receipt.js";
import { EventMismatchError } from "../store/store.js";
import { createReceiver } from "./receiver.js";

const AUTHORIZATION = "Bearer test-token-test-token-test-token";
const servers: ReturnType<typeof createReceiver>[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.close();
    await once(server, "close");
  }
});

async function startReceiver(failWith?: Error) {
  const received: ReceiptEvent[][] = [];
  const logged: string[] = [];
  const append = vi.fn(async (events: readonly ReceiptEvent[]) => {
    if (failWith) throw failWith;
    received.push([...events]);
    return { added: events.length, duplicates: 0 };
  });
  const server = createReceiver({
    path: "/belege",
    authorization: AUTHORIZATION,
    append,
    log: (event) => logged.push(event),
  });
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/belege`, append, received, logged };
}

/** The forwarder's own database, reduced to the calls it makes. */
function forwarderStore(rows: ReturnType<typeof auditEvent>[]) {
  const updates: Record<string, unknown>[] = [];
  let pending = rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt) }));
  const prisma = {
    auditEvent: {
      findMany: async () => {
        const page = pending;
        pending = [];
        return page;
      },
    },
    auditEventForwarding: {
      upsert: async () => ({
        failures: 0,
        nextAttemptAt: null,
        lastCreatedAt: null,
        lastEventId: null,
      }),
      update: async ({ data }: { data: Record<string, unknown> }) => {
        updates.push(data);
        return data;
      },
    },
  };
  return { prisma: prisma as unknown as Parameters<typeof createAuditEventForwarder>[0], updates };
}

describe("receiver", () => {
  it("takes what the audit forwarder sends and passes on only the recorded fields", async () => {
    const receiver = await startReceiver();
    const store = forwarderStore([auditEvent(1), auditEvent(2)]);
    await createAuditEventForwarder(store.prisma, {
      url: receiver.url,
      authorization: AUTHORIZATION,
    })();

    expect(receiver.received).toHaveLength(1);
    expect(receiver.received[0]?.map((event) => event.id)).toEqual(["evt_1", "evt_2"]);
    expect(JSON.stringify(receiver.received)).not.toMatch(/203\.0\.113\.7|Mozilla|example\.com/);
    expect(store.updates).toEqual([expect.objectContaining({ lastEventId: "evt_2", failures: 0 })]);
  });

  it("rejects a post with the wrong secret, so the forwarder keeps the events", async () => {
    const receiver = await startReceiver();
    const store = forwarderStore([auditEvent(1)]);
    await createAuditEventForwarder(store.prisma, {
      url: receiver.url,
      authorization: "Bearer falsch",
    })();

    expect(receiver.append).not.toHaveBeenCalled();
    expect(store.updates).toEqual([expect.objectContaining({ failures: 1 })]);
  });

  it("appends nothing from a post with a line it cannot read", async () => {
    const receiver = await startReceiver();
    const response = await fetch(receiver.url, {
      method: "POST",
      headers: { authorization: AUTHORIZATION },
      body: `${JSON.stringify(auditEvent(1))}\n{"id":"evt_2"}\n`,
    });

    expect(response.status).toBe(400);
    expect(receiver.append).not.toHaveBeenCalled();
  });

  it("refuses a post with more than 1000 events", async () => {
    const receiver = await startReceiver();
    const line = JSON.stringify(auditEvent(1));
    const post = (count: number) =>
      fetch(receiver.url, {
        method: "POST",
        headers: { authorization: AUTHORIZATION },
        body: Array.from({ length: count }, () => line).join("\n"),
      });

    expect((await post(1001)).status).toBe(413);
    expect(receiver.append).not.toHaveBeenCalled();
    expect((await post(1000)).status).toBe(200);
  });

  it("answers 409 and logs it when a known event id comes with other content", async () => {
    const receiver = await startReceiver(new EventMismatchError("evt_1"));
    const response = await fetch(receiver.url, {
      method: "POST",
      headers: { authorization: AUTHORIZATION },
      body: JSON.stringify(auditEvent(1)),
    });

    expect(response.status).toBe(409);
    expect(receiver.logged).toContain("belege.abweichend");
  });
});

describe("receiver reads", () => {
  const status = {
    zustand: "gueltig" as const,
    anzahl: 3,
    geprueftAm: "2026-12-08T10:00:00.000Z",
  };

  async function startReading(lines: AsyncIterable<string> | undefined = undefined) {
    const read = {
      status: vi.fn(async () => status),
      receipted: vi.fn(async (_organisation: string, ids: readonly string[]) => ids.slice(0, 1)),
      exportLines: vi.fn(async () => lines),
    };
    const server = createReceiver({
      path: "/belege",
      authorization: AUTHORIZATION,
      append: async () => ({ added: 0, duplicates: 0 }),
      read,
      log: () => {},
    });
    servers.push(server);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}/belege`;
    const call = (path: string, init: RequestInit = {}) =>
      fetch(`${base}${path}`, {
        ...init,
        headers: { authorization: AUTHORIZATION, ...init.headers },
      });
    return { read, call, base };
  }

  const lookup = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });

  it("answers the status", async () => {
    const { call } = await startReading();
    const response = await call("/status");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(status);
  });

  it("answers every read with 401 without the right token, and does not read", async () => {
    const { read, base } = await startReading();
    for (const [path, init] of [
      ["/status", {}],
      ["/belegt", lookup({ organisation: "org_1", ids: ["evt_1"] })],
      ["/export", {}],
    ] as const) {
      expect((await fetch(`${base}${path}`, init)).status).toBe(401);
      expect(
        (await fetch(`${base}${path}`, { ...init, headers: { authorization: "Bearer falsch" } }))
          .status,
      ).toBe(401);
    }
    expect(read.status).not.toHaveBeenCalled();
    expect(read.receipted).not.toHaveBeenCalled();
    expect(read.exportLines).not.toHaveBeenCalled();
  });

  it("answers 404 to reads when the receiver is not given a reader, and 405 to the wrong method", async () => {
    const plain = await startReceiver();
    const response = await fetch(`${plain.url}/status`, {
      headers: { authorization: AUTHORIZATION },
    });
    expect(response.status).toBe(404);

    const { call } = await startReading();
    expect((await call("/status", { method: "POST" })).status).toBe(405);
    expect((await call("/export", { method: "POST" })).status).toBe(405);
    expect((await call("/belegt")).status).toBe(405);
  });

  it("gives back which ids have a receipt, for the organization asked", async () => {
    const { read, call } = await startReading();
    const response = await call(
      "/belegt",
      lookup({ organisation: "org_1", ids: ["evt_1", "evt_1", "evt_2"] }),
    );
    expect(await response.json()).toEqual({ belegt: ["evt_1"] });
    expect(read.receipted).toHaveBeenCalledWith("org_1", ["evt_1", "evt_2"]);
  });

  it("refuses a lookup with more than 500 ids, other fields or a missing organization", async () => {
    const { read, call } = await startReading();
    const ids = (count: number) => Array.from({ length: count }, (_, n) => `evt_${n}`);
    expect((await call("/belegt", lookup({ organisation: "org_1", ids: ids(500) }))).status).toBe(
      200,
    );
    for (const body of [
      { organisation: "org_1", ids: ids(501) },
      { organisation: "org_1", ids: ["a"], extra: true },
      { ids: ["a"] },
      { organisation: "", ids: ["a"] },
      { organisation: "org_1", ids: [""] },
      { organisation: "org_1", ids: [1] },
    ])
      expect((await call("/belegt", lookup(body))).status).toBe(400);
    expect((await call("/belegt", { method: "POST", body: "kein json" })).status).toBe(400);
    expect(read.receipted).toHaveBeenCalledTimes(1);
  });

  it("refuses a lookup body that is too large", async () => {
    const { call } = await startReading();
    const response = await call(
      "/belegt",
      lookup({ organisation: "org_1", ids: ["x".repeat(300 * 1024)] }),
    );
    expect(response.status).toBe(413);
  });

  it("streams the export line by line, and answers 409 for an empty chain", async () => {
    const lines = (async function* () {
      yield '{"a":1}\n';
      yield '{"b":2}\n';
    })();
    const { call } = await startReading(lines);
    const response = await call("/export");
    expect(response.headers.get("content-type")).toBe("application/x-ndjson");
    expect(await response.text()).toBe('{"a":1}\n{"b":2}\n');

    const empty = await startReading(undefined);
    expect((await empty.call("/export")).status).toBe(409);
  });

  it("does not put the token or a database message into an answer when a read fails", async () => {
    const { read, call } = await startReading();
    read.status.mockRejectedValue(new Error("password=geheim host=db.intern"));
    const response = await call("/status");
    expect(response.status).toBe(503);
    const text = await response.text();
    expect(text).not.toMatch(/geheim|db\.intern|test-token/);
  });
});
