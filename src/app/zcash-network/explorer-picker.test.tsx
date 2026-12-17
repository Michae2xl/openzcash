// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NETWORK_EXPLORERS, TOR_EXPLORERS } from "@/lib/network/explorers";
import { ExplorerPicker } from "./explorer-picker";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function openPicker(writeText: () => Promise<void>) {
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<ExplorerPicker />);
  const trigger = screen.getByRole("combobox");
  fireEvent.click(trigger);
  return trigger;
}

describe("the explorer picker's Tor addresses", () => {
  it("lists them after the public explorers and copies the full address", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    openPicker(writeText);
    expect(screen.getAllByRole("option").map((option) => option.getAttribute("href")))
      .toEqual([...NETWORK_EXPLORERS, ...TOR_EXPLORERS].map(({ url }) => url));
    await act(async () => { fireEvent.click(screen.getByRole("option", { name: /^Recent blocks/ })); });
    expect(writeText).toHaveBeenCalledWith(TOR_EXPLORERS[1].url);
    expect(screen.getByRole("status").textContent).toContain("Address copied");
    expect(screen.getByText(TOR_EXPLORERS[1].url)).toBeTruthy();
  });

  it("reaches them from the keyboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const trigger = openPicker(writeText);
    fireEvent.keyDown(trigger, { key: "End" });
    await act(async () => { fireEvent.keyDown(trigger, { key: "Enter" }); });
    expect(writeText).toHaveBeenCalledWith(TOR_EXPLORERS[1].url);
  });

  it("shows the address to select when the clipboard is refused", async () => {
    openPicker(vi.fn().mockRejectedValue(new Error("denied")));
    await act(async () => { fireEvent.click(screen.getByRole("option", { name: /^Zcash Block Explorer/ })); });
    expect(screen.getByRole("status").textContent).toContain("Copy failed");
    expect(screen.getByRole("combobox").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(TOR_EXPLORERS[0].url)).toBeTruthy();
  });
});
