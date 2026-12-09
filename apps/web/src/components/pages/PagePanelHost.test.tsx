// @vitest-environment jsdom

import { flush } from "@paibot/core/test-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPageSession, PagesProvider } from "../../lib/pages/pages";
import { PagePanelHost } from "./PagePanelHost";

vi.mock("@lingui/react/macro", () => ({
  useLingui: () => ({ i18n: { locale: "en" }, t: String.raw }),
  Trans: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../../lib/query/query", () => ({
  useSave: () => ({ pending: false, error: null, run: () => {} }),
  useSpaceQueries: () => ({
    pageReviews: { grants: { key: () => ["grants"] } },
    pages: {
      list: { key: () => ["pages"] },
      get: {
        queryKey: () => ["page"],
        queryOptions: ({ input }: { input: { pageId: string; link?: true } }) => ({
          queryKey: ["page", input],
          queryFn: async () => ({
            id: input.pageId,
            title: input.pageId === "p2" ? "Budget" : "Plan",
            code: "",
            abilities: [],
            owner: { name: "" },
            visibility: "link",
            shareUrl: input.link === true ? "https://paibot.example/p/1" : null,
          }),
        }),
      },
    },
  }),
}));
// The page itself draws in a sandboxed frame, which says nothing about the panel around it.
vi.mock("./PageDrawing", () => ({
  usePageDrawing: () => ({ drawn: true, stalled: false }),
  PageDrawing: () => <p data-testid="page-drawing" />,
}));

const session = createPageSession();

function Panel() {
  const [searchParams, setSearchParams] = useSearchParams();
  return (
    <>
      <PagePanelHost />
      <p data-testid="search">{searchParams.toString()}</p>
      <button
        type="button"
        aria-label="Open another page"
        onClick={() => setSearchParams("page=p2")}
      >
        Budget
      </button>
    </>
  );
}

async function show(url: string) {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[url]}>
          <PagesProvider value={{ open: () => {}, session }}>
            <Panel />
          </PagesProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  );
  await act(flush);
  return root;
}

const click = async (label: string) => {
  await act(async () => {
    document.querySelector<HTMLElement>(`[aria-label="${label}"]`)?.click();
  });
  await act(flush);
};

const panelTitle = () =>
  document.querySelector('[data-testid="page-panel"] button[title]')?.textContent ?? null;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal("fetch", async () => new Response(""));
  session.dock.set({ node: null, page: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it("leaves the chat its composer, so the chat stays usable while its reply answers the page", async () => {
  const root = await show("/app/bot-1?page=p1");
  // The full-screen page takes the composer into itself; beside the chat it stays where it is.
  expect(session.dock.get().node).toBeNull();
  expect(session.dock.get().page).toEqual({ id: "p1", title: "Plan" });
  const card = {
    id: "m1",
    blocks: [{ kind: "page" as const, pageId: "p1", version: 1, title: "Plan" }],
  };
  expect(session.send("mark task 3 done", [card])).toEqual({
    text: "mark task 3 done",
    replyToMessageId: "m1",
  });
  root.unmount();
});

it("draws nothing and answers no page once the panel has closed", async () => {
  const root = await show("/app/bot-1?page=p1");
  expect(document.querySelector('[data-testid="page-panel"]')).not.toBeNull();

  await click("Close page");
  expect(document.querySelector('[data-testid="page-panel"]')).toBeNull();
  expect(document.querySelector('[data-testid="search"]')?.textContent).toBe("");
  expect(session.dock.get().page).toBeNull();
  root.unmount();
});

it("shows the page asked for, and swaps to another one in the open panel", async () => {
  const root = await show("/app/bot-1?page=p1");
  expect(panelTitle()).toBe("Plan");

  await click("Open another page");
  expect(panelTitle()).toBe("Budget");
  expect(session.dock.get().page).toEqual({ id: "p2", title: "Budget" });
  root.unmount();
});

it("sends the open page to the full-screen surface", async () => {
  const root = await show("/app/bot-1?page=p1");
  await click("Open full screen");
  expect(document.querySelector('[data-testid="search"]')?.textContent).toBe(
    "page=p1&pageview=full",
  );
  root.unmount();
});
