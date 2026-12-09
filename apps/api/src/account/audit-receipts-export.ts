// PaiBot: receipts in the activity log. The whole file is ours.
import type { Actor } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import { auditLogAccess, recordAuditEvent } from "@paibot/db";
import type { Hono } from "hono";
import { isAdmin } from "../auth/admins.js";
import type { isTrustedOrigin } from "../auth/trusted-origins.js";
import { cookieAuthenticated, crossSiteCookieGet } from "../http/rpc-route.js";
import type { RouterDeps } from "../router.js";
import { openReceiptExport } from "./audit-receipts.js";

/**
 * `GET /api/audit-receipts/export`: the whole receipt chain as JSON Lines, header line with the
 * anchor first. Only the operator of the installation (an address in `PAIBOT_ADMIN_EMAILS`) may
 * read it, because the chain holds the ids of every organization. The body is the receipt
 * service's own stream, passed on as it comes.
 */
export function mountAuditReceiptsExportRoute(
  app: Hono,
  deps: {
    prisma: PrismaClient;
    sessionActor: (request: Request) => Promise<Actor | null>;
    env: Parameters<typeof isTrustedOrigin>[1] & Pick<RouterDeps["env"], "adminEmails">;
  },
): void {
  app.get("/api/audit-receipts/export", async (c) => {
    const headers = { "cache-control": "no-store" };
    // Same guard as the audit log export: a page on another site must not start this download.
    if (
      crossSiteCookieGet(c.req.raw, deps.env) ||
      (cookieAuthenticated(c.req.raw) && !c.req.raw.headers.get("x-paibot-space-id")?.trim())
    ) {
      return c.text("Forbidden", 403, headers);
    }
    const actor = await deps.sessionActor(c.req.raw);
    if (!actor) return c.text("Unauthorized", 401, headers);
    const access = await auditLogAccess(deps.prisma, actor);
    if (!access || !(await isAdmin(deps, actor.userId))) return c.text("Forbidden", 403, headers);
    const upstream = await openReceiptExport(c.req.raw.signal);
    if (upstream === "not_configured") return c.text("Receipts are not set up", 404, headers);
    if (upstream === "empty") return c.text("There are no receipts yet", 409, headers);
    if (upstream === "unreachable") return c.text("Receipt service not reachable", 502, headers);
    await recordAuditEvent({
      action: "audit_receipts.exported",
      actor: { type: "user", id: actor.userId },
      organizationId: access.organizationId,
    });
    return new Response(upstream.body, {
      headers: {
        ...headers,
        "content-type": "application/x-ndjson",
        "content-disposition": `attachment; filename="paibot-receipts-${new Date().toISOString().slice(0, 10)}.jsonl"`,
      },
    });
  });
}
