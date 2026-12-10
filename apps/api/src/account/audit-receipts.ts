// PaiBot: receipts in the activity log. The whole file is ours.
import type { AuditReceipted, AuditReceiptStatus } from "@paibot/contracts";
import { AUDIT_RECEIPT_LOOKUP_MAX } from "@paibot/contracts";
import type { PrismaClient } from "@paibot/db";
import { runAsSystem } from "@paibot/db";
import { getLogger } from "@paibot/logging";
import * as z from "zod";

/** The receipt service answers from its own database; a slow answer is no answer. */
const TIMEOUT_MS = 5_000;
/** Status and lookup answers are a few hundred bytes; 1 MB is far above any honest answer. */
const MAX_ANSWER_BYTES = 1024 * 1024;
/**
 * The longest silence tolerated inside the export stream. The service reads the chain in pages of
 * 1000 receipts, each a few milliseconds of database work; half a minute without a byte means it
 * is stuck, and holding the operator's download and a database connection open helps nobody.
 */
const EXPORT_IDLE_MS = 30_000;

const ServiceStatus = z.object({
  zustand: z.enum(["leer", "gueltig", "ungueltig"]),
  anzahl: z.number().int().nonnegative(),
  geprueftAm: z.string(),
  problem: z
    .object({ art: z.string().max(64), seq: z.number().int().positive().optional() })
    .optional(),
});
const ServiceLookup = z.object({ belegt: z.array(z.string()) });

/**
 * Where the receipt service is, taken from the audit forwarder's own settings: the forwarder
 * posts to `<url>`, the reads sit below it. No second address to keep in step. `undefined` when
 * forwarding is off or the address is not one the forwarder would use.
 */
export function receiptService(
  env: Record<string, string | undefined> = process.env,
): { url: URL; authorization: string | undefined } | undefined {
  const raw = env.AUDIT_LOG_WEBHOOK_URL?.trim();
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) return undefined;
  url.search = "";
  url.hash = "";
  url.pathname = url.pathname.replace(/\/+$/, "");
  return { url, authorization: env.AUDIT_LOG_WEBHOOK_AUTHORIZATION?.trim() || undefined };
}

function endpoint(service: NonNullable<ReturnType<typeof receiptService>>, name: string): URL {
  const url = new URL(service.url);
  url.pathname = `${url.pathname}/${name}`;
  return url;
}

/**
 * One call to the receipt service. Redirects are refused, so the token never follows one to
 * another address. A failure is logged by its kind only: its text can name the address.
 */
async function call(
  service: NonNullable<ReturnType<typeof receiptService>>,
  name: string,
  init: { method: "GET" | "POST"; body?: unknown; signal?: AbortSignal } = { method: "GET" },
): Promise<Response> {
  const response = await fetch(endpoint(service, name), {
    method: init.method,
    redirect: "error",
    headers: {
      ...(service.authorization ? { authorization: service.authorization } : {}),
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`receipt service answered ${response.status}`);
  }
  return response;
}

/** Reads a JSON answer, refusing one larger than the limit before it is held in memory. */
async function readLimitedJson(response: Response): Promise<unknown> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_ANSWER_BYTES) {
    await response.body?.cancel();
    throw new Error("receipt service answer too large");
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_ANSWER_BYTES) {
      await reader.cancel();
      throw new Error("receipt service answer too large");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function unavailable(error: unknown): void {
  getLogger().warn("audit.receipts.unreachable", {
    "error.kind": error instanceof Error ? error.name : "unknown",
    "error.detail": error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, "<url>") : "",
  });
}

/**
 * The chain's verdict for the log page. Never throws: a failure is a state, not a 500. The chain
 * spans every organization of the installation, so its size and the place of a break go to the
 * operator only (`canExport`); other readers get the state alone.
 */
