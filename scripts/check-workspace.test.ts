import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  checkArchitectureBudgets,
  loadArchitectureBudget,
} from "./architecture-budget.ts";
import { checkWorkspace } from "./check-workspace.ts";

const ROOT = resolve(import.meta.dir, "..");
const TEMP_DIRS: string[] = [];
const COPY_SKIP = new Set([
  ".git",
  "node_modules",
  ".vessel",
  "vendor",
  ".swarm",
  ".swarm-worktrees",
  ".superpowers",
]);

function makeTempRepoCopy(): string {
  const dir = mkdtempSync(join(tmpdir(), "ivkit-workspace-test-"));
  TEMP_DIRS.push(dir);
  cpSync(ROOT, dir, {
    recursive: true,
    filter: (src) => {
      const name = src.split("/").pop() ?? "";
      return !COPY_SKIP.has(name);
    },
  });
  return dir;
}

afterEach(() => {
  while (TEMP_DIRS.length > 0) {
    const dir = TEMP_DIRS.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("IVKit workspace and architecture validators", () => {
  test("checkWorkspace passes with zero errors on the repository", () => {
    const result = checkWorkspace(ROOT);
    expect(result.errors).toEqual([]);
    expect(result.bloodMembers).toBe(4);
    expect(result.guidesChecked).toBeGreaterThanOrEqual(20);
  });

  test("architecture budget starts with empty legacy allowlists and passes cleanly", () => {
    const budget = loadArchitectureBudget(ROOT);
    expect(budget.legacyAllowlist).toEqual({});
    expect(budget.legacyDenseDirAllowlist).toEqual({});
    expect(checkArchitectureBudgets(ROOT, budget)).toEqual([]);
  });

  test("checkWorkspace rejects stray ivpkg references outside historical specs", () => {
    const dir = makeTempRepoCopy();
    writeFileSync(join(dir, "README.md"), "# IVKit\n\nLegacy ivpkg reference.\n", "utf8");
    mkdirSync(join(dir, "docs/superpowers"), { recursive: true });
    writeFileSync(
      join(dir, "docs/superpowers/historical-note.md"),
      "Historical ivpkg reference is allowed here.\n",
      "utf8",
    );

    const result = checkWorkspace(dir);
    expect(
      result.errors.some((e) => e.includes("README.md") && e.toLowerCase().includes("ivpkg")),
    ).toBe(true);
    expect(
      result.errors.some((e) => e.includes("docs/superpowers/historical-note.md")),
    ).toBe(false);
  });

  test("checkWorkspace allows Blood .Path dependencies resolving inside vendor submodules", () => {
    const dir = makeTempRepoCopy();
    mkdirSync(join(dir, "vendor/claret/lib"), { recursive: true });
    writeFileSync(
      join(dir, "vendor/claret/lib/package.blood"),
      'Package {\n    name: "claret"\n    version: "0.1.0"\n    caps: []\n}\n',
      "utf8",
    );
    const apiManifestPath = join(dir, "apps/api/package.blood");
    const apiManifest = readFileSync(apiManifestPath, "utf8");
    writeFileSync(
      apiManifestPath,
      apiManifest.replace(
        'Dep { name: "ivkit.store", source: .Path { path: "../../packages/store" } }',
        'Dep { name: "ivkit.store", source: .Path { path: "../../packages/store" } }\n        Dep { name: "claret", source: .Path { path: "../../vendor/claret/lib" } }',
      ),
      "utf8",
    );

    const result = checkWorkspace(dir);
    expect(result.errors.filter((e) => e.includes("claret"))).toEqual([]);
  });
});
