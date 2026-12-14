import { expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import config from "../../next.config";
import HomePage from "./page";
import manifest from "./manifest";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

it("opens News from the server redirect, page fallback and installed app", async () => {
  const redirects = await config.redirects?.();
  expect(redirects?.find(rule => rule.source === "/")).toMatchObject({
    destination: "/news", permanent: false,
  });
  HomePage();
  expect(redirect).toHaveBeenCalledWith("/news");
  expect(manifest()).toMatchObject({ start_url: "/news", id: "/zcg" });
});
