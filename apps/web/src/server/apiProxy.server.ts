export const MAX_RESPONSE_BYTES = 1024 * 1024;
export const UPSTREAM_TIMEOUT_MS = 5000;

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,62}[A-Za-z0-9])?$/;
const PACKAGE_NAME_RE =
  /^[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?)*$/;
const FORBIDDEN_RAW_PATH_RE = /%2e|%2f|%5c|%00|%25|\\|\.\.|[\x00-\x1f\x7f]/i;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;

export interface ApiProxyOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

export type ProxyTargetResult =
  | { ok: true; upstreamPath: string; allowQuery: boolean }
  | { ok: false; status: 400 | 403; code: string; error: string };

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function resolveUpstreamOrigin(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = env.IVKIT_API_URL?.trim();
  if (!raw) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function validateProxyTarget(
  rawUrl: string,
  pathSegments: string[],
): ProxyTargetResult {
  const rawPathname = rawUrl.split("?")[0]?.split("#")[0] ?? "";
  const apiSuffix = rawPathname.replace(/^https?:\/\/[^/]+/, "");
  if (FORBIDDEN_RAW_PATH_RE.test(apiSuffix)) {
    return {
      ok: false,
      status: 400,
      code: "invalid_path",
      error: "Request path contains forbidden traversal or encoded characters.",
    };
  }

  for (const segment of pathSegments) {
    if (
      segment.length === 0 ||
      segment === "." ||
      segment === ".." ||
      FORBIDDEN_RAW_PATH_RE.test(segment)
    ) {
      return {
        ok: false,
        status: 400,
        code: "invalid_path",
        error: "Path segment failed validation.",
      };
    }
  }

  if (pathSegments.length === 1 && pathSegments[0] === "health") {
    return { ok: true, upstreamPath: "/health", allowQuery: false };
  }

  if (pathSegments.length === 1 && pathSegments[0] === "packages") {
    return { ok: true, upstreamPath: "/v1/packages", allowQuery: true };
  }

  if (pathSegments.length === 3 && pathSegments[0] === "packages") {
    const owner = pathSegments[1] ?? "";
    const name = pathSegments[2] ?? "";
    if (!OWNER_RE.test(owner) || !PACKAGE_NAME_RE.test(name) || name.length > 128) {
      return {
        ok: false,
        status: 400,
        code: "invalid_package_id",
        error: "Invalid owner or Blood package name.",
      };
    }
    return {
      ok: true,
      upstreamPath: `/v1/packages/${owner}/${name}`,
      allowQuery: false,
    };
  }

  return {
    ok: false,
    status: 403,
    code: "route_not_allowed",
    error: "Requested API route is not allowlisted.",
  };
}

function sanitizeQueryString(rawUrl: string): { ok: true; query: string } | { ok: false } {
  const url = new URL(rawUrl, "http://ivkit.local");
  const out = new URLSearchParams();
  for (const key of ["q", "repo"] as const) {
    const val = url.searchParams.get(key);
    if (val === null) continue;
    if (val.length > 128 || CONTROL_CHAR_RE.test(val)) {
      return { ok: false };
    }
    if (val.trim().length > 0) {
      out.set(key, val.trim());
    }
  }
  const encoded = out.toString();
  return { ok: true, query: encoded ? `?${encoded}` : "" };
}

async function readBoundedBody(
  response: Response,
  maxBytes: number,
): Promise<{ ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false }> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false };
  }
  if (!response.body) {
    return { ok: true, bytes: new Uint8Array(new ArrayBuffer(0)) };
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: merged };
}

export async function handleApiProxyRequest(
  request: Request,
  pathSegments: string[],
  options: ApiProxyOptions = {},
): Promise<Response> {
  if (request.method.toUpperCase() !== "GET") {
    return jsonResponse(405, {
      code: "method_not_allowed",
      error: "Only GET requests are supported on /api/v1/*.",
    });
  }

  const target = validateProxyTarget(request.url, pathSegments);
  if (!target.ok) {
    return jsonResponse(target.status, { code: target.code, error: target.error });
  }

  const origin = resolveUpstreamOrigin(options.env);
  if (!origin) {
    return jsonResponse(503, {
      code: "upstream_unconfigured",
      error: "IVKIT_API_URL is not configured.",
    });
  }

  let query = "";
  if (target.allowQuery) {
    const parsedQuery = sanitizeQueryString(request.url);
    if (!parsedQuery.ok) {
      return jsonResponse(400, {
        code: "invalid_query",
        error: "Query parameter is invalid.",
      });
    }
    query = parsedQuery.query;
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? UPSTREAM_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES;

  let upstream: Response;
  try {
    upstream = await fetchImpl(`${origin}${target.upstreamPath}${query}`, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return jsonResponse(502, {
      code: "upstream_unreachable",
      error: "Failed to reach upstream ivkit-api.",
    });
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return jsonResponse(502, {
      code: "upstream_redirect_rejected",
      error: "Upstream redirects are not permitted.",
    });
  }

  const bounded = await readBoundedBody(upstream, maxBytes);
  if (!bounded.ok) {
    return jsonResponse(502, {
      code: "upstream_response_too_large",
      error: "Upstream response exceeded maximum allowed size.",
    });
  }

  return new Response(bounded.bytes, {
    status: upstream.status,
    headers: {
      "content-type":
        upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
