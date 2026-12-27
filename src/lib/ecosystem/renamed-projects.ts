/**
 * Project ids that the ecosystem catalog replaced, each mapped to the id the
 * project carries today. When a project's id changes, add the old id here so
 * links, API clients and searches that still use it reach the same project.
 *
 * `next.config.ts` loads this file directly: keep it free of `@/` imports.
 */
export const RENAMED_PROJECT_IDS: Readonly<Record<string, string>> = {
  // The explorer is now called ZecBlock. Its grant records keep the title they were filed under.
  cipherscan: "zecblock",
};

/** The id a project carries today. Any other value comes back unchanged. */
export function currentProjectId(id: string): string {
  return Object.hasOwn(RENAMED_PROJECT_IDS, id) ? RENAMED_PROJECT_IDS[id] : id;
}

/** The ids a project carried before, so a partial search for an old one still finds it. */
export function formerProjectIds(id: string): string[] {
  return Object.keys(RENAMED_PROJECT_IDS).filter((former) => RENAMED_PROJECT_IDS[former] === id);
}

interface ProjectRedirect {
  source: string;
  destination: string;
  permanent: boolean;
  has?: { type: "query"; key: string; value: string }[];
}

/** Permanent redirects for every address that carries a project id. */
export function renamedProjectRedirects(): ProjectRedirect[] {
  return Object.entries(RENAMED_PROJECT_IDS).flatMap(([former, current]) => [
    { source: `/ecosystem/history/${former}`, destination: `/ecosystem/history/${current}`, permanent: true },
    { source: `/api/project-history/${former}`, destination: `/api/project-history/${current}`, permanent: true },
    // The catalog and the repository inventory select a project by query.
    ...["/ecosystem", "/development"].map((source): ProjectRedirect => ({
      source,
      has: [{ type: "query", key: "project", value: former }],
      destination: `${source}?project=${current}`,
      permanent: true,
    })),
  ]);
}
