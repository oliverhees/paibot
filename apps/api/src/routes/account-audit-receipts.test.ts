import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createRouterClient } from "@orpc/server";
import type { Actor } from "@paibot/contracts";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountAuditReceiptsExportRoute } from "../account/audit-receipts-export.js";
import type { RouterDeps } from "../router.js";
import { createRouter } from "../router.js";

const record = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@paibot/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@paibot/db")>()),
  recordAuditEvent: record,
}));

const TOKEN = "Bearer geheim-geheim-geheim-geheim-geheim";
const actorOf = (userId: string): Actor => ({
  spaceId: "space-1",
  userId,
  email: `${userId}@paibot.test`,
  isDeploymentOwner: false,
});
/** `operator` is on the installation's admin list; `admin` is an organization admin only. */
const users: Record<string, { role: string; email: string }> = {
  operator: { role: "owner", email: "operator@paibot.test" },
  admin: { role: "admin", email: "admin@paibot.test" },
  member: { role: "member", email: "member@paibot.test" },
  guest: { role: "guest", email: "guest@paibot.test" },
};

const events = [
  { id: "evt_own", organizationId: "org_1", actorId: "member" },
  { id: "evt_other", organizationId: "org_1", actorId: "admin" },
  { id: "evt_elsewhere", organizationId: "org_2", actorId: "member" },
];

function prisma() {
  return {
    space: { findUnique: async () => null },
    member: {
      findFirst: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const user = users[where.userId];
        return user && user.role !== "guest" ? { organizationId: "org_1", role: user.role } : null;
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        email: users[where.id]?.email ?? "",
        emailVerified: true,
      })),
    },
    auditEvent: {
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { id: { in: string[] }; organizationId: string; actorId?: string };
        }) =>
          events
            .filter(
              (event) =>
                where.id.in.includes(event.id) &&
                event.organizationId === where.organizationId &&
                (!where.actorId || event.actorId === where.actorId),
            )
            .map(({ id }) => ({ id })),
      ),
    },
  };
}

