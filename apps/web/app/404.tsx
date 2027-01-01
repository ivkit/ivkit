import type { ErrorPageProps } from "vessel-react";

export default function NotFound({ data }: ErrorPageProps) {
  return (
    <section className="size site-error">
      <title>Page not found · ivkit.sh</title>
      <h1>Page not found</h1>
      <p>
        Check the address or search the indexed Blood package catalog on{" "}
        <code>ivkit.sh</code>.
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
