import type { LoadContext, PageProps } from "vessel-react";
import { loadCatalog, renderDepSnippet } from "../../src/server/catalog.server";
import "./packages.css";

export async function load({ request }: LoadContext) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? "";
  const repo = url.searchParams.get("repo") ?? "";
  const result = await loadCatalog({ query, repo });

  if (!result.ok) {
    return {
      ok: false,
      query: result.query,
      repo,
      hasFilter: Boolean(result.query || repo),
      emptyFilter: result.query || repo,
      badge: "",
      error: result.error,
      status: result.status,
      packages: [] as Array<{
        fullId: string;
        version: string;
        summary: string;
        repoSlug: string;
        repoHref: string;
        toolchain: string;
        license: string;
        pure: boolean;
        caps: string[];
        depSnippet: string;
      }>,
    };
  }

  const label = result.source === "api" ? "Live API" : "Local seed";
  const noun = result.total === 1 ? "package" : "packages";
  return {
    ok: true,
    query: result.query,
    repo,
    hasFilter: Boolean(result.query || repo),
    emptyFilter: result.query || repo,
    badge: `${label} · ${result.total} ${noun}`,
    error: "",
    status: 200,
    packages: result.packages.map((pkg) => ({
      fullId: `${pkg.id.owner}/${pkg.id.name}`,
      version: pkg.version,
      summary: pkg.summary,
      repoSlug: pkg.repo_slug,
      repoHref: `/packages?repo=${encodeURIComponent(pkg.repo_slug)}`,
      toolchain: pkg.toolchain,
      license: pkg.license,
      pure: pkg.caps.length === 0,
      caps: pkg.caps,
      depSnippet: renderDepSnippet(pkg),
    })),
  };
}

export default function PackagesPage({ data }: PageProps<typeof load>) {
  return (
    <section className="size catalog-page">
      <title>Packages · ivpkg.sh</title>
      <header className="catalog-head">
        <div>
          <h1>Blood package catalog</h1>
          <p>
            Every card represents one installable <code>package.blood</code>{" "}
            with explicit capability declarations.
          </p>
        </div>
        {data.ok && <span className="pill">{data.badge}</span>}
      </header>

      <form className="catalog-search" action="/packages" method="get" role="search">
        <label className="sr-only" htmlFor="catalog-q">
          Filter packages
        </label>
        <input
          id="catalog-q"
          name="q"
          type="search"
          defaultValue={data.query}
          placeholder="Filter by package name, summary, repo, or capability…"
          autoComplete="off"
        />
        {data.repo ? <input type="hidden" name="repo" value={data.repo} /> : null}
        <button className="btn btn-primary" type="submit">
          Filter
        </button>
        {data.hasFilter ? (
          <a className="btn btn-ghost" href="/packages">
            Reset
          </a>
        ) : null}
      </form>

      {!data.ok && (
        <div className="catalog-alert" role="alert">
          <h2>Registry API unavailable</h2>
          <p>{data.error}</p>
          <p className="alert-meta">
            Fail-closed mode is active because <code>IVPKG_API_URL</code> is
            configured (HTTP {data.status}). Seed data is intentionally not
            substituted in production.
          </p>
        </div>
      )}

      {data.ok && data.packages.length === 0 && (
        <div className="catalog-empty">
          <h2>No matching packages</h2>
          <p>
            No indexed Blood packages matched <code>{data.emptyFilter}</code>.
          </p>
          <a className="btn btn-ghost" href="/packages">
            Show all packages
          </a>
        </div>
      )}

      {data.ok && data.packages.length > 0 && (
        <div className="catalog-list">
          {data.packages.map((pkg) => (
            <article className="pkg-card" key={pkg.fullId}>
              <div className="pkg-top">
                <div>
                  <h2 className="pkg-id">{pkg.fullId}</h2>
                  <div className="pkg-meta">
                    <span>v{pkg.version}</span>
                    <span>·</span>
                    <a href={pkg.repoHref}>repo {pkg.repoSlug}</a>
                    <span>·</span>
                    <span>Blood {pkg.toolchain}</span>
                    <span>·</span>
                    <span>{pkg.license}</span>
                  </div>
                </div>
                <div className="caps-row">
                  {pkg.pure ? (
                    <span className="pill pill-pure">caps: [] pure</span>
                  ) : (
                    pkg.caps.map((cap) => (
                      <span className="pill pill-cap" key={cap}>
                        .{cap}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <p className="pkg-summary">{pkg.summary}</p>
              <pre className="dep-snippet">
                <code>{pkg.depSnippet}</code>
              </pre>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
