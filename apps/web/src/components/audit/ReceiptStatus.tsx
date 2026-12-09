// PaiBot: receipts in the activity log. The whole file is ours.
import { Plural, Trans, useLingui } from "@lingui/react/macro";
import type { AuditReceiptStatus } from "@paibot/contracts";
import { Check } from "lucide-react";
import { Notice } from "../Notice";

export const RECEIPTS_DOC_URL = "https://paibot.de/docs/audit-receipts/";

function DocLink() {
  return (
    <a
      className="underline underline-offset-2"
      href={RECEIPTS_DOC_URL}
      target="_blank"
      rel="noreferrer"
    >
      <Trans>About receipts</Trans>
    </a>
  );
}

/** One line above the log: whether the receipt chain holds, in the colour of its verdict. */
export function ReceiptStatusBox({ status }: { status: AuditReceiptStatus }) {
  const { i18n } = useLingui();
  const receipt = status.problem?.receipt;
  const checked = status.checkedAt ? new Date(status.checkedAt).toLocaleString(i18n.locale) : null;
  if (status.state === "valid")
    return (
      <div data-testid="audit-receipt-status" data-state="valid">
        <Notice tone="success">
          <strong>
            <Trans>Receipt chain valid</Trans>
          </strong>
          {status.receiptCount === null ? null : (
            <span className="block text-muted-foreground">
              <Plural value={status.receiptCount} one="# receipt" other="# receipts" />
            </span>
          )}
          {checked ? (
            <span className="block text-muted-foreground">
              <Trans>checked {checked}</Trans>
            </span>
          ) : null}
          <span className="mt-1 block text-muted-foreground">
            <Trans>
              Without a saved anchor, missing receipts at the end of the chain, or a chain replaced
              as a whole, do not show. Keep the anchor away from the server.
            </Trans>
          </span>
        </Notice>
      </div>
    );
  if (status.state === "broken")
    return (
      <div data-testid="audit-receipt-status" data-state="broken">
        <Notice tone="error">
          <strong>
            {receipt ? (
              <Trans>Receipt chain broken at receipt {receipt}</Trans>
            ) : (
              <Trans>Receipt chain broken</Trans>
            )}
          </strong>{" "}
          <Trans>The receipts no longer match each other.</Trans> <DocLink />
        </Notice>
      </div>
    );
  return (
    <p
      data-testid="audit-receipt-status"
      data-state={status.state}
      className="rounded-lg border border-border px-3 py-2.5 text-body-sm text-muted-foreground"
    >
      {status.state === "not_configured" ? (
        <>
          <Trans>Receipts are not set up.</Trans> <DocLink />
        </>
      ) : status.state === "empty" ? (
        <Trans>No receipts yet.</Trans>
      ) : (
        <Trans>Receipts cannot be reached right now.</Trans>
      )}
    </p>
  );
}

/** The tick on an event that has a receipt. Events without one show nothing, not an alarm. */
export function ReceiptedMark() {
  const { t } = useLingui();
  return (
    <span
      role="img"
      data-testid="audit-receipted"
      aria-label={t`Receipted`}
      title={t`This event has a signed receipt in the receipt chain.`}
      className="inline-flex items-center gap-1 text-success"
    >
      <Check aria-hidden className="size-3.5" strokeWidth={2} />
      <span className="text-body-sm">
        <Trans>Receipted</Trans>
      </span>
    </span>
  );
}
