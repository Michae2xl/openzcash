// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPEN_DECISION } from "@/lib/governance/open-decisions";
import { OpenDecisionView } from "./open-decision";
import { GovernanceViews, ViewLink } from "./governance-views";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const PANELS = {
  how: (
    <p>
      How panel <ViewLink view="now">See the schedule</ViewLink>
    </p>
  ),
  now: <p>Now panel</p>,
  polls: <p id="poll-comparison">Polls panel</p>,
  upgrades: <p>Upgrades panel</p>,
  who: <p>Who panel</p>,
};

// A fresh element each time, so a rerender reads the address again.
const views = () => (
  <GovernanceViews
    panels={PANELS}
    counts={{ polls: 10, upgrades: 12 }}
    live="now"
  />
);

const visiblePanels = () =>
  screen.getAllByRole("tabpanel").map((panel) => panel.dataset.view);

beforeEach(() => window.history.replaceState(null, "", "/governance"));
afterEach(cleanup);

describe("governance views", () => {
  it("opens on highlights and keeps the other views in the document", () => {
    const { container } = render(views());
    expect(visiblePanels()).toEqual(["now"]);
    expect(container.querySelectorAll("[data-view]")).toHaveLength(5);
    expect(
      screen
        .getByRole("tab", { name: "Highlights" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      screen
        .getByRole("tab", { name: "Polls, 10 on record" })
        .getAttribute("aria-selected"),
    ).toBe("false");
  });

  it("shows the record counts and marks the open decision", () => {
    render(views());
    expect(
      screen.getByRole("tab", { name: "Polls, 10 on record" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Network upgrades, 12 on record" }),
    ).toBeTruthy();
    const marked = screen
      .getAllByRole("tab")
      .filter((tab) => tab.querySelector('span[aria-hidden="true"]'));
    expect(marked.map((tab) => tab.textContent)).toEqual(["Highlights"]);
  });

  it("swaps the view in place and keeps it in the address", () => {
    const { rerender } = render(views());
    fireEvent.click(screen.getByRole("tab", { name: "Who does what" }));
    expect(window.location.pathname).toBe("/governance");
    expect(window.location.search).toBe("?view=who");
    rerender(views());
    expect(visiblePanels()).toEqual(["who"]);
  });

  it("distinguishes the NU7.1 poll from the two NU8 activation heights", () => {
    render(
      <OpenDecisionView decision={OPEN_DECISION} today="2026-12-14" earlierPolls={10} />,
    );
    expect(screen.getByText(/NU8 activated on public Testnet at block 4,726,000/).textContent)
      .toContain("Mainnet activation at block 3,685,000");
    expect(screen.getByText(/ZIP 223.*remains a separate proposal/)).toBeTruthy();
    expect(screen.getByText("From NU8 · ZIP 1018")).toBeTruthy();
    expect(screen.getByRole("link", { name: /NU8 deployment/ }).getAttribute("href"))
      .toBe("https://zips.z.cash/zip-0280");
    expect(screen.getByRole("link", { name: /Lockbox draft/ }).getAttribute("href"))
      .toBe("https://zips.z.cash/zip-1018");
  });

  it("links each NU7.1 result to the tally for that question", () => {
    render(
      <OpenDecisionView
        decision={OPEN_DECISION}
        today="2026-12-08"
        earlierPolls={10}
      />,
    );
    const table = screen.getByRole("table", { name: "How the panels voted" });
    for (const [proposal, question, share, panels] of [
      ["Dev & Legal Defense lockbox", "future-fund", "99.2%", "4 of 5"],
      ["20-second block target", "20-second-blocks", "98.5%", "5 of 5"],
    ]) {
      const row = within(table).getByRole("row", {
        name: new RegExp(proposal),
      });
      expect(within(row).getByRole("cell", { name: share })).toBeTruthy();
      expect(within(row).getByRole("cell", { name: panels })).toBeTruthy();
      expect(
        within(row).getByRole("link", { name: proposal }).getAttribute("href"),
      ).toBe(
        `/governance?view=polls&round=2026-12-nu71&question=${question}#poll-comparison`,
      );
    }
  });

  it("opens a shared poll comparison link on the polls", () => {
    window.history.replaceState(null, "", "/governance?question=sprout");
    render(views());
    expect(visiblePanels()).toEqual(["polls"]);
  });

  it("opens the view that holds a linked anchor", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.history.replaceState(null, "", "/governance#poll-comparison");
    const { rerender } = render(views());
    expect(window.location.search).toBe("?view=polls");
    expect(window.location.hash).toBe("#poll-comparison");
    expect(scrollIntoView).not.toHaveBeenCalled();
    rerender(views());
    expect(visiblePanels()).toEqual(["polls"]);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(
      document.getElementById("poll-comparison"),
    );
  });

  it("moves between tabs with the arrow keys", () => {
    const { rerender } = render(views());
    const list = screen.getByRole("tablist");
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(window.location.search).toBe("?view=how");
    rerender(views());
    const how = screen.getByRole("tab", { name: "How it works" });
    expect(document.activeElement).toBe(how);
    expect(how.tabIndex).toBe(0);
    expect(screen.getByRole("tab", { name: "Highlights" }).tabIndex).toBe(-1);
    expect(screen.getByRole("tabpanel").tabIndex).toBe(0);
    fireEvent.keyDown(list, { key: "End" });
    expect(window.location.search).toBe("?view=who");
    rerender(views());
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(window.location.search).toBe("?view=now");
    rerender(views());
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(window.location.search).toBe("?view=who");
  });

  it("leaves other keys alone", () => {
    render(views());
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "a" });
    expect(window.location.search).toBe("");
  });

  it("follows a link from one view to another without navigating", () => {
    window.history.replaceState(null, "", "/governance?view=how");
    const { rerender } = render(views());
    const link = screen.getByRole("link", { name: "See the schedule" });
    expect(link.getAttribute("href")).toBe("?view=now");
    expect(fireEvent.click(link)).toBe(false);
    expect(window.location.search).toBe("?view=now");
    rerender(views());
    expect(visiblePanels()).toEqual(["now"]);
  });

  it("lets a modified click open the view in a new tab", () => {
    window.history.replaceState(null, "", "/governance?view=how");
    render(views());
    const link = screen.getByRole("link", { name: "See the schedule" });
    expect(fireEvent.click(link, { metaKey: true })).toBe(true);
    expect(window.location.search).toBe("?view=how");
  });
});
