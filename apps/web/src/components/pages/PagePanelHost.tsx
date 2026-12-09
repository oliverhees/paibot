import { useLingui } from "@lingui/react/macro";
import type { PageVisibility } from "@paibot/contracts";
import { pageReviewPath } from "@paibot/contracts";
import { Button } from "@paibot/ui-web";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { usePageStateSaver } from "../../lib/pages/page-state";
import {
  askPageBot,
  PAGE_PARAM,
  pageAskChat,
  usePageDocument,
  usePageSession,
  useReviewedPageContent,
} from "../../lib/pages/pages";
import { useSave, useSpaceQueries } from "../../lib/query/query";
import { useSpaceRpc } from "../../lib/query/space-rpc";
import { errorCode } from "../../lib/query/user-error";
import { PageNotice } from "./PageNotice";
import { PagePanel } from "./PagePanel";
import { PagePeople } from "./PagePeople";
import { usePageFullScreen } from "./page-surface";
import { SharePopover } from "./SharePopover";

/**
 * The page named in the URL, beside the chat instead of over it. It reads the same `?page=` the
 * full-screen host reads, so every way of opening a page (its card, the pages list, a link chip)
 * works unchanged. The chat keeps its own composer, so the page's reply buttons fill the chat's
 * input where the full-screen page docks that input over itself.
 */
export function PagePanelHost() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageId = searchParams.get(PAGE_PARAM);
  const session = usePageSession();
  const { setFull } = usePageFullScreen();
  // The page stays drawn while the panel slides shut, so a closing page keeps its id. A different
  // page is a new opening: its Share popover starts closed.
  const [view, setView] = useState({ pageId, shownId: pageId, shareOpen: false });
  if (view.pageId !== pageId) {
    setView({ pageId, shownId: pageId ?? view.shownId, shareOpen: false });
  }
  const shownId = view.shownId ?? "";
  const open = pageId !== null;
  const queries = useSpaceQueries();
  const queryClient = useQueryClient();
  const rpc = useSpaceRpc();
  const page = useQuery({
    ...queries.pages.get.queryOptions({ input: { pageId: shownId } }),
    enabled: open,
  });
  const data = page.data;
  const savedState = open ? data?.readerState : undefined;
  const content = useReviewedPageContent(shownId, data);
  // Questions still waiting end when the page closes.
  const asking = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    asking.current = controller;
    return () => controller.abort();
  }, [pageId]);
  const askChat = open && data?.abilities.includes("ask") === true && pageAskChat(data) !== null;
  const viewer = usePageDocument(content, "card", true, 0, false, undefined, savedState, askChat);
  const link = useQuery({
    ...queries.pages.get.queryOptions({ input: { pageId: shownId, link: true } }),
    enabled: open && view.shareOpen,
  });

  function setShareOpen(shareOpen: boolean) {
    setView((current) => ({ ...current, shareOpen }));
  }

  function close() {
    session?.askShare(null);
    setShareOpen(false);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete(PAGE_PARAM);
      return next;
    });
  }

  // A page that is gone or not yours says so, rather than closing under the user.
  const failed = page.isError && data === undefined;
  const code = errorCode(page.error);
  const gone = failed && (code === "NOT_FOUND" || code === "FORBIDDEN");

  // This partial key matches all reads for the page, including the share popover's link input.
  const reads = [
    queries.pages.get.queryKey({ input: { pageId: shownId } }),
    queries.pages.list.key(),
  ];
  const reconcile = () => {
    void queryClient.invalidateQueries({ queryKey: reads[0] });
  };
  const rename = useSave({
    save: (title: string, rpc) => rpc.pages.rename({ pageId: shownId, title }),
    stale: reads,
    onFailed: reconcile,
  });
  const readerState = usePageStateSaver(
    shownId,
    queries.pages.get.queryKey({ input: { pageId: shownId } }),
  );
  const visibility = useSave({
    save: (visibility: PageVisibility, rpc) =>
      rpc.pages.setVisibility({ pageId: shownId, visibility }),
    stale: [...reads, queries.pageReviews.grants.key()],
    onFailed: reconcile,
  });
  // A failed change may have been saved with only its answer lost: until the page is read again,
  // who can view it is unknown, and either choice is sent, so the link can always be turned off.
  const shownVisibility =
    visibility.error && (page.isError || page.isFetching) ? null : (data?.visibility ?? null);

  // Share asked for with this page opens once it has loaded; any other request is dropped.
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded && pageId && session?.takeShare(pageId)) setShareOpen(true);
  }, [loaded, pageId, session]);
  // The chat's composer stays in the chat, but its message still answers the open page's card.
  const dockPage = open && data ? { id: data.id, title: data.title } : null;
  useEffect(() => {
    session?.dock.set({ page: dockPage });
    return () => session?.dock.set({ page: null });
  }, [session, dockPage?.id, dockPage?.title]);

  return (
    <PagePanel
      open={open}
      onClose={close}
      onFullScreen={() => setFull(true)}
      title={data?.title ?? ""}
      document={viewer.document}
      notice={
        gone ? (
          <PageNotice
            title={t`This page isn't available`}
            detail={t`It may have been deleted, or it belongs to someone else.`}
            onClose={close}
          />
        ) : failed || viewer.failed ? (
          <PageNotice
            title={t`This page couldn't load`}
            detail={t`Check your connection and try again.`}
            onRetry={() => {
              if (failed) void page.refetch();
              if (viewer.failed) viewer.retry();
            }}
            onClose={close}
          />
        ) : null
      }
      titleError={
        rename.error
          ? t`Could not rename this page. Try again.`
          : readerState.failed
            ? t`Your changes aren't saved. Check your connection.`
            : null
      }
      onRename={
        rename.pending || !data
          ? undefined
          : (title) => {
              if (pageId) rename.run(title);
            }
      }
      onReply={session?.offerReply}
      onAsk={
        data && askChat ? (text) => askPageBot(rpc, data, text, asking.current?.signal) : undefined
      }
      onSaveState={savedState ? readerState.save : undefined}
      share={
        data ? (
          <>
            <SharePopover
              title={data.title}
              owner={data.owner}
              visibility={shownVisibility}
              shareUrl={
                !link.isError && link.data?.visibility === shownVisibility
                  ? (link.data?.shareUrl ?? null)
                  : null
              }
              open={view.shareOpen}
              onOpenChange={setShareOpen}
              people={
                view.shareOpen ? (
                  <PagePeople
                    pageId={shownId}
                    url={
                      link.data?.visibility === "people" && !link.isError
                        ? link.data.shareUrl
                        : null
                    }
                  />
                ) : null
              }
              pending={visibility.pending}
              error={
                visibility.error ? t`Could not change who can view this page. Try again.` : null
              }
              onVisibilityChange={(next) => {
                if (pageId && next !== shownVisibility && !visibility.pending) {
                  visibility.run(next);
                }
              }}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={t`Review page`}
              onClick={() => {
                void navigate(pageReviewPath(shownId), { state: { returnToPrevious: true } });
              }}
            >
              <MessageSquare />
            </Button>
          </>
        ) : null
      }
    />
  );
}
