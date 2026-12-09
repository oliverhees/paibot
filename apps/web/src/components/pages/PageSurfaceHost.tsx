import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PAGE_PARAM, useMedia } from "../../lib/pages/pages";
import { useEventListener } from "../../lib/use-event-listener";
import type { Panel } from "../../pages/shell/right-panel-state";
import { useBotsSidebarWidth } from "../../pages/shell/sidebar/sidebar-layout";
import { PagePanelHost } from "./PagePanelHost";
import { PageViewHost } from "./PageViewHost";
import { usePageFullScreen } from "./page-surface";

/**
 * The narrowest a chat and a panel may be side by side: the minimum width of `ResizableSidePanel`
 * plus the chat width it keeps free. Below it the panel would float over the chat, so the page
 * takes the full-screen surface instead.
 */
const MIN_CHAT_AND_PANEL = 640;

const COARSE = "(pointer: coarse)";

/** How much room is left for the chat and a panel beside the bots sidebar. */
function useRoomForPanel() {
  const reservedLeadingPx = useBotsSidebarWidth();
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    setViewportWidth(window.innerWidth);
  }, []);
  useEventListener(window, "resize", () => setViewportWidth(window.innerWidth));
  return viewportWidth - reservedLeadingPx >= MIN_CHAT_AND_PANEL;
}

/**
 * Where the page named in the URL is shown. Beside the chat by default, so the chat stays
 * usable; over it when the page was sent to full screen, when the window has no room for both,
 * or on a touch screen, where the page keeps the sheet and docked composer it has today.
 */
export function PageSurfaceHost({
  panel,
  setPanel,
}: {
  /** The chat's own side panel, which shares the room beside the chat with an open page. */
  panel: Panel;
  setPanel: (panel: Panel) => void;
}) {
  const [searchParams] = useSearchParams();
  const pageOpen = searchParams.get(PAGE_PARAM) !== null;
  const { full, setFull } = usePageFullScreen();
  const roomy = useRoomForPanel();
  const coarse = useMedia(COARSE);
  const beside = !full && roomy && !coarse;

  // Full screen belongs to the page that asked for it: the next page opens beside the chat again.
  useEffect(() => {
    if (!pageOpen && full) setFull(false);
  }, [pageOpen, full, setFull]);

  useOnePanelAtATime({ pageBeside: beside && pageOpen, panel, setPanel });

  return beside ? <PagePanelHost /> : <PageViewHost />;
}

/**
 * Only one panel squeezes the chat at a time: the panel measures its width against a single
 * minimum chat width, so two of them could push the chat below it. A page opening beside the
 * chat closes the chat's own panel, and opening that panel afterwards closes the page.
 */
function useOnePanelAtATime({
  pageBeside,
  panel,
  setPanel,
}: {
  pageBeside: boolean;
  panel: Panel;
  setPanel: (panel: Panel) => void;
}) {
  const [, setSearchParams] = useSearchParams();
  const previous = useRef<{ pageBeside: boolean; panel: Panel }>({
    pageBeside: false,
    panel: null,
  });
  useEffect(() => {
    const was = previous.current;
    previous.current = { pageBeside, panel };
    if (!pageBeside) return;
    if (!was.pageBeside) {
      if (panel !== null) setPanel(null);
      return;
    }
    if (was.panel === null && panel !== null) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete(PAGE_PARAM);
        return next;
      });
    }
  }, [pageBeside, panel, setPanel, setSearchParams]);
}
