// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { APPS, placeOf } from "@/lib/design-routes";
import { AppNavigation } from "./app-navigation";

afterEach(cleanup);

function Navigation({ compact, onVisit }: { compact: boolean; onVisit?: () => void }) {
  const [openApps, setOpenApps] = useState<Record<string, boolean>>({});
  return (
    <div onClick={(event) => event.preventDefault()} onClickCapture={compact ? undefined : (event) => event.preventDefault()}>
      <AppNavigation
        apps={APPS.filter((app) => !app.hidden)}
        place={placeOf("/zcash-network")}
        counts={{}}
        openApps={openApps}
        onVisit={onVisit}
        onOpen={(id) => setOpenApps((current) => ({ ...current, [id]: true }))}
        onToggle={(id, fallbackOpen) => setOpenApps((current) => ({ ...current, [id]: !(current[id] ?? fallbackOpen) }))}
      />
    </div>
  );
}

describe("ZCG navigation", () => {
  it("links the phone title to Overview and expands the pages with the chevron", () => {
    const { container } = render(<Navigation compact />);
    const title = container.querySelector<HTMLAnchorElement>('.rd-side-app-row > a[href="/zcg"]');
    expect(title?.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(within(container).getByRole("button", { name: "Expand ZCG" }));

    const pages = container.querySelector<HTMLElement>("#nav-zcg");
    expect(pages).not.toBeNull();
    expect(within(pages!).getByRole("link", { name: "Overview" }).getAttribute("href")).toBe("/zcg");
    expect(within(pages!).getByRole("link", { name: "Participate" })).toBeTruthy();
    expect(within(pages!).getByRole("link", { name: "Grants" })).toBeTruthy();
    expect(title?.getAttribute("aria-expanded")).toBe("true");
  });

  it("reveals the pages when the title is clicked on desktop", () => {
    const { container } = render(<Navigation compact={false} />);
    const title = container.querySelector<HTMLAnchorElement>('.rd-side-app-row > a[href="/zcg"]');
    expect(title?.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(title!);

    const pages = container.querySelector<HTMLElement>("#nav-zcg");
    expect(pages).not.toBeNull();
    expect(within(pages!).getByRole("link", { name: "Participate" })).toBeTruthy();
    expect(title?.getAttribute("aria-expanded")).toBe("true");
  });
});


describe("community treasury navigation", () => {
  it.each([false, true])("reaches Treasury and Opportunities without an Ongoing Test menu (compact: %s)", (compact) => {
    const { getByRole, queryByRole } = render(<Navigation compact={compact} />);
    expect(queryByRole("button", { name: "Expand Ongoing Test" })).toBeNull();
    expect(queryByRole("link", { name: "Crosslink" })).toBeNull();
    expect(getByRole("link", { name: "OpenZcash Treasury" }).getAttribute("href")).toBe("/openzcash-treasury");
    fireEvent.click(getByRole("button", { name: "Expand Ecosystem" }));
    expect(getByRole("link", { name: /Opportunities/ }).getAttribute("href")).toBe("/opportunities");
  });
});
