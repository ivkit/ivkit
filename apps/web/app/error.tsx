import type { ErrorPageProps } from "vessel-react";

export default function PageError({ data }: ErrorPageProps) {
  return (
    <section className="size site-error" role="alert">
      <title>Page unavailable · ivpkg.sh</title>
      <h1>This page is unavailable</h1>
      <p>
        The registry portal encountered an unexpected error. Try reloading in a
        moment.
      </p>
      <div className="links">
        <a className="btn btn-primary" href="/packages">
          Browse packages
        </a>
        <a className="btn btn-ghost" href="/">
          Home
        </a>
      </div>
      <code>HTTP {data.status}</code>
    </section>
  );
}
