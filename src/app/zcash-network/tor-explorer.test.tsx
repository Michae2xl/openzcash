// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TOR_EXPLORER } from "@/lib/network/explorers";
import { TorExplorer } from "./tor-explorer";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Tor explorer addresses on Zcash Network", () => {
  it("shows every address in full and copies the one chosen", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<TorExplorer />);
    for (const { url } of TOR_EXPLORER.addresses) expect(screen.getByText(url).getAttribute("href")).toBe(url);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Recent blocks/ })); });
    expect(writeText).toHaveBeenCalledWith(TOR_EXPLORER.addresses[1].url);
    expect(screen.getByRole("status").textContent).toBe("Address copied");
  });

  it("says so when the browser refuses the clipboard", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    render(<TorExplorer />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy address: Explorer" })); });
    expect(screen.getByRole("status").textContent).toContain("Copy failed");
  });
});
