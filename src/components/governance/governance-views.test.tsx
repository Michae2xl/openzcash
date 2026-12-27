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
    expect(screen.getByText(/Public Testnet activated at block 4,726,000/).textContent)
      .toContain("NU8 activated on Mainnet at block 3,685,000");
    expect(screen.getByText(/ZIP 223.*not in ZIP 280.*25 seconds/).textContent)
      .toContain("lockbox (ZIP 1018) shipped inside NU8; no separate NU7.1 upgrade activated");
    expect(
      screen.getByText(
        /^Zcash Foundation, ZODL, Shielded Labs, Valar Group and Project Tachyon found rough consensus/,
      ),
    ).toBeTruthy();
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
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    expect(
      screen.getByText(/weighted by the ZEC cast on each question/).textContent,
    ).toContain(
      "rough consensus for the lockbox and the 20-second target, the two proposals that a majority of participating ZEC and a majority of panels supported",
    );
    for (const [proposal, question, share, panels] of [
      ["Wind down ZCG", "wind-down", "92.3%", "0 of 5"],
      ["Dev & Legal Defense lockbox", "future-fund", "99.2%", "4 of 5"],
      ["Zcash Adoption Pool", "adoption-pool", "1.0%", "4 of 5"],
      ["Maintain ZCG funding", "existing-funding", "1.2%", "4 of 5"],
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

  it("shows the removal, the missing withdrawal rule and the fund's name outside the collapsed terms", () => {
    const { container } = render(
      <OpenDecisionView decision={OPEN_DECISION} today="2026-12-27" earlierPolls={10} />,
    );
    const funding = container.querySelector<HTMLElement>(
      'section[aria-labelledby="decision-funding"]',
    )!;
    const terms = within(funding).getByText("Funding terms in the draft").closest("details")!;
    const rows = [...funding.querySelectorAll("dl > div")]
      .filter((row) => !terms.contains(row))
      .map((row) => [
        row.querySelector("dt")!.textContent,
        row.querySelector("dd")!.textContent,
      ]);
    expect(rows.slice(-3)).toEqual([
      ["Lockbox withdrawals", "None until a future ZIP"],
      ["ZCG removal to the NSM", "50,000 ZEC by Jan 16, 2027"],
      ["Coinholder-Controlled Fund", "12%, unchanged"],
    ]);
    expect(terms.textContent).toContain("withdrawals need a future ZIP");
    expect(funding.querySelector('time[datetime="2027-01-16T03:33:10.000Z"]')!.textContent).toBe("Jan 16, 2027");
    expect(terms.textContent).toContain(
      "remove 50,000 ZEC from circulation, credited to the NSM, no later than 30 days after activation (January 16, 2027)",
    );
    expect(terms.textContent).toContain("one or more Mainnet transactions under ZIP 233");
    expect(within(terms).getByRole("link", { name: /NSM balance/ }).getAttribute("href")).toBe("/nsm");
    expect(terms.textContent).toContain("No consensus rule enforces it");
    expect(terms.textContent).toContain("Sean Bowe (Tachyon Group)");
    expect(container.textContent).not.toMatch(/coinholder lockbox|separate transactions/);
  });

  it("puts the status quo caveat beside the panel split", () => {
    render(
      <OpenDecisionView decision={OPEN_DECISION} today="2026-12-27" earlierPolls={10} />,
    );
    const split = screen.getByText("Panel split and miner signals").closest("details")!;
    expect(split.textContent).toContain("ZecHub split 11 to 11");
    expect(split.textContent).toContain("ZCAP 59.6% against 54.1%");
    expect(split.textContent).toContain("the only Dev Fund proposal that both coinholders and panels accepted");
    expect(split.textContent).toContain("29,901 carried no ballot");
  });

  it("carries the timeline past the poll to the Mainnet activation", () => {
    render(
      <OpenDecisionView
        decision={OPEN_DECISION}
        today="2026-12-27T12:00:00.000Z"
        earlierPolls={10}
      />,
    );
    const steps = within(
      screen.getByRole("list", { name: "Poll and activation calendar" }),
    ).getAllByRole("listitem");
    expect(steps).toHaveLength(10);
    expect(steps.map((step) => step.dataset.state)).toEqual(Array(10).fill("done"));
    expect(steps[4].textContent).toBe("Dec 1Rough consensus announced");
    expect(steps[5].textContent).toBe("Dec 4NU8 deployment ZIP created");
    expect(steps[9].textContent).toBe("Dec 17, 03:33 UTCNU8 on Mainnet");
    expect(steps[9].querySelector("time")!.getAttribute("datetime")).toBe("2026-12-17");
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
