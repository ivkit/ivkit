import {
  resolveUpstreamOrigin,
  UPSTREAM_TIMEOUT_MS,
} from "./apiProxy.server";

export interface PackageId {
  owner: string;
  name: string;
}

export interface GitSource {
  url: string;
  git_ref: string;
  path: string | null;
}

export interface CatalogPackage {
  id: PackageId;
  version: string;
  summary: string;
  repo_slug: string;
  source: GitSource;
  toolchain: string;
  license: string;
  caps: string[];
}

export type CatalogResult =
  | {
      ok: true;
      source: "api" | "seed";
      packages: CatalogPackage[];
      total: number;
      query: string;
    }
  | {
      ok: false;
      source: "api";
      status: number;
      error: string;
      query: string;
    };

export interface LoadCatalogOptions {
  query?: string;
  repo?: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export const SEED_PACKAGES: readonly CatalogPackage[] = [
  {
    id: { owner: "ivkit", name: "claret" },
    version: "0.1.0",
    summary: "Native SurrealDB 4 toolkit for Blood: gRPC client, phantom-typed ORM, rollouts, and MCP server.",
    repo_slug: "ivkit/claret",
    source: {
      url: "https://github.com/ivkit/claret.git",
      git_ref: "main",
      path: null,
    },
    toolchain: "0.0.28",
    license: "MIT OR Apache-2.0",
    caps: [],
  },
  {
    id: { owner: "ivkit", name: "flatline.state" },
    version: "0.1.1",
    summary: "Pure deterministic state machines with exhaustive verification bridges.",
    repo_slug: "ivkit/flatline",
    source: {
      url: "https://github.com/ivkit/flatline.git",
      git_ref: "v0.1.1",
      path: "packages/state",
    },
    toolchain: "0.0.28",
    license: "MIT OR Apache-2.0",
    caps: [],
  },
  {
    id: { owner: "ivkit", name: "flatline.workflow" },
    version: "0.1.1",
    summary: "Durable crash-resilient workflow execution and reconciliation kernel.",
    repo_slug: "ivkit/flatline",
    source: {
      url: "https://github.com/ivkit/flatline.git",
      git_ref: "v0.1.1",
      path: "packages/workflow",
    },
    toolchain: "0.0.28",
    license: "MIT OR Apache-2.0",
    caps: ["Clock"],
  },
];

export function renderDepSnippet(pkg: CatalogPackage): string {
  const capsPart =
    pkg.caps.length > 0 ? `, caps: [${pkg.caps.map((c) => `.${c}`).join(", ")}]` : "";
  if (pkg.source.path) {
    return `Dep { name: "${pkg.id.name}", source: .Git { url: "${pkg.source.url}", tag: "${pkg.source.git_ref}", path: "${pkg.source.path}" }${capsPart} }`;
  }
  return `Dep { name: "${pkg.id.name}", source: .Git { url: "${pkg.source.url}", tag: "${pkg.source.git_ref}" }${capsPart} }`;
}

function filterSeedPackages(query: string, repo: string): CatalogPackage[] {
  const q = query.trim().toLowerCase();
  const r = repo.trim().toLowerCase();
  return SEED_PACKAGES.filter((pkg) => {
    if (r && pkg.repo_slug.toLowerCase() !== r) return false;
    if (!q) return true;
    const haystack = [
      `${pkg.id.owner}/${pkg.id.name}`,
      pkg.summary,
      pkg.repo_slug,
      ...pkg.caps,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function isCatalogPackage(value: unknown): value is CatalogPackage {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const id = v.id as Record<string, unknown> | undefined;
  const source = v.source as Record<string, unknown> | undefined;
  return (
    !!id &&
    typeof id.owner === "string" &&
    typeof id.name === "string" &&
    typeof v.version === "string" &&
    typeof v.summary === "string" &&
    typeof v.repo_slug === "string" &&
    !!source &&
    typeof source.url === "string" &&
    typeof source.git_ref === "string" &&
    (source.path === null || typeof source.path === "string") &&
    typeof v.toolchain === "string" &&
    typeof v.license === "string" &&
    Array.isArray(v.caps) &&
    v.caps.every((c) => typeof c === "string")
  );
}

export async function loadCatalog(
  options: LoadCatalogOptions = {},
): Promise<CatalogResult> {
  const query = (options.query ?? "").trim().slice(0, 128);
  const repo = (options.repo ?? "").trim().slice(0, 128);
  const origin = resolveUpstreamOrigin(options.env);

  // Local dev mode when IVPKG_API_URL is unset: render deterministic seed catalog.
  if (!origin) {
    const packages = filterSeedPackages(query, repo);
    return {
      ok: true,
      source: "seed",
      packages,
      total: packages.length,
      query,
    };
  }

  // Production / configured API mode: fail closed on timeout, network error, or non-2xx.
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (repo) params.set("repo", repo);
  const qs = params.toString();
  const url = `${origin}/v1/packages${qs ? `?${qs}` : ""}`;
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? UPSTREAM_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return {
      ok: false,
      source: "api",
      status: 503,
      error: "Package registry API is unreachable right now.",
      query,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      source: "api",
      status: response.status,
      error: `Package registry API returned HTTP ${response.status}.`,
      query,
    };
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    return {
      ok: false,
      source: "api",
      status: 502,
      error: "Package registry API returned invalid JSON.",
      query,
    };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as { packages?: unknown }).packages)
  ) {
    return {
      ok: false,
      source: "api",
      status: 502,
      error: "Package registry API returned an unexpected payload shape.",
      query,
    };
  }

  const rawPackages = (parsed as { packages: unknown[] }).packages;
  if (!rawPackages.every(isCatalogPackage)) {
    return {
      ok: false,
      source: "api",
      status: 502,
      error: "Package registry API returned malformed package records.",
      query,
    };
  }

  return {
    ok: true,
    source: "api",
    packages: rawPackages,
    total: rawPackages.length,
    query,
  };
}
