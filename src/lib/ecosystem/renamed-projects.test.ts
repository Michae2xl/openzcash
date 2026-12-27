import { describe, expect, it } from "vitest";
import registry from "@/data/ecosystem/registry.json";
import config from "../../../next.config";
import { currentProjectId, formerProjectIds, RENAMED_PROJECT_IDS, renamedProjectRedirects } from "./renamed-projects";

const ids = new Set(registry.projects.map((project) => project.id));

describe("renamed project ids", () => {
  it("lists the explorer under the id of its current name", () => {
    expect(registry.projects.find((project) => project.name === "ZecBlock")?.id).toBe("zecblock");
    expect(currentProjectId("cipherscan")).toBe("zecblock");
  });

  it("maps every former id to a live project, never to another former id", () => {
    for (const [former, current] of Object.entries(RENAMED_PROJECT_IDS)) {
      // The id is written into route patterns, so it stays a plain slug.
      expect(former).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(ids.has(former), former).toBe(false);
      expect(ids.has(current), current).toBe(true);
      expect(Object.hasOwn(RENAMED_PROJECT_IDS, current), current).toBe(false);
    }
  });

  it("leaves current, unknown and inherited names unchanged", () => {
    for (const id of ["zecblock", "zaino", "does-not-exist", "constructor", "__proto__", ""]) {
      expect(currentProjectId(id)).toBe(id);
    }
  });

  it("lists the ids a project carried before", () => {
    expect(formerProjectIds("zecblock")).toEqual(["cipherscan"]);
    for (const id of ["cipherscan", "zaino", "constructor", ""]) expect(formerProjectIds(id)).toEqual([]);
  });

  it("redirects every address that carried the former id", async () => {
    expect(renamedProjectRedirects()).toEqual([
      { source: "/ecosystem/history/cipherscan", destination: "/ecosystem/history/zecblock", permanent: true },
      { source: "/api/project-history/cipherscan", destination: "/api/project-history/zecblock", permanent: true },
      { source: "/ecosystem", has: [{ type: "query", key: "project", value: "cipherscan" }], destination: "/ecosystem?project=zecblock", permanent: true },
      { source: "/development", has: [{ type: "query", key: "project", value: "cipherscan" }], destination: "/development?project=zecblock", permanent: true },
    ]);
    const redirects = await config.redirects!();
    for (const rule of renamedProjectRedirects()) expect(redirects).toContainEqual(rule);
  });
});
