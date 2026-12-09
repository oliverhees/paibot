import { Trans, useLingui } from "@lingui/react/macro";
import type { AuditEvent } from "@paibot/contracts";
import { Button } from "@paibot/ui-web";
import { useInfiniteQuery, useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCopyText } from "../../lib/copy-text";
import { downloadArtifactBytes } from "../../lib/pages/artifact-open";
import { queryClient } from "../../lib/query/query";
import { recheckSessionOnUnauthorized, rpc, withSpaceHeaders } from "../../lib/query/rpc";
import { errorCode, errorText } from "../../lib/query/user-error";
import { Notice } from "../Notice";
import { SettingsPageHeader } from "../settings/SettingsPageHeader";
import { ReceiptedMark, ReceiptStatusBox } from "./ReceiptStatus";
// PaiBot: receipts in the activity log.
import { downloadReceiptExport } from "./receipt-export";

const PAGE_SIZE = 50;

/** Metadata keys that name what changed or what was decided. */
const IDENTIFYING_KEYS = [
  "connectorId",
  "connectionId",
  "provider",
  "serverId",
  "id",
  "botId",
  "name",
  "decision",
];

function detailLabels(event: AuditEvent): string[] {
  const target = [event.targetLabel, event.targetId, event.targetType].find(Boolean);
  const labels = [target, ...IDENTIFYING_KEYS.map((key) => event.metadata[key])].filter(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
  return [...new Set(labels)];
}

/**
 * A plain link cannot send a Space, so the export is fetched with the header of the organization's
 * own Space. The Space selected in the sidebar can belong to another organization.
 */
async function downloadExport(spaceId: string): Promise<void> {
  const response = await fetch("/api/audit-events/export", {
    headers: withSpaceHeaders(undefined, spaceId),
    credentials: "include",
  });
  if (!response.ok) {
    recheckSessionOnUnauthorized(response.status);
    throw new Error(`Export failed (${response.status})`);
  }
  const name =
    /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ??
    "paibot-audit-log.jsonl";
  downloadArtifactBytes(name, "application/x-ndjson", new Uint8Array(await response.arrayBuffer()));
}

/**
 * The organization's activity log, newest first, on its own page. The server decides whose events
 * it holds: everyone's for owners and admins, the reader's own for other members. `spaceId` is a
 * Space of that organization, which is how the server finds it.
 */
export function AuditLog({
  organizationId,
  spaceId,
  onBack,
}: {
  organizationId: string;
  spaceId: string;
  onBack: () => void;
}) {
  const { t, i18n } = useLingui();
  const log = useInfiniteQuery(
    {
      queryKey: ["audit-log", organizationId, spaceId],
      queryFn: ({ pageParam }) =>
        rpc.audit.events(
          { limit: PAGE_SIZE, ...(pageParam ? { cursor: pageParam } : {}) },
          { context: { spaceId } },
        ),
      // Events are not kept once the page closes, and a window coming back to focus asks again,
      // so a reader whose access was removed meanwhile stops seeing them.
      gcTime: 0,
      refetchOnWindowFocus: "always",
      initialPageParam: null as string | null,
      getNextPageParam: (page) => page.nextCursor,
    },
    queryClient,
  );
  // PaiBot: receipts in the activity log. The log never waits for them and never
  // fails because of them: without an answer it shows no verdict and no ticks.
  const receipts = useQuery(
    {
      queryKey: ["audit-receipt-status", organizationId, spaceId],
      queryFn: () => rpc.audit.receiptStatus(undefined, { context: { spaceId } }),
      gcTime: 0,
      refetchOnWindowFocus: "always",
      retry: false,
    },
    queryClient,
  );
  const checkable = receipts.data?.state === "valid" || receipts.data?.state === "broken";
  const loadedPages = log.data?.pages ?? [];
  const receipted = useQueries(
    {
      queries: loadedPages.map((page) => {
        const ids = page.events.map((event) => event.id);
        return {
          queryKey: ["audit-receipted", organizationId, spaceId, ids[0], ids.length],
          queryFn: () => rpc.audit.receipted({ eventIds: ids }, { context: { spaceId } }),
          enabled: checkable && ids.length > 0,
          gcTime: 0,
          refetchOnWindowFocus: "always" as const,
          retry: false,
        };
      }),
      combine: (results) => new Set(results.flatMap((result) => result.data?.receiptedIds ?? [])),
    },
    queryClient,
  );
  const [anchor, setAnchor] = useState<string | null>(null);
  const [anchorCopied, copyAnchor] = useCopyText();
  const receiptExport = useMutation(
    {
      mutationFn: () => downloadReceiptExport(spaceId),
      onSuccess: setAnchor,
    },
    queryClient,
  );
  const download = useMutation(
    {
      mutationFn: () => downloadExport(spaceId),
      // A refused export may mean access was removed: reading the log again sends that reader back.
      onError: () => void log.refetch(),
    },
    queryClient,
  );
  // Not allowed, or no longer a member of the Space the log is read through.
  const code = errorCode(log.error);
  const refused = code === "FORBIDDEN" || code === "UNAUTHORIZED";
  // A reader the server no longer lets in, on the first read or on a later page, sees no log.
  useEffect(() => {
    if (refused) onBack();
  }, [refused, onBack]);
  const events = refused ? [] : (log.data?.pages.flatMap((page) => page.events) ?? []);
  const nextCursor = refused ? null : (log.data?.pages.at(-1)?.nextCursor ?? null);
  return (
    <section data-testid="audit-log" className="space-y-4">
      <SettingsPageHeader
        title={t`Activity log`}
        onBack={onBack}
        trailing={
          <Button
            variant="outline"
            disabled={download.isPending || !log.data || log.isError || refused}
            onClick={() => download.mutate()}
          >
            <Trans>Export</Trans>
          </Button>
        }
      />
      {receipts.data && !refused ? <ReceiptStatusBox status={receipts.data} /> : null}
      {receipts.data?.canExport && !refused ? (
        <div className="space-y-3">
          <Button
            variant="outline"
            disabled={receiptExport.isPending}
            onClick={() => receiptExport.mutate()}
          >
            <Trans>Export receipts</Trans>
          </Button>
          {receiptExport.isError ? (
            <Notice tone="error">
              {errorText(receiptExport.error, t`Could not export the receipts.`)}
            </Notice>
          ) : null}
          {anchor ? (
            <div
              data-testid="audit-receipt-anchor"
              className="space-y-2 rounded-lg border border-border px-3 py-2.5"
            >
              <p className="text-body-sm">
                <Trans>
                  Keep this anchor away from the server, for example in a password manager. Only
                  with it can you tell later that receipts at the end of the chain are missing.
                </Trans>
              </p>
              <code className="block break-all rounded-md bg-muted px-2 py-1.5 text-body-sm">
                {anchor}
              </code>
              <Button variant="outline" onClick={() => void copyAnchor(anchor)}>
                {anchorCopied ? <Trans>Copied</Trans> : <Trans>Copy anchor</Trans>}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {log.isError && !refused ? (
        <p role="alert" className="text-body-sm text-destructive">
          {errorText(log.error, t`Could not load the log.`)}
        </p>
      ) : null}
      {download.isError ? (
        <p role="alert" className="text-body-sm text-destructive">
          {errorText(download.error, t`Could not export the log.`)}
        </p>
      ) : null}
      {events.length > 0 ? (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {events.map((event) => (
            <li key={event.id} className="px-4 py-3 text-body">
              <div className="flex flex-wrap justify-between gap-x-4">
                <span className="min-w-0 break-words">{event.action}</span>
                <span className="flex items-center gap-x-3">
                  {receipted.has(event.id) ? <ReceiptedMark /> : null}
                  {event.outcome === "success" ? null : (
                    <span className="text-muted-foreground">{event.outcome}</span>
                  )}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 text-body-sm text-muted-foreground">
                <span className="flex min-w-0 flex-wrap gap-x-3 break-words">
                  <span>{[event.actorLabel, event.actorId, event.actorType].find(Boolean)}</span>
                  {detailLabels(event).map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </span>
                <time dateTime={event.createdAt}>
                  {new Date(event.createdAt).toLocaleString(i18n.locale)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {nextCursor ? (
        <Button
          variant="outline"
          disabled={log.isFetchingNextPage}
          onClick={() => void log.fetchNextPage()}
        >
          <Trans>Load more</Trans>
        </Button>
      ) : null}
    </section>
  );
}
