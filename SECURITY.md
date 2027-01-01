# Security Policy

## Report a Vulnerability Privately

Use GitHub private vulnerability reporting on the IVPkg repository once
published, or contact the maintainers privately through
[IVKit](https://github.com/ivkit). Keep sensitive reports out of public
issues and pull requests.

Include the revision, IVPkg and Blood versions, affected service
(`ivpkg-web`, `ivpkg-api`, `ivpkg-indexer`, or `packages/*`), expected
behavior, and a minimal synthetic reproduction. Remove tokens, credentials,
database URLs, and private keys before sharing.

## Deployment Boundaries

- **Pre-alpha Blood TLS boundary:** IVPkg 0.1.0 targets the pre-alpha
  Blood `0.0.28` compiler whose crypto and TLS bindings remain unaudited.
  Terminate public HTTPS at Railway's edge proxy (or Cloudflare) and keep
  internal web-to-API traffic on Railway's private `*.railway.internal`
  network.
- **No silent production fallback:** When `IVPKG_API_URL` is configured,
  `apps/web` fails closed if upstream `ivpkg-api` is unreachable.
- **Strict input validation:** Reject path-traversal segments (`..`, `%2e`,
  `%2f`, `%5c`, null bytes, and control characters) in both `ivpkg.core`
  and `apps/web/src/server/apiProxy.server.ts`.
- Keep secrets, tokens, and environment files out of Git and Docker build
  contexts. See [docs/vessel.md](docs/vessel.md) and
  [docs/architecture.md](docs/architecture.md).
