import type { ReactNode } from "react";
import "../src/styles/tokens.css";
import "../src/styles/global.css";
import "./layout.css";

// Keep the root layout strictly HTML-only so `/` and `/packages` ship 0 bytes
// of client JavaScript.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <meta name="theme-color" content="#0f0306" />
      <a href="#main-content" className="skip">
        Skip to content
      </a>
      <header className="masthead">
        <nav className="size nav-bar" aria-label="Primary">
          <a className="brand" href="/" rel="home">
            <span className="drop-mark" aria-hidden="true" />
            <span className="brand-word">ivpkg</span>
            <span className="brand-tld">.sh</span>
          </a>
          <div className="nav-links">
            <a href="/packages">Packages</a>
            <a href="/api/health">Status</a>
            <a href="https://ivkit.sh">ivkit.sh</a>
            <a href="https://github.com/ivkit">GitHub</a>
          </div>
        </nav>
      </header>
      <main id="main-content">{children}</main>
      <footer className="site-footer">
        <div className="size footer-row">
          <div className="footer-brand">
            <span className="drop-mark small" aria-hidden="true" />
            <span>
              <strong>ivpkg.sh</strong> — package-first Blood registry
            </span>
          </div>
          <div className="footer-links">
            <a href="/packages">Browse packages</a>
            <a href="https://ivkit.sh">IVKit packages</a>
            <a href="https://github.com/ivkit">github.com/ivkit</a>
          </div>
        </div>
      </footer>
    </>
  );
}
