import type { PageProps } from "vessel-react";
import { renderDepSnippet, SEED_PACKAGES } from "../src/server/catalog.server";
import "./page.css";

export const prerender = true;

export function load() {
  return {
    featured: SEED_PACKAGES.map((pkg) => ({
      ...pkg,
      depSnippet: renderDepSnippet(pkg),
    })),
  };
}

export default function HomePage({ data }: PageProps<typeof load>) {
  const { featured } = data;
  return (
    <>
      <title>ivkit.sh — Package Registry for Blood</title>
      <meta
        name="description"
        content="Package-first registry, capability inspector, and automated workspace discovery index for the Blood programming language."
      />
      <section className="hero">
        <div className="size hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Blood 0.0.28 · Package-first registry</span>
            <h1>Inspect every capability before a package enters your build.</h1>
            <p className="lead">
              <strong>ivkit.sh</strong> indexes installable <code>package.blood</code>{" "}
              manifests across single-package repositories and multi-package Blood
              workspaces — surfacing declared <code>caps</code>, toolchain targets,
              and ready-to-paste <code>.Git</code> dependency snippets.
            </p>
            <form className="search-bar" action="/packages" method="get" role="search">
              <label className="sr-only" htmlFor="home-search">
                Search Blood packages
              </label>
              <input
                id="home-search"
                name="q"
                type="search"
                placeholder="Search packages, repos, or capabilities (e.g. flatline.state, Clock)…"
                autoComplete="off"
              />
              <button className="btn btn-primary" type="submit">
                Search catalog
              </button>
            </form>
            <div className="hero-actions">
              <a className="btn btn-ghost" href="/packages">
                Browse all packages
              </a>
              <a className="btn btn-ghost" href="https://github.com/ivkit/ivkit">
                View on GitHub
              </a>
            </div>
          </div>

          <aside className="hero-panel" aria-label="Registry guarantees">
            <div className="panel-head">
              <span className="panel-title">Manifest verification model</span>
              <span className="pill pill-pure">0 B client JS</span>
            </div>
            <dl className="facts">
              <div>
                <dt>Package-first IDs</dt>
                <dd>
                  <code>ivkit/flatline.state</code> and{" "}
                  <code>ivkit/flatline.workflow</code> resolve independently while
                  grouping under <code>ivkit/flatline</code>.
                </dd>
              </div>
              <div>
                <dt>Capability badges</dt>
                <dd>
                  Distinguish pure <code>caps: []</code> libraries from packages
                  requesting <code>.Clock</code>, <code>.Fs</code>, or{" "}
                  <code>.Net</code>.
                </dd>
              </div>
              <div>
                <dt>Automated discovery</dt>
                <dd>
                  <code>ivkit-indexer</code> parses <code>workspace.blood</code> and
                  member <code>package.blood</code> files on schedule.
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      <section className="featured size" aria-labelledby="featured-heading">
        <div className="section-head">
          <div>
            <h2 id="featured-heading">Bootstrap IVKit packages</h2>
            <p>
              Core libraries from <a href="https://github.com/ivkit">IVKit</a> indexed
              with exact Blood <code>0.0.28</code> manifests.
            </p>
          </div>
          <a className="text-link" href="/packages">
            Open full catalog →
          </a>
        </div>

        <div className="pkg-grid">
          {featured.map((pkg) => {
            const fullId = `${pkg.id.owner}/${pkg.id.name}`;
            const pure = pkg.caps.length === 0;
            return (
              <article className="pkg-card" key={fullId}>
                <div className="pkg-top">
                  <div>
                    <h3 className="pkg-id">{fullId}</h3>
                    <div className="pkg-meta">
                      <span>v{pkg.version}</span>
                      <span>·</span>
                      <span>repo {pkg.repo_slug}</span>
                      <span>·</span>
                      <span>Blood {pkg.toolchain}</span>
                    </div>
                  </div>
                  <div className="caps-row">
                    {pure ? (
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
            );
          })}
        </div>
      </section>
    </>
  );
}
