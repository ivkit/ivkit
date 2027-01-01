import { describe, expect, test } from "bun:test";
import {
  handleApiProxyRequest,
  validateProxyTarget,
} from "../src/server/apiProxy.server";
import { loadCatalog, renderDepSnippet, SEED_PACKAGES } from "../src/server/catalog.server";

describe("apiProxy.server allowlist and security boundaries", () => {
  test("allows dotted Blood package names without false rejection", () => {
    expect(
      validateProxyTarget("http://ivkit.sh/api/v1/packages/ivkit/flatline.state", [
        "packages",
        "ivkit",
        "flatline.state",
      ]),
    ).toEqual({
      ok: true,
      upstreamPath: "/v1/packages/ivkit/flatline.state",
      allowQuery: false,
    });

    expect(
      validateProxyTarget(
        "http://ivkit.sh/api/v1/packages/ivkit/flatline.workflow",
        ["packages", "ivkit", "flatline.workflow"],
      ),
    ).toEqual({
      ok: true,
      upstreamPath: "/v1/packages/ivkit/flatline.workflow",
      allowQuery: false,
    });
  });

  test("rejects traversal, encoded slashes, null bytes, and disallowed routes", () => {
    const cases: Array<[string, string[]]> = [
      ["http://ivkit.sh/api/v1/packages/ivkit/..%2fsecret", ["packages", "ivkit", "../secret"]],
      ["http://ivkit.sh/api/v1/packages/ivkit/%2e%2e", ["packages", "ivkit", ".."]],
      ["http://ivkit.sh/api/v1/packages/ivkit/flatline..state", ["packages", "ivkit", "flatline..state"]],
      ["http://ivkit.sh/api/v1/packages/ivkit/a%5cb", ["packages", "ivkit", "a\\b"]],
      ["http://ivkit.sh/api/v1/packages/ivkit/a%00b", ["packages", "ivkit", "a\0b"]],
      ["http://ivkit.sh/api/v1/admin/reset", ["admin", "reset"]],
      ["http://ivkit.sh/api/v1/packages/ivkit/flatline/extra", ["packages", "ivkit", "flatline", "extra"]],
    ];

    for (const [url, segments] of cases) {
      const res = validateProxyTarget(url, segments);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect([400, 403]).toContain(res.status);
      }
    }
  });

  test("rejects non-GET methods with 405 and returns 503 when IVKIT_API_URL is unset", async () => {
    const postResp = await handleApiProxyRequest(
      new Request("http://ivkit.sh/api/v1/packages", { method: "POST" }),
      ["packages"],
      { env: {} },
    );
    expect(postResp.status).toBe(405);

    const unconfigured = await handleApiProxyRequest(
      new Request("http://ivkit.sh/api/v1/packages", { method: "GET" }),
      ["packages"],
      { env: {} },
    );
    expect(unconfigured.status).toBe(503);
  });

  test("forwards allowlisted dotted package request and enforces response byte cap", async () => {
    let seenUrl = "";
    const okResp = await handleApiProxyRequest(
      new Request("http://ivkit.sh/api/v1/packages/ivkit/flatline.state"),
      ["packages", "ivkit", "flatline.state"],
      {
        env: { IVKIT_API_URL: "http://ivkit-api.railway.internal:8081/" },
        fetchImpl: async (input) => {
          seenUrl = String(input);
          return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        },
      },
    );
    expect(okResp.status).toBe(200);
    expect(seenUrl).toBe("http://ivkit-api.railway.internal:8081/v1/packages/ivkit/flatline.state");

    const hugeResp = await handleApiProxyRequest(
      new Request("http://ivkit.sh/api/v1/packages"),
      ["packages"],
      {
        env: { IVKIT_API_URL: "http://ivkit-api.railway.internal:8081" },
        maxBytes: 16,
        fetchImpl: async () =>
          new Response("x".repeat(64), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      },
    );
    expect(hugeResp.status).toBe(502);
  });
});

describe("catalog.server local seed vs production fail-closed semantics", () => {
  test("serves filtered seed entries when IVKIT_API_URL is unset", async () => {
    const all = await loadCatalog({ env: {} });
    expect(all.ok).toBe(true);
    if (all.ok) {
      expect(all.source).toBe("seed");
      expect(all.total).toBe(SEED_PACKAGES.length);
    }

    const filtered = await loadCatalog({ env: {}, query: "Clock" });
    expect(filtered.ok).toBe(true);
    if (filtered.ok) {
      expect(filtered.packages.map((p) => p.id.name)).toEqual(["flatline.workflow"]);
    }
  });

  test("fails closed without seed fallback when IVKIT_API_URL is set and upstream fails", async () => {
    const serverErr = await loadCatalog({
      env: { IVKIT_API_URL: "http://ivkit-api.railway.internal:8081" },
      fetchImpl: async () => new Response("internal error", { status: 500 }),
    });
    expect(serverErr.ok).toBe(false);
    if (!serverErr.ok) {
      expect(serverErr.status).toBe(500);
    }

    const netErr = await loadCatalog({
      env: { IVKIT_API_URL: "http://ivkit-api.railway.internal:8081" },
      fetchImpl: async () => {
        throw new Error("ECONNREFUSED");
      },
    });
    expect(netErr.ok).toBe(false);
    if (!netErr.ok) {
      expect(netErr.status).toBe(503);
    }
  });

  test("returns live API packages when IVKIT_API_URL succeeds and renders valid Dep snippets", async () => {
    const live = await loadCatalog({
      env: { IVKIT_API_URL: "http://ivkit-api.railway.internal:8081" },
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ packages: [SEED_PACKAGES[1]], total: 1 }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });
    expect(live.ok).toBe(true);
    if (live.ok) {
      expect(live.source).toBe("api");
      expect(live.packages.length).toBe(1);
      expect(renderDepSnippet(live.packages[0]!)).toContain('path: "packages/state"');
    }
  });
});
