import "server-only";
import { setTimeout as delay } from "node:timers/promises";

/** Only these categories can reach collection diagnostics. */
export class GithubCollectionError extends Error {
  constructor(readonly reason: "authorization" | "rate-limit" | "not-found" | "upstream" | "network" | "graphql" | "response" | "redirect") {
    super("Public GitHub collection unavailable");
  }
}

/** Credentials are sent only to api.github.com, including repository transfers. */
export function createEcosystemGithubRequest({ token, signal, fetcher = fetch }: {
  token: string; signal: AbortSignal; fetcher?: typeof fetch;
}) {
  let stopped: GithubCollectionError | undefined;
  return async (endpoint: string, query?: string): Promise<unknown> => {
    try {
      if (stopped) throw stopped;
      if (!token) throw new GithubCollectionError("authorization");
      if (!/^(graphql$|(?:users|orgs|repos)\/)/.test(endpoint)) throw new Error();
      let url = new URL(endpoint, "https://api.github.com/");
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(60_000)]);
      let retries = 0;
      let redirects = 0;
      while (redirects <= 3) {
        if (url.origin !== "https://api.github.com" || url.username || url.password) throw new GithubCollectionError("redirect");
        requestSignal.throwIfAborted();
        const response = await fetcher(url, {
          method: query ? "POST" : "GET", redirect: "manual", cache: "no-store", signal: requestSignal,
          headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
            Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "OpenZcash-ecosystem" },
          ...(query ? { body: JSON.stringify({ query }) } : {}),
        }).catch(() => null);
        // Retry transport failures and gateway errors within the original
        // deadline. A provider's retry-after is never shortened.
        if (!response || [502, 503, 504].includes(response.status)) {
          await response?.body?.cancel();
          const retryAfter = Number(response?.headers.get("retry-after") ?? 0);
          if (retries >= 2 || !(retryAfter >= 0 && retryAfter <= 5))
            throw new GithubCollectionError(response ? "upstream" : "network");
          await delay(Math.max(250 * 2 ** retries++, retryAfter * 1000), undefined, { signal: requestSignal });
          continue;
        }
        if ([301, 302, 307, 308].includes(response.status)) {
          const location = response.headers.get("location");
          await response.body?.cancel();
          if (!location || query) throw new GithubCollectionError("redirect");
          redirects++;
          url = new URL(location, url);
          continue;
        }
        if (!response.ok) {
          await response.body?.cancel();
          if (response.status === 401) stopped = new GithubCollectionError("authorization");
          if (response.status === 429 || (response.status === 403 &&
            (response.headers.get("x-ratelimit-remaining") === "0" || response.headers.has("retry-after"))))
            stopped = new GithubCollectionError("rate-limit");
          throw stopped ?? new GithubCollectionError(response.status === 404 ? "not-found" : "response");
        }
        const result = await response.json();
        if (result?.errors?.length) {
          if (Array.isArray(result.errors) && result.errors.some((e: { type?: string }) => e?.type === "RATE_LIMITED"))
            stopped = new GithubCollectionError("rate-limit");
          throw stopped ?? new GithubCollectionError("graphql");
        }
        return result;
      }
      throw new GithubCollectionError("redirect");
    } catch (error) {
      // No response bodies, tokens, request headers or raw network errors.
      throw error instanceof GithubCollectionError ? error : new GithubCollectionError("network");
    }
  };
}
