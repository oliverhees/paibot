import { once } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  openReceiptExport,
  readReceipted,
  readReceiptStatus,
  receiptService,
} from "./audit-receipts.js";

const TOKEN = "Bearer geheim-geheim-geheim-geheim-geheim";

type Handler = (request: IncomingMessage, response: ServerResponse, body: string) => void;
const servers: ReturnType<typeof createServer>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
    await once(server, "close");
  }
});

/** A stand-in for the receipt service, on a free loopback port. */
async function service(handler: Handler) {
  const seen: { url: string; method: string; authorization?: string; body: string }[] = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      seen.push({
        url: request.url ?? "",
        method: request.method ?? "",
        authorization: request.headers.authorization,
        body,
      });
      handler(request, response, body);
    });
  });
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  return {
    seen,
    env: {
      AUDIT_LOG_WEBHOOK_URL: `http://127.0.0.1:${port}/belege`,
      AUDIT_LOG_WEBHOOK_AUTHORIZATION: TOKEN,
    },
  };
}

const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

describe("receiptService", () => {
  it("is off without an address, and refuses one the forwarder would refuse", () => {
    expect(receiptService({})).toBeUndefined();
    expect(receiptService({ AUDIT_LOG_WEBHOOK_URL: "  " })).toBeUndefined();
    expect(receiptService({ AUDIT_LOG_WEBHOOK_URL: "kein url" })).toBeUndefined();
    expect(
      receiptService({ AUDIT_LOG_WEBHOOK_URL: "http://belege.example.com/belege" }),
    ).toBeUndefined();
    expect(
      receiptService({ AUDIT_LOG_WEBHOOK_URL: "https://belege.example.com/belege/" })?.url.href,
    ).toBe("https://belege.example.com/belege");
  });
});

describe("readReceiptStatus", () => {
  it("is not configured when forwarding is off, and offers no export then", async () => {
    expect(await readReceiptStatus(true, {})).toEqual({
      state: "not_configured",
      receiptCount: null,
      checkedAt: null,
      problem: null,
      canExport: false,
    });
  });

  it("reports a valid chain with its count and time to the operator, sending the token", async () => {
    const { env, seen } = await service((_request, response) =>
      json(response, 200, {
        zustand: "gueltig",
        anzahl: 12,
        geprueftAm: "2026-12-08T10:00:00.000Z",
      }),
    );
    expect(await readReceiptStatus(true, env)).toEqual({
      state: "valid",
      receiptCount: 12,
      checkedAt: "2026-12-08T10:00:00.000Z",
      problem: null,
      canExport: true,
    });
    expect(seen[0]).toMatchObject({ url: "/belege/status", method: "GET", authorization: TOKEN });
  });

  it("reports a broken chain at the receipt the service names", async () => {
    const { env } = await service((_request, response) =>
      json(response, 200, {
        zustand: "ungueltig",
        anzahl: 12,
        geprueftAm: "2026-12-08T10:00:00.000Z",
        problem: { art: "inhalt", seq: 7 },
      }),
    );
    expect(await readReceiptStatus(true, env)).toMatchObject({
      state: "broken",
      problem: { kind: "inhalt", receipt: 7 },
      canExport: true,
    });
  });

  it("reports an empty chain", async () => {
    const { env } = await service((_request, response) =>
      json(response, 200, { zustand: "leer", anzahl: 0, geprueftAm: "2026-12-08T10:00:00.000Z" }),
    );
    expect(await readReceiptStatus(true, env)).toMatchObject({ state: "empty", receiptCount: 0 });
  });

  it("is unreachable, never a throw, when the service is down, refuses, or answers nonsense", async () => {
    const down = await service((_request, response) => json(response, 200, {}));
    for (const env of [
      { AUDIT_LOG_WEBHOOK_URL: "http://127.0.0.1:9/belege" },
      (await service((_request, response) => json(response, 401, { fehler: "Zugang" }))).env,
      (await service((_request, response) => response.end("kein json"))).env,
      down.env,
      (
        await service((_request, response) => {
          response.writeHead(302, { location: "http://127.0.0.1:9/" });
          response.end();
        })
      ).env,
    ])
      expect(await readReceiptStatus(true, env)).toMatchObject({ state: "unreachable" });
  });

  it("never puts the address or the token into its answer", async () => {
    const { env } = await service((_request, response) => json(response, 500, { fehler: "x" }));
    const text = JSON.stringify(await readReceiptStatus(true, env));
    expect(text).not.toContain("127.0.0.1");
    expect(text).not.toContain("geheim");
  });
});

describe("what only the operator may see", () => {
  it("gives other readers the state, but neither the count nor the place of a break", async () => {
    const { env } = await service((_request, response) =>
      json(response, 200, {
        zustand: "ungueltig",
        anzahl: 4711,
        geprueftAm: "2026-12-08T10:00:00.000Z",
        problem: { art: "inhalt", seq: 7 },
      }),
    );
    expect(await readReceiptStatus(false, env)).toEqual({
      state: "broken",
      receiptCount: null,
      checkedAt: "2026-12-08T10:00:00.000Z",
      problem: null,
      canExport: false,
    });
    expect(await readReceiptStatus(true, env)).toMatchObject({
      receiptCount: 4711,
      problem: { kind: "inhalt", receipt: 7 },
    });
  });
});

