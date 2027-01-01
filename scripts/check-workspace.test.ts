import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import {
  checkArchitectureBudgets,
  loadArchitectureBudget,
} from "./architecture-budget.ts";
import { checkWorkspace } from "./check-workspace.ts";

const ROOT = resolve(import.meta.dir, "..");

describe("IVPkg workspace and architecture validators", () => {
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
});
