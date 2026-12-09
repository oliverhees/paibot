// PaiBot: receipts in the activity log. The whole file is ours.
import * as z from "zod";
import { downloadArtifactBytes } from "../../lib/pages/artifact-open";
import { recheckSessionOnUnauthorized, withSpaceHeaders } from "../../lib/query/rpc";

/** The anchor the export's header line carries, as `belege pruefen --anker` reads it. */
const ExportHeader = z.object({
  anchor: z.object({
    format: z.literal("pb-anker"),
    v: z.literal(1),
    seq: z.number().int().positive(),
    hash: z.string(),
    start: z.string(),
    keyId: z.string(),
    publicKey: z.string(),
  }),
});

/** The first line of an export holds its anchor. Throws when it does not. */
export function anchorOfExport(bytes: Uint8Array): string {
  const firstLine = new TextDecoder().decode(bytes.subarray(0, 8192)).split("\n", 1)[0] ?? "";
  return JSON.stringify(ExportHeader.parse(JSON.parse(firstLine)).anchor);
}

/**
 * Downloads the whole receipt chain and returns its anchor. A plain link cannot send a Space, so
 * the file is fetched with the header of the organization's own Space, like the log export.
 */
export async function downloadReceiptExport(spaceId: string): Promise<string> {
  const response = await fetch("/api/audit-receipts/export", {
    headers: withSpaceHeaders(undefined, spaceId),
    credentials: "include",
  });
  if (!response.ok) {
    recheckSessionOnUnauthorized(response.status);
    throw new Error(`Receipt export failed (${response.status})`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  const anchor = anchorOfExport(bytes);
  const name =
    /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ??
    "paibot-receipts.jsonl";
  downloadArtifactBytes(name, "application/x-ndjson", bytes);
  return anchor;
}
