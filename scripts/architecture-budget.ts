#!/usr/bin/env bun
/** Architecture budget validator for IVPkg. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";

export interface ArchitectureBudget {
  maxHandAuthoredLines: number;
  singleSystemSpecimenMaxLines: number;
  maxFlatCodeFilesPerDir: number;
  maxBloodPackageDepth: number;
  maxWebSrcDepth: number;
  rootAgentsMaxBytes: number;
  childAgentsMaxBytes: number;
  codeExtensions: string[];
  skipDirs: string[];
  generatedGlobs: string[];
  excludedGlobs: string[];
  flatRegistryDirs: string[];
  singleSystemSpecimens: string[];
  legacyAllowlist: Record<string, number>;
  legacyDenseDirAllowlist: Record<string, number>;
}

const DEFAULT_SKIP_DIRS = [
  ".git",
  "node_modules",
  ".vessel",
  "vendor",
  ".swarm",
  ".swarm-worktrees",
  ".superpowers",
] as const;

function toPosix(p: string): string {
  return p.split("\\").join("/");
}

function normalizeRelDir(p: string): string {
  const clean = toPosix(p).replace(/^\/+|\/+$/g, "");
  return clean === "" ? "." : clean;
}

function countLines(buf: string): number {
  return buf === "" ? 0 : buf.split("\n").length;
}

function compileGlobSegment(pattern: string): string {
  let out = "";
  let i = 0;
  while (i < pattern.length) {
    if (pattern[i] === "{") {
      let depth = 1;
      let j = i + 1;
      const parts: string[] = [];
      let start = j;
      while (j < pattern.length && depth > 0) {
        if (pattern[j] === "{") depth++;
        else if (pattern[j] === "}") depth--;
        if (depth === 1 && pattern[j] === ",") {
          parts.push(pattern.slice(start, j));
          start = j + 1;
        }
        j++;
      }
      if (depth === 0) {
        parts.push(pattern.slice(start, j - 1));
        out += `(?:${parts.map(compileGlobSegment).join("|")})`;
        i = j;
        continue;
      }
    }
    if (pattern.startsWith("**/", i)) {
      out += "(?:.+/)?";
      i += 3;
    } else if (pattern.startsWith("**", i)) {
      out += ".*";
      i += 2;
    } else if (pattern[i] === "*") {
      out += "[^/]*";
      i += 1;
    } else if (pattern[i] === "?") {
      out += "[^/]";
      i += 1;
    } else {
      out += pattern[i]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      i += 1;
    }
  }
  return out;
}

function compileGlobs(globs: readonly string[]): RegExp[] {
  return globs.map((g) => new RegExp(`^${compileGlobSegment(toPosix(g))}$`));
}

function matchesAny(relPath: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((re) => re.test(relPath));
}

function walkRepo(root: string, skipDirs: ReadonlySet<string>): string[] {
  const out: string[] = [];
  const visit = (dir: string): void => {
    if (!existsSync(dir)) return;
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) visit(join(dir, entry.name));
      } else if (entry.isFile()) {
        out.push(toPosix(relative(root, join(dir, entry.name))));
      }
    }
  };
  visit(root);
  return out;
}

function loadBloodMembers(root: string): string[] {
  const wsPath = join(root, "workspace.blood");
  if (!existsSync(wsPath)) return [];
  const ws = readFileSync(wsPath, "utf8");
  const match = /members:\s*(\[[\s\S]*?\])/.exec(ws);
  if (!match) return [];
  const raw: unknown = JSON.parse(match[1]!);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is string => typeof m === "string")
    .map((m) => normalizeRelDir(m))
    .filter((m) => m !== "apps/web" && m !== ".")
    .sort((a, b) => b.length - a.length);
}

function parseRootLinks(root: string, content: string): Set<string> {
  const linked = new Set<string>();
  for (const m of content.matchAll(/\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)) {
    const label = m[1]!;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(label)) continue;
    const rawPath = label.split("#", 1)[0]!.split("?", 1)[0]!;
    if (!rawPath || rawPath.startsWith("/")) continue;
    let decodedPath = rawPath;
    try {
      decodedPath = decodeURIComponent(rawPath);
    } catch {
      // Keep rawPath when link contains literal percent characters.
    }
    linked.add(toPosix(relative(root, resolve(root, decodedPath))));
  }
  return linked;
}

interface ScanMetrics {
  handAuthoredLines: Map<string, number>;
  dirCounts: Map<string, number>;
  depthErrors: string[];
}

function scanRepository(
  root: string,
  allFiles: readonly string[],
  budget: ArchitectureBudget,
): ScanMetrics {
  const codeExts = new Set(budget.codeExtensions);
  const excluded = compileGlobs(budget.excludedGlobs);
  const generated = compileGlobs(budget.generatedGlobs);
  const members = loadBloodMembers(root);

  const handAuthoredLines = new Map<string, number>();
  const dirCounts = new Map<string, number>();
  const depthErrors: string[] = [];

  for (const rel of allFiles) {
    if (!codeExts.has(extname(rel))) continue;
    if (matchesAny(rel, excluded)) continue;

    if (rel.startsWith("apps/web/src/")) {
      const depth = rel.slice("apps/web/src/".length).split("/").length - 1;
      if (depth > budget.maxWebSrcDepth) {
        depthErrors.push(
          `Web source depth ${depth} exceeds max ${budget.maxWebSrcDepth}: ${rel}`,
        );
      }
    } else {
      const member = members.find((m) => rel.startsWith(`${m}/`));
      if (member) {
        const depth = rel.slice(member.length + 1).split("/").length - 1;
        if (depth > budget.maxBloodPackageDepth) {
          depthErrors.push(
            `Blood package depth ${depth} exceeds max ${budget.maxBloodPackageDepth}: ${rel}`,
          );
        }
      }
    }

    if (matchesAny(rel, generated)) continue;

    const lines = countLines(readFileSync(join(root, rel), "utf8"));
    handAuthoredLines.set(rel, lines);

    const relDir = normalizeRelDir(dirname(rel));
    dirCounts.set(relDir, (dirCounts.get(relDir) ?? 0) + 1);
  }

  return { handAuthoredLines, dirCounts, depthErrors };
}