export async function readReceiptStatus(
  canExport: boolean,
  env?: Record<string, string | undefined>,
): Promise<AuditReceiptStatus> {
  const base = { receiptCount: null, checkedAt: null, problem: null, canExport } as const;
  const service = receiptService(env);
  if (!service) return { ...base, state: "not_configured", canExport: false };
  try {
    const status = ServiceStatus.parse(await readLimitedJson(await call(service, "status")));
    return {
      state: { leer: "empty", gueltig: "valid", ungueltig: "broken" }[status.zustand] as
        | "empty"
        | "valid"
        | "broken",
      receiptCount: canExport ? status.anzahl : null,
      checkedAt: status.geprueftAm,
      problem:
        canExport && status.problem
          ? { kind: status.problem.art, receipt: status.problem.seq ?? null }
          : null,
      canExport,
    };
  } catch (error) {
    unavailable(error);
    return { ...base, state: "unreachable" };
  }
}

/** Which of `eventIds` have a receipt of `organizationId`. Empty when the service is off or down. */
export async function readReceipted(
  organizationId: string,
  eventIds: readonly string[],
  env?: Record<string, string | undefined>,
): Promise<AuditReceipted> {
  const service = receiptService(env);
  const ids = [...new Set(eventIds)].slice(0, AUDIT_RECEIPT_LOOKUP_MAX);
  if (!service || ids.length === 0) return { receiptedIds: [] };
  try {
    const body = { organisation: organizationId, ids };
    const answer = ServiceLookup.parse(
      await readLimitedJson(await call(service, "belegt", { method: "POST", body })),
    );
    // Only ids that were asked for: whatever else the service returned is dropped.
    const asked = new Set(ids);
    return { receiptedIds: answer.belegt.filter((id) => asked.has(id)) };
  } catch (error) {
    unavailable(error);
    return { receiptedIds: [] };
  }
}

/**
 * Which of `eventIds` have a receipt, asked only for events this reader may see in the log: a
 * member's own, everyone's for admins.
 */
export async function readVisibleReceipted(
  prisma: Pick<PrismaClient, "auditEvent">,
  access: { organizationId: string; actorId: string | null },
  eventIds: readonly string[],
): Promise<AuditReceipted> {
  const visible = await runAsSystem("read the organization's audit log", () =>
    prisma.auditEvent.findMany({
      where: {
        id: { in: [...eventIds] },
        organizationId: access.organizationId,
        ...(access.actorId ? { actorId: access.actorId } : {}),
      },
      select: { id: true },
    }),
  );
  return readReceipted(
    access.organizationId,
    visible.map((event) => event.id),
  );
}

/** The service's export, to be passed on as it streams, or why there is none. */
export async function openReceiptExport(
  signal: AbortSignal,
  env?: Record<string, string | undefined>,
  idleMs = EXPORT_IDLE_MS,
): Promise<Response | "not_configured" | "unreachable" | "empty"> {
  const service = receiptService(env);
  if (!service) return "not_configured";
  // The export is long; the deadline covers only the wait for the first answer.
  const deadline = new AbortController();
  const idle = new AbortController();
  const timer = setTimeout(() => deadline.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(endpoint(service, "export"), {
      redirect: "error",
      headers: service.authorization ? { authorization: service.authorization } : {},
      signal: AbortSignal.any([signal, deadline.signal, idle.signal]),
    });
    clearTimeout(timer);
    if (response.status === 409) {
      await response.body?.cancel();
      return "empty";
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error(`receipt service answered ${response.status}`);
    }
    return new Response(
      idleGuard(response.body, idleMs, () => idle.abort()),
      response,
    );
  } catch (error) {
    clearTimeout(timer);
    unavailable(error);
    return "unreachable";
  }
}

/**
 * Passes the stream on and ends it with an error when the service stays silent for `ms`. The
 * wait is timed only while the consumer asks for data, so a slow download does not trip it.
 */
function idleGuard(
  body: ReadableStream<Uint8Array>,
  ms: number,
  abort: () => void,
): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const timer = setTimeout(abort, ms);
      try {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      } finally {
        clearTimeout(timer);
      }
    },
    cancel: (reason) => reader.cancel(reason),
  });
}
