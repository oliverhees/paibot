import { useLingui } from "@lingui/react/macro";
import { PageIcon } from "@paibot/chat-ui/web";
import type { PageSectionAnchor, PageState } from "@paibot/contracts";
import { PAGE_TITLE_MAX_LENGTH } from "@paibot/contracts";
import { Button } from "@paibot/ui-web";
import { Maximize2, Pencil, X } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { ResizableSidePanel } from "../../pages/shell/resizable-side-panel";
import { Notice } from "../Notice";
import { DownloadPdfButton } from "./DownloadPdfButton";
import { PageDrawing, usePageDrawing } from "./PageDrawing";
import "./page-panel.css";

const CONTROL = "rounded-full text-foreground/90 hover:bg-foreground/[0.06]";

/**
 * A page beside the chat, in the panel the chat already uses for a bot or a routine: close and
 * the title on the left, Download PDF, sharing and Open full screen on the right, the page under
 * them. The chat keeps its own composer, so it stays usable while the page is open. Printed, only
 * the page reaches the paper, at its full height.
 */
export function PagePanel({
  open,
  onClose,
  onFullScreen,
  title,
  document,
  onRename,
  titleError = null,
  share,
  onReply,
  onAsk,
  onSections,
  onSaveState,
  notice = null,
}: {
  open: boolean;
  onClose: () => void;
  /** Moves the open page onto the full-screen surface. */
  onFullScreen: () => void;
  title: string;
  document: string | null;
  /** Absent while a rename is being saved. */
  onRename?: (title: string) => void;
  titleError?: string | null;
  share: ReactNode;
  /** Takes a page's reply text into the chat's composer. */
  onReply?: (text: unknown) => void;
  /** Sends a page's question to its bot and resolves with the answer. */
  onAsk?: (text: string) => Promise<string | null>;
  onSections?: (sections: PageSectionAnchor[]) => void;
  onSaveState?: (values: PageState) => void;
  /** Said in place of the page when it could not be opened. */
  notice?: ReactNode;
}) {
  const { t } = useLingui();
  const drawing = usePageDrawing(document, notice === null);
  return (
    <ResizableSidePanel open={open} panel="page" testId="artifact-panel" onEscape={onClose}>
      {open ? (
        <div
          data-testid="page-panel"
          data-page-print
          data-page-panel-print
          className="flex h-full min-h-0 w-full flex-col bg-card"
        >
          <div className="flex shrink-0 items-center gap-1 px-2 py-1.5 print:hidden">
            <Button variant="ghost" size="icon" aria-label={t`Close page`} onClick={onClose}>
              <X className="size-4.5" strokeWidth={1.75} />
            </Button>
            <div className="flex min-w-0 flex-1 flex-col">
              <PanelTitle title={title} onRename={onRename} />
              {titleError ? (
                <Notice tone="error" className="mt-1">
                  {titleError}
                </Notice>
              ) : null}
            </div>
            {drawing.drawn && !drawing.stalled && notice === null ? (
              <DownloadPdfButton
                className={`${CONTROL} shrink-0`}
                iconClassName="size-4.5"
                labelClassName="sr-only"
              />
            ) : null}
            {share}
            <Button
              variant="ghost"
              size="icon"
              className={CONTROL}
              aria-label={t`Open full screen`}
              onClick={onFullScreen}
            >
              <Maximize2 className="size-4" strokeWidth={1.75} />
            </Button>
          </div>
          <section
            aria-label={title || undefined}
            className="relative min-h-0 flex-1 print:static print:overflow-visible"
          >
            {notice ?? (
              <PageDrawing
                drawing={drawing}
                title={title}
                onReply={onReply}
                onAsk={onAsk}
                onSections={onSections}
                onSaveState={onSaveState}
                onClose={onClose}
              />
            )}
          </section>
        </div>
      ) : null}
    </ResizableSidePanel>
  );
}

/** The page's name in the panel's header; a click turns it into a field that renames it. */
function PanelTitle({ title, onRename }: { title: string; onRename?: (title: string) => void }) {
  const { t } = useLingui();
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const next = draft?.trim() ?? "";
    setDraft(null);
    if (next !== "" && next !== title) onRename?.(next);
  }

  if (draft !== null) {
    return (
      <div className="flex min-w-0 items-center gap-2 text-body font-medium text-foreground">
        <PageIcon className="h-4 w-3.5 shrink-0" />
        <input
          // biome-ignore lint/a11y/noAutofocus: the field appears because the title was clicked.
          autoFocus
          aria-label={t`Page title`}
          value={draft}
          maxLength={PAGE_TITLE_MAX_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
              if (event.key === "Escape") event.stopPropagation();
              return;
            }
            if (event.key === "Enter") commit();
            if (event.key === "Escape") {
              event.stopPropagation();
              setDraft(null);
            }
          }}
          className="min-w-0 flex-1 bg-transparent outline-none"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={!onRename}
      onClick={() => setDraft(title)}
      title={onRename ? t`Rename` : undefined}
      className="group/title flex min-w-0 items-center gap-2 rounded-sm text-left text-body font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
    >
      <PageIcon className="h-4 w-3.5 shrink-0" />
      <span className="truncate">{title}</span>
      {onRename ? (
        <Pencil
          aria-hidden="true"
          className="size-3.5 shrink-0 text-foreground/50 opacity-0 transition-opacity group-hover/title:opacity-100 group-focus-visible/title:opacity-100 pointer-coarse:opacity-100"
          strokeWidth={1.8}
        />
      ) : null}
    </button>
  );
}