function checkRatchet(
  allowlist: Record<string, number>,
  actuals: ReadonlyMap<string, number>,
  threshold: number,
  exempt: ReadonlySet<string>,
  label: string,
  unit: string,
  errors: string[],
): void {
  for (const key of Object.keys(allowlist).sort()) {
    const cap = allowlist[key]!;
    const actual = actuals.get(key);
    if (actual === undefined || exempt.has(key)) {
      errors.push(`Stale or missing ${label} entry: ${key}`);
    } else if (actual <= threshold) {
      errors.push(
        `Stale ${label} entry ${key}: ${actual} ${unit} <= ${threshold} (remove from allowlist)`,
      );
    } else if (actual > cap) {
      errors.push(`${label} entry ${key} grew to ${actual} ${unit} (cap ${cap})`);
    }
  }
}

export function loadArchitectureBudget(root: string): ArchitectureBudget {
  const path = join(root, "scripts", "architecture-budget.json");
  return JSON.parse(readFileSync(path, "utf8")) as ArchitectureBudget;
}

export function discoverAgentsFiles(
  root: string,
  skipDirs: readonly string[] = DEFAULT_SKIP_DIRS,
): string[] {
  const skip = new Set(skipDirs);
  return walkRepo(root, skip).filter(
    (rel) => rel === "AGENTS.md" || rel.endsWith("/AGENTS.md"),
  );
}

export function checkArchitectureBudgets(
  root: string,
  budget: ArchitectureBudget,
): string[] {
  const errors: string[] = [];
  const skip = new Set(budget.skipDirs);
  const allFiles = walkRepo(root, skip);
  const { handAuthoredLines, dirCounts, depthErrors } = scanRepository(
    root,
    allFiles,
    budget,
  );
  errors.push(...depthErrors);

  const specimenSet = new Set(
    budget.singleSystemSpecimens.map((s) => toPosix(s).replace(/^\.\//, "")),
  );
  for (const specimen of [...specimenSet].sort()) {
    const full = join(root, specimen);
    if (!existsSync(full) || !statSync(full).isFile()) {
      errors.push(`Missing single-system specimen: ${specimen}`);
      continue;
    }
    const lines =
      handAuthoredLines.get(specimen) ?? countLines(readFileSync(full, "utf8"));
    if (lines > budget.singleSystemSpecimenMaxLines) {
      errors.push(
        `Single-system specimen ${specimen} has ${lines} lines (max ${budget.singleSystemSpecimenMaxLines})`,
      );
    }
  }

  for (const [rel, lines] of handAuthoredLines) {
    if (specimenSet.has(rel)) continue;
    if (Object.prototype.hasOwnProperty.call(budget.legacyAllowlist, rel)) continue;
    if (lines > budget.maxHandAuthoredLines) {
      errors.push(`${rel} has ${lines} lines (max ${budget.maxHandAuthoredLines})`);
    }
  }
  checkRatchet(
    budget.legacyAllowlist,
    handAuthoredLines,
    budget.maxHandAuthoredLines,
    specimenSet,
    "legacyAllowlist",
    "lines",
    errors,
  );

  const registrySet = new Set(budget.flatRegistryDirs.map(normalizeRelDir));
  for (const [relDir, count] of [...dirCounts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    if (registrySet.has(relDir)) continue;
    if (Object.prototype.hasOwnProperty.call(budget.legacyDenseDirAllowlist, relDir)) {
      continue;
    }
    if (count > budget.maxFlatCodeFilesPerDir) {
      errors.push(
        `Directory ${relDir} has ${count} flat code files (max ${budget.maxFlatCodeFilesPerDir})`,
      );
    }
  }
  checkRatchet(
    budget.legacyDenseDirAllowlist,
    dirCounts,
    budget.maxFlatCodeFilesPerDir,
    registrySet,
    "legacyDenseDirAllowlist",
    "files",
    errors,
  );

  const excluded = compileGlobs(budget.excludedGlobs);
  const agentsFiles = allFiles.filter(
    (rel) =>
      (rel === "AGENTS.md" || rel.endsWith("/AGENTS.md")) &&
      !matchesAny(rel, excluded),
  );
  let rootLinks = new Set<string>();
  if (agentsFiles.includes("AGENTS.md")) {
    const rootContent = readFileSync(join(root, "AGENTS.md"), "utf8");
    const rootBytes = Buffer.byteLength(rootContent, "utf8");
    if (rootBytes > budget.rootAgentsMaxBytes) {
      errors.push(
        `AGENTS.md is ${rootBytes} UTF-8 bytes (max ${budget.rootAgentsMaxBytes})`,
      );
    }
    rootLinks = parseRootLinks(root, rootContent);
  }

  for (const child of agentsFiles) {
    if (child === "AGENTS.md") continue;
    const bytes = Buffer.byteLength(readFileSync(join(root, child), "utf8"), "utf8");
    if (bytes > budget.childAgentsMaxBytes) {
      errors.push(`${child} is ${bytes} UTF-8 bytes (max ${budget.childAgentsMaxBytes})`);
    }
    if (!rootLinks.has(child)) {
      errors.push(`Orphan child AGENTS.md not linked from root AGENTS.md: ${child}`);
    }
  }

  return errors;
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, "..");
  const errors = checkArchitectureBudgets(root, loadArchitectureBudget(root));
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
}
