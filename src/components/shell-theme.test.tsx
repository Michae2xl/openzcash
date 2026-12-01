// @vitest-environment jsdom
import { useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShellGate } from "./shell-gate";
import { useThemeColor } from "./use-theme-color";

const navigation = vi.hoisted(() => ({ pathname: "/zcg" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useRouter: () => ({}) }));
vi.mock("./zarvis/zarvis-dock", () => ({ ZarvisDock: () => null }));

afterEach(() => { localStorage.clear(); });

it.each(["/monthly", "/monthly/2026-10", "/monthly-preview", "/zcash-network", "/zcg"])(
  "applies the saved theme during parsing only when %s has a portal shell", pathname => {
    navigation.pathname = pathname;
    localStorage.setItem("oz-theme", "dark");
    const html = renderToStaticMarkup(<ShellGate isAdmin={false}>Content</ShellGate>);
    const frame = document.body.appendChild(document.createElement("iframe"));
    try {
      const doc = frame.contentDocument!;
      doc.open();
      doc.write('<!doctype html><style>.rd-shell[data-theme="dark"] { --bg: #0f0e0c }</style><meta name="theme-color" content="#faf8f4"><body>' + html);
      doc.close();
      const hasShell = pathname === "/zcg";
      expect(doc.querySelector(".rd-shell")?.getAttribute("data-theme")).toBe(hasShell ? "dark" : undefined);
      expect(doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe(hasShell ? "#0f0e0c" : "#faf8f4");
      expect(doc.documentElement.hasAttribute("data-theme")).toBe(false);
    } finally { frame.remove(); }
  },
);

it("restores the served browser color when leaving an initially dark shell", () => {
  const meta = document.head.appendChild(document.createElement("meta"));
  meta.name = "theme-color";
  meta.content = "#0f0e0c";
  function Shell() {
    const ref = useRef<HTMLDivElement>(null);
    useThemeColor(ref, "dark");
    return <div ref={ref} data-served-theme-color="#faf8f4" />;
  }
  try {
    const view = render(<Shell />);
    view.unmount();
    expect(meta.content).toBe("#faf8f4");
  } finally { meta.remove(); }
});