describe("limits on what the service sends", () => {
  it("treats an answer above 1 MB as unreachable, whether declared or streamed, without the address", async () => {
    const declared = await service((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({ zustand: "gueltig", anzahl: 1, geprueftAm: "x".repeat(2_000_000) }),
      );
    });
    const streamed = await service((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.write('{"belegt":["');
      for (let n = 0; n < 40; n++) response.write("y".repeat(100_000));
      response.end('"]}');
    });
    const status = await readReceiptStatus(true, declared.env);
    expect(status).toMatchObject({ state: "unreachable", receiptCount: null });
    expect(JSON.stringify(status)).not.toContain("127.0.0.1");
    expect(await readReceipted("org_1", ["evt_1"], streamed.env)).toEqual({ receiptedIds: [] });
  });

  it("does not follow a redirect, so the token never leaves for another address", async () => {
    const elsewhere = await service((_request, response) =>
      json(response, 200, { belegt: ["evt_1"] }),
    );
    const redirecting = await service((_request, response) => {
      response.writeHead(307, { location: `${elsewhere.env.AUDIT_LOG_WEBHOOK_URL}/belegt` });
      response.end();
    });
    expect(await readReceipted("org_1", ["evt_1"], redirecting.env)).toEqual({ receiptedIds: [] });
    expect(await readReceiptStatus(true, redirecting.env)).toMatchObject({ state: "unreachable" });
    expect(elsewhere.seen).toHaveLength(0);
  });
});

describe("readReceipted", () => {
  it("asks for the organization and the ids once each, and keeps only ids that were asked", async () => {
    const { env, seen } = await service((_request, response) =>
      json(response, 200, { belegt: ["evt_1", "evt_fremd"] }),
    );
    expect(await readReceipted("org_1", ["evt_1", "evt_1", "evt_2"], env)).toEqual({
      receiptedIds: ["evt_1"],
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ url: "/belege/belegt", method: "POST", authorization: TOKEN });
    expect(JSON.parse(seen[0]?.body ?? "")).toEqual({
      organisation: "org_1",
      ids: ["evt_1", "evt_2"],
    });
  });

  it("does not call the service for no ids, or when it is off, and survives a failure", async () => {
    const { env, seen } = await service((_request, response) => json(response, 503, {}));
    expect(await readReceipted("org_1", [], env)).toEqual({ receiptedIds: [] });
    expect(seen).toHaveLength(0);
    expect(await readReceipted("org_1", ["evt_1"], {})).toEqual({ receiptedIds: [] });
    expect(await readReceipted("org_1", ["evt_1"], env)).toEqual({ receiptedIds: [] });
  });
});

describe("openReceiptExport", () => {
  it("ends the stream with an error when the service goes silent, and lets a steady one finish", async () => {
    const stalling = await service((_request, response) => {
      response.writeHead(200, { "content-type": "application/x-ndjson" });
      response.write('{"a":1}\n'); // then nothing: the response stays open
    });
    const opened = (await openReceiptExport(
      new AbortController().signal,
      stalling.env,
      150,
    )) as Response;
    const reader = (opened.body as ReadableStream<Uint8Array>).getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('{"a":1}\n');
    await expect(reader.read()).rejects.toBeTruthy();

    const steady = await service(async (_request, response) => {
      response.writeHead(200, { "content-type": "application/x-ndjson" });
      for (let n = 0; n < 4; n++) {
        response.write(`{"n":${n}}\n`);
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
      response.end();
    });
    const whole = (await openReceiptExport(
      new AbortController().signal,
      steady.env,
      400,
    )) as Response;
    expect((await whole.text()).split("\n").filter(Boolean)).toHaveLength(4);
  });

  it("passes the stream on, and names why there is none", async () => {
    const ok = await service((_request, response) => {
      response.writeHead(200, { "content-type": "application/x-ndjson" });
      response.end('{"a":1}\n');
    });
    const opened = await openReceiptExport(new AbortController().signal, ok.env);
    expect(opened).toBeInstanceOf(Response);
    expect(await (opened as Response).text()).toBe('{"a":1}\n');
    expect(ok.seen[0]).toMatchObject({ url: "/belege/export", authorization: TOKEN });

    expect(await openReceiptExport(new AbortController().signal, {})).toBe("not_configured");
    const empty = await service((_request, response) => json(response, 409, {}));
    expect(await openReceiptExport(new AbortController().signal, empty.env)).toBe("empty");
    const bad = await service((_request, response) => json(response, 401, {}));
    expect(await openReceiptExport(new AbortController().signal, bad.env)).toBe("unreachable");
  });
});
