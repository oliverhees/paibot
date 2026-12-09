import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/** The search parameter that puts the open page over the chat instead of beside it. */
export const PAGE_SURFACE_PARAM = "pageview";
const FULL_SCREEN = "full";

/**
 * Whether the open page covers the chat. It belongs to that page's own URL, so it lasts only as
 * long as the page stays open: the next page opens beside the chat again, and Back leaves full
 * screen. `PageSurfaceHost` drops the parameter once no page is open.
 */
export function usePageFullScreen(): {
  full: boolean;
  setFull: (full: boolean) => void;
} {
  const [searchParams, setSearchParams] = useSearchParams();
  const full = searchParams.get(PAGE_SURFACE_PARAM) === FULL_SCREEN;
  const setFull = useCallback(
    (next: boolean) => {
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        if (next) params.set(PAGE_SURFACE_PARAM, FULL_SCREEN);
        else params.delete(PAGE_SURFACE_PARAM);
        return params;
      });
    },
    [setSearchParams],
  );
  return { full, setFull };
}
