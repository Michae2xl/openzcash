// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RoundTabsNav } from "./round-tabs";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps the active or focused round away from faded edges without fighting manual swipes", () => {
  let resize!: () => void;
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    constructor(onResize: () => void) { resize = onResize; }
    observe() {}
    disconnect = disconnect;
  });
  const { unmount } = render(
    <RoundTabsNav current="q3-2026">
      <a href="?round=q4-2026">Q4</a>
      <a href="?round=q3-2026" aria-current="page">Q3</a>
    </RoundTabsNav>,
  );
  const nav = screen.getByRole("navigation", { name: "Rounds" });
  const [q4, q3] = screen.getAllByRole("link");
  Object.defineProperties(nav, { clientWidth: { value: 220 }, scrollWidth: { value: 520 } });
  nav.getBoundingClientRect = () => new DOMRect(0, 0, 220, 40);
  q4.getBoundingClientRect = () => new DOMRect(64 - nav.scrollLeft, 0, 88, 40);
  q3.getBoundingClientRect = () => new DOMRect(300 - nav.scrollLeft, 0, 88, 40);
  resize();
  expect(q3.getBoundingClientRect().right).toBeLessThanOrEqual(200);
  expect(nav.hasAttribute("data-more-start")).toBe(true);
  nav.scrollLeft = 300;
  fireEvent.scroll(nav);
  expect(nav.scrollLeft).toBe(300);
  expect(nav.hasAttribute("data-more-end")).toBe(false);
  q4.focus();
  expect(q4.getBoundingClientRect().left).toBeGreaterThanOrEqual(20);
  expect(nav.hasAttribute("data-more-end")).toBe(true);
  resize();
  expect(q4.getBoundingClientRect().right).toBeLessThanOrEqual(200);
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
