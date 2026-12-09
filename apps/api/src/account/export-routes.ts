import type { Auth } from "@paibot/auth";
import type { Actor } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import type { Hono } from "hono";
import type { isTrustedOrigin } from "../auth/trusted-origins.js";
import { mountBotsExportRoute } from "../bots/bot-export.js";
import type { RouterDeps } from "../router.js";
import type { AccountExportStores } from "./account-export.js";
import { mountAccountExportRoute } from "./account-export.js";
import { mountAuditExportRoute } from "./audit-export.js";
// PaiBot: receipts in the activity log.
import { mountAuditReceiptsExportRoute } from "./audit-receipts-export.js";

/** The downloads: a whole account, an organization's audit log, and a Space's chosen bots. */
export function mountExportRoutes(
  app: Hono,
  deps: AccountExportStores & {
    prisma: PrismaClient;
    auth: Pick<
      Auth,
      | "readAccountExportToken"
      | "spendAccountExportToken"
      | "issueBotsExportToken"
      | "consumeBotsExportToken"
    >;
    sessionActor: (request: Request) => Promise<Actor | null>;
    // PaiBot: `adminEmails` for the receipt export.
    env: Parameters<typeof isTrustedOrigin>[1] & Pick<RouterDeps["env"], "adminEmails">;
  },
): void {
  mountAccountExportRoute(app, deps);
  mountAuditExportRoute(app, deps);
  // PaiBot: receipts in the activity log.
  mountAuditReceiptsExportRoute(app, deps);
  mountBotsExportRoute(app, deps);
}
