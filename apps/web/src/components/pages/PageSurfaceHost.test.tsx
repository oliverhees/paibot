// @vitest-environment jsdom

import { flush } from "@paibot/core/test-async";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Panel } from "../../pages/shell/right-panel-state";
import { PageSurfaceHost } from "./PageSurfaceHost";

vi.mock("./PagePanelHost", () => ({ PagePanelHost: () => <p data-testid="beside-chat" /> }));
vi.mock("./PageViewHost", () => ({ PageViewHost: () => <p data-testid="full-screen" /> }));

function Harness({ startPanel = null }: { startPanel?: Panel }) {
  const [panel, setPanel] = useState<Panel>(startPanel);
  const [searchParams] = useSearchParams();
  return (
    <>
      <PageSurfaceHost panel={panel} setPanel={setPanel} />
      <p data-testid="panel">{panel ?? "none"}</p>
      <p data-testid="search">{searchParams.toString()}</p>
      <button type="button" onClick={() => setPanel("settings")}>
        Bot settings
      </button>
    </>
  );
}

async function show(url: string, startPanel: Panel = null) {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <Harness startPanel={startPanel} />
      </MemoryRouter>,
    ),
  );
  await act(flush);
  return root;
}

const read = (testId: string) =>
  document.querySelector(`[data-testid="${testId}"]`)?.textContent ?? null;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it("shows a page beside the chat, and over it once full screen is asked for", async () => {
  const beside = await show("/app/bot-1?page=p1");
  expect(read("beside-chat")).not.toBeNull();
  expect(read("full-screen")).toBeNull();
  beside.unmount();

  const full = await show("/app/bot-1?page=p1&pageview=full");
  expect(read("full-screen")).not.toBeNull();
  expect(read("beside-chat")).toBeNull();
  full.unmount();
});

it("forgets full screen once the page it was asked for has closed", async () => {
  const root = await show("/app/bot-1?pageview=full");
  expect(read("search")).toBe("");
  expect(read("beside-chat")).not.toBeNull();
  root.unmount();
});

it("keeps one panel beside the chat: the page takes it, then the chat's panel takes it back", async () => {
  const root = await show("/app/bot-1?page=p1", "settings");
  expect(read("panel")).toBe("none");
  expect(read("search")).toBe("page=p1");

  await act(async () => {
    document.querySelector("button")?.click();
  });
  await act(flush);
  expect(read("panel")).toBe("settings");
  expect(read("search")).toBe("");
  root.unmount();
});

it("shows the page full screen where the window has no room for a chat and a panel", async () => {
  vi.stubGlobal("innerWidth", 900);
  const narrow = await show("/app/bot-1?page=p1");
  expect(read("full-screen")).not.toBeNull();
  narrow.unmount();

  vi.stubGlobal("innerWidth", 1200);
  const wide = await show("/app/bot-1?page=p1");
  expect(read("beside-chat")).not.toBeNull();
  wide.unmount();
});

it("shows the page full screen on a touch screen, where it keeps its sheet and docked composer", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  const root = await show("/app/bot-1?page=p1");
  expect(read("full-screen")).not.toBeNull();
  root.unmount();
});