/** The receipt service: every id in `have` has a receipt of org_1; the rest do not. */
async function receiptService(options: { exportBody?: string; status?: number } = {}) {
  const asked: { organisation: string; ids: string[] }[] = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      if (request.headers.authorization !== TOKEN) {
        response.writeHead(401).end();
        return;
      }
      if (request.url === "/belege/status") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(
          JSON.stringify({ zustand: "gueltig", anzahl: 9, geprueftAm: "2026-12-08T10:00:00.000Z" }),
        );
      } else if (request.url === "/belege/belegt") {
        const input = JSON.parse(body) as { organisation: string; ids: string[] };
        asked.push(input);
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ belegt: input.ids }));
      } else if (request.url === "/belege/export") {
        response.writeHead(options.status ?? 200, { "content-type": "application/x-ndjson" });
        response.end(options.exportBody ?? '{"format":"pb-belege-audit"}\n');
      } else response.writeHead(404).end();
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    asked,
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/belege`,
    close: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, "close");
    },
  };
}

const env = { adminEmails: ["operator@paibot.test"] };
function client(userId: string, db = prisma()) {
  return createRouterClient(createRouter({ prisma: db, env } as unknown as RouterDeps), {
    context: { actor: actorOf(userId) },
  });
}

let closers: (() => Promise<void>)[] = [];
beforeEach(() => record.mockClear());
afterEach(async () => {
  vi.unstubAllEnvs();
  for (const close of closers.splice(0)) await close();
});
async function withService(options?: Parameters<typeof receiptService>[0]) {
  const service = await receiptService(options);
  closers.push(service.close);
  vi.stubEnv("AUDIT_LOG_WEBHOOK_URL", service.url);
  vi.stubEnv("AUDIT_LOG_WEBHOOK_AUTHORIZATION", TOKEN);
  return service;
}

describe("audit.receiptStatus", () => {
  it("shows the status to everyone who may read the log, and the export only to the operator", async () => {
    await withService();
    expect(await client("operator").audit.receiptStatus()).toMatchObject({
      state: "valid",
      receiptCount: 9,
      canExport: true,
    });
    // Other readers get the state alone: the chain spans every organization of the installation.
    for (const user of ["admin", "member"])
      expect(await client(user).audit.receiptStatus()).toEqual({
        state: "valid",
        receiptCount: null,
        checkedAt: "2026-12-08T10:00:00.000Z",
        problem: null,
        canExport: false,
      });
  });

  it("rejects unknown fields in the lookup instead of dropping them", async () => {
    await withService();
    await expect(
      client("member").audit.receipted({
        eventIds: ["evt_1"],
        organizationId: "org_other",
      } as never),
    ).rejects.toBeTruthy();
  });

  it("refuses someone who may not read the log", async () => {
    await withService();
    await expect(client("guest").audit.receiptStatus()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("says not configured without forwarding, and unreachable when the service is down", async () => {
    expect(await client("admin").audit.receiptStatus()).toMatchObject({ state: "not_configured" });
    vi.stubEnv("AUDIT_LOG_WEBHOOK_URL", "http://127.0.0.1:9/belege");
    expect(await client("admin").audit.receiptStatus()).toMatchObject({ state: "unreachable" });
  });
});

describe("audit.receipted", () => {
  it("asks only about events the reader may see in the log, of their own organization", async () => {
    const service = await withService();
    const ids = ["evt_own", "evt_other", "evt_elsewhere", "evt_unknown"];
    expect((await client("admin").audit.receipted({ eventIds: ids })).receiptedIds.sort()).toEqual([
      "evt_other",
      "evt_own",
    ]);
    expect(await client("member").audit.receipted({ eventIds: ids })).toEqual({
      receiptedIds: ["evt_own"],
    });
    expect(service.asked.map((call) => call.organisation)).toEqual(["org_1", "org_1"]);
    expect(service.asked.flatMap((call) => call.ids)).not.toContain("evt_elsewhere");
  });

  it("refuses someone who may not read the log, and more than 500 ids", async () => {
    await withService();
    await expect(client("guest").audit.receipted({ eventIds: ["evt_own"] })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      client("admin").audit.receipted({
        eventIds: Array.from({ length: 501 }, (_, n) => `evt_${n}`),
      }),
    ).rejects.toBeTruthy();
  });

  it("returns nothing, not an error, when receipts are off", async () => {
    expect(await client("admin").audit.receipted({ eventIds: ["evt_own"] })).toEqual({
      receiptedIds: [],
    });
  });
});

describe("GET /api/audit-receipts/export", () => {
  function app() {
    const hono = new Hono();
    mountAuditReceiptsExportRoute(hono, {
      prisma: prisma() as never,
      sessionActor: async (request) => {
        const user = request.headers.get("x-test-user");
        return user ? actorOf(user) : null;
      },
      env: { ...env } as never,
    });
    return hono;
  }
  const get = (user?: string, headers: Record<string, string> = {}) =>
    app().request("/api/audit-receipts/export", {
      headers: { ...(user ? { "x-test-user": user } : {}), ...headers },
    });

  it("sends the operator the chain as a file and records the export", async () => {
    await withService({ exportBody: '{"format":"pb-belege-audit"}\n{"seq":1}\n' });
    const response = await get("operator");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/x-ndjson");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="paibot-receipts-\d{4}-\d{2}-\d{2}\.jsonl"$/,
    );
    expect(await response.text()).toBe('{"format":"pb-belege-audit"}\n{"seq":1}\n');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "audit_receipts.exported", organizationId: "org_1" }),
    );
  });

  it("refuses an organization admin who is not the operator, a member, a guest and a stranger", async () => {
    await withService();
    expect((await get("admin")).status).toBe(403);
    expect((await get("member")).status).toBe(403);
    expect((await get("guest")).status).toBe(403);
    expect((await get()).status).toBe(401);
    expect(record).not.toHaveBeenCalled();
  });

  it("refuses a page on another site that starts the download with the browser's cookies", async () => {
    await withService();
    const response = await get("operator", {
      cookie: "better-auth.session_token=x",
      "sec-fetch-site": "cross-site",
    });
    expect(response.status).toBe(403);
  });

  it("answers plainly when receipts are off, empty or unreachable, without address or token", async () => {
    expect((await get("operator")).status).toBe(404);
    const empty = await withService({ status: 409 });
    expect((await get("operator")).status).toBe(409);
    await empty.close();
    closers = [];
    vi.stubEnv("AUDIT_LOG_WEBHOOK_URL", "http://127.0.0.1:9/belege");
    const down = await get("operator");
    expect(down.status).toBe(502);
    const text = await down.text();
    expect(text).not.toMatch(/127\.0\.0\.1|geheim/);
  });
});
