#!/usr/bin/env bun
/** Validate IVKit's dual Blood + Bun workspace, Dockerfiles, Railway configs, docs, and architecture budgets. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import {
  checkArchitectureBudgets,
  discoverAgentsFiles,
  loadArchitectureBudget,
} from "./architecture-budget.ts";

// Portable downstream consumer skills whose inline `.blood` examples describe consumer projects, not ivkit internals.
const PORTABLE_SKILL_DIRS = new Set([
  "blood",
  "blood-state-machines",
  "flatline",
  "flatline-architecture",
  "flatline-patterns",
  "flatline-review",
]);

function toPosix(p: string): string {
  return p.split("\\").join("/");
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const ak = Object.keys(ao);
  const bk = Object.keys(bo);
  if (ak.length !== bk.length) return false;
  return ak.every(
    (k) => Object.prototype.hasOwnProperty.call(bo, k) && deepEqual(ao[k], bo[k]),
  );
}

function walkFiles(dir: string, skipDirs = new Set<string>()): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      out.push(...walkFiles(join(dir, entry.name), skipDirs));
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

function listMatchingFiles(
  dir: string,
  predicate: (name: string) => boolean,
): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && predicate(e.name))
    .map((e) => join(dir, e.name))
    .sort();
}

function field(manifest: string, key: string): string | null {
  const m = new RegExp(`^\\s*${key}:\\s*"([^"]+)"`, "m").exec(manifest);
  return m ? m[1]! : null;
}

export interface WorkspaceCheckSummary {
  bloodMembers: number;
  guidesChecked: number;
  errors: string[];
}

export function checkWorkspace(root: string): WorkspaceCheckSummary {
  const errors: string[] = [];
  const requireCondition = (condition: unknown, message: string): void => {
    if (!condition) errors.push(message);
  };
  const readText = (relOrAbs: string): string => {
    const full = relOrAbs.startsWith("/") ? relOrAbs : join(root, relOrAbs);
    return readFileSync(full, "utf8");
  };

  // 1. Blood workspace.blood + skill version + CI SHA-256 parity
  const workspace = readText("workspace.blood");
  const membersMatch = /members:\s*(\[[\s\S]*?\])/.exec(workspace);
  if (!membersMatch) throw new Error("Missing members array in workspace.blood");
  const members: string[] = JSON.parse(membersMatch[1]!);
  const toolchainMatch = /toolchain:\s*"([^"]+)"/.exec(workspace);
  if (!toolchainMatch) throw new Error("Missing toolchain in workspace.blood");
  const toolchain = toolchainMatch[1]!;

  requireCondition(
    toolchain === readText(".agents/skills/blood/.version").trim(),
    "Blood skill .version and workspace.blood toolchain differ",
  );
  requireCondition(
    new Set(members).size === members.length,
    "Duplicate workspace member in workspace.blood",
  );

  const ci = readText(".github/workflows/ci.yml");
  const pins: Record<string, string> = {};
  for (const m of ci.matchAll(
    /^  (BLOOD_(?:VERSION|LINUX_\w+_SHA256)): "([^"]+)"/gm,
  )) {
    pins[m[1]!] = m[2]!;
  }
  requireCondition(
    pins.BLOOD_VERSION === toolchain,
    "CI and workspace.blood Blood versions differ",
  );
  for (const arch of ["X86_64", "ARM64"] as const) {
    requireCondition(
      /^[a-f0-9]{64}$/.test(pins[`BLOOD_LINUX_${arch}_SHA256`] ?? ""),
      `Missing Linux ${arch} Blood SHA-256 checksum in CI`,
    );
  }

  // 2. Dockerfiles + Railway configs parity
  const bunCiMatch = /bun-version:\s*"([^"]+)"/.exec(ci);
  const ciBunVersion = bunCiMatch?.[1] ?? "";
  requireCondition(Boolean(ciBunVersion), "Missing bun-version pin in CI");

  for (const dockerfile of listMatchingFiles(root, (n) =>
    n.startsWith("Dockerfile"),
  )) {
    const build = readText(dockerfile);
    const name = basename(dockerfile);
    if (build.includes("install-blood-linux.sh")) {
      const args: Record<string, string> = {};
      for (const m of build.matchAll(/^ARG (BLOOD_\w+)=(\S+)$/gm)) {
        args[m[1]!] = m[2]!;
      }
      for (const [key, value] of Object.entries(pins)) {
        requireCondition(args[key] === value, `${name} and CI differ on ${key}`);
      }
      const lines = new Set(build.split(/\r?\n/));
      for (const member of members) {
        const parent = member.split("/")[0]!;
        requireCondition(
          lines.has(`COPY ${parent}/ ${parent}/`) ||
            lines.has(`COPY ${member}/ ${member}/`),
          `${name} does not copy Blood member ${member}`,
        );
      }
    }
    if (build.includes("oven/bun:")) {
      requireCondition(
        build.includes(`oven/bun:${ciBunVersion}-slim`),
        `${name} Bun image tag does not match CI bun-version (${ciBunVersion})`,
      );
    }
  }

  for (const railwayToml of listMatchingFiles(
    root,
    (n) => n.startsWith("railway.") && n.endsWith(".toml"),
  )) {
    const toml = readText(railwayToml);
    const name = basename(railwayToml);
    const dfMatch = /^dockerfilePath\s*=\s*"([^"]+)"/m.exec(toml);
    requireCondition(Boolean(dfMatch), `${name} is missing dockerfilePath`);
    if (dfMatch) {
      requireCondition(
        existsSync(join(root, dfMatch[1]!)),
        `${name} references missing Dockerfile ${dfMatch[1]!}`,
      );
    }
  }

  // 3. Root Bun workspace + single root bun.lock + apps/web parity
  const rootPkg = JSON.parse(readText("package.json")) as {
    version?: string;
    private?: boolean;
    workspaces?: string[];
  };
  const portal = JSON.parse(readText("apps/web/package.json")) as {
    name?: string;
    version?: string;
    private?: boolean;
    dependencies?: Record<string, unknown>;
    devDependencies?: Record<string, unknown>;
  };
  requireCondition(rootPkg.private === true, "Root package.json must be private");
  requireCondition(
    Array.isArray(rootPkg.workspaces) && rootPkg.workspaces.includes("apps/web"),
    "Root package.json workspaces must include apps/web",
  );
  requireCondition(portal.private === true, "Expected private web app in apps/web");
  requireCondition(
    rootPkg.version === portal.version,
    "Root package.json and apps/web/package.json versions differ",
  );
  requireCondition(existsSync(join(root, "bun.lock")), "Expected single root bun.lock");
  requireCondition(
    !existsSync(join(root, "apps/web/bun.lock")),
    "Nested apps/web/bun.lock is not permitted; use root bun.lock",
  );

  if (existsSync(join(root, "bun.lock"))) {
    const lockfile = Bun.JSONC.parse(readText("bun.lock")) as {
      workspaces?: Record<string, Record<string, unknown>>;
    };
    const lockedWeb = lockfile.workspaces?.["apps/web"] ?? {};
    for (const key of ["name", "dependencies", "devDependencies"] as const) {
      requireCondition(
        deepEqual(portal[key], lockedWeb[key]),
        `Root bun.lock apps/web workspace differs on ${key}`,
      );
    }
  }

  // 4. Blood member manifests, version parity, pure library caps, and dependency boundaries
  const skipDirs = new Set(["node_modules", ".vessel", "vendor"]);
  const manifests = new Map<string, string>();
  for (const area of ["apps", "packages"] as const) {
    for (const file of walkFiles(join(root, area), skipDirs)) {
      if (basename(file) === "package.blood") {
        const folder = toPosix(relative(root, dirname(file)));
        manifests.set(folder, readText(file));
      }
    }
  }
  requireCondition(manifests.size > 0, "Empty Blood workspace");

  const memberSet = new Set(members);
  const symDiff = [
    ...members.filter((m) => !manifests.has(m)),
    ...[...manifests.keys()].filter((k) => !memberSet.has(k)),
  ].sort();
  for (const folder of symDiff) {
    errors.push(
      `${folder} must be under apps/ or packages/ and listed in workspace.blood`,
    );
  }

  const names = new Map<string, string>();
  for (const [folder, manifest] of manifests) {
    const name = field(manifest, "name");
    requireCondition(Boolean(name), `Missing package name in ${folder}`);
    if (name) {
      requireCondition(!names.has(name), `Duplicate Blood package ${name}`);
      names.set(name, folder);
    }
    requireCondition(
      Boolean(field(manifest, "entry")) === folder.startsWith("apps/"),
      `${folder} must have an entry only if it is an application`,
    );
    requireCondition(
      field(manifest, "version") === portal.version,
      `${folder} and @ivkit/web versions differ`,
    );
    if (folder === "packages/core" || folder === "packages/store") {
      requireCondition(
        /^\s*caps:\s*\[\s*\]/m.test(manifest),
        `${folder} must keep caps: []`,
      );
    }
  }

  for (const [folder, manifest] of manifests) {
    for (const m of manifest.matchAll(
      /Dep\s*\{\s*name:\s*"([^"]+)",\s*source:\s*\.Path\s*\{\s*path:\s*"([^"]+)"/g,
    )) {
      const dep = m[1]!;
      const relPath = m[2]!;
      const resolvedTarget = resolve(root, folder, relPath);
      const target = names.get(dep);
      if (target && resolvedTarget === resolve(root, target)) {
        requireCondition(
          !(folder.startsWith("packages/") && target.startsWith("apps/")),
          `Library ${folder} depends on application ${dep}`,
        );
      } else {
        const relResolved = toPosix(relative(root, resolvedTarget));
        const vendorManifestPath = join(resolvedTarget, "package.blood");
        const inVendorSubmodule =
          /^vendor\/[^/]+(?:\/.+)?$/.test(relResolved) &&
          existsSync(vendorManifestPath) &&
          statSync(vendorManifestPath).isFile();
        const vendorName = inVendorSubmodule
          ? field(readText(vendorManifestPath), "name")
          : null;
        requireCondition(
          inVendorSubmodule && vendorName === dep,
          `${folder} cannot resolve ${dep} via ${relPath}`,
        );
      }
    }
  }

  // 5. Zero Python files and zero package-lock.json anywhere; pure-Markdown docs/
  const repoSkipDirs = new Set([
    ".git",
    "node_modules",
    ".vessel",
    "vendor",
    ".swarm",
    ".swarm-worktrees",
  ]);
  for (const file of walkFiles(root, repoSkipDirs).sort()) {
    const rel = toPosix(relative(root, file));
    if (file.endsWith(".py")) {
      errors.push(`Python file not permitted in repository: ${rel}`);
    }
    if (basename(file) === "package-lock.json") {
      errors.push(`Node package-lock.json not permitted in repository: ${rel}`);
    }
  }

  for (const file of walkFiles(join(root, "docs")).sort()) {
    if (!file.endsWith(".md")) {
      errors.push(`Non-Markdown file in docs/: ${toPosix(relative(root, file))}`);
    }
  }

  // 6. Markdown link checks & repo-local Blood path checks
  const budget = loadArchitectureBudget(root);
  const guides: string[] = [
    ...listMatchingFiles(root, (n) => n.endsWith(".md")),
    ...walkFiles(join(root, "docs")).filter((f) => f.endsWith(".md")).sort(),
    join(root, ".agents/README.md"),
  ];
  for (const rel of discoverAgentsFiles(root, budget.skipDirs)) {
    if (rel !== "AGENTS.md") guides.push(join(root, rel));
  }
  const skillsDir = join(root, ".agents/skills");
  if (existsSync(skillsDir)) {
    for (const dir of readdirSync(skillsDir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (dir.isDirectory()) {
        const skill = join(skillsDir, dir.name, "SKILL.md");
        if (existsSync(skill)) guides.push(skill);
      }
    }
  }

  for (const guide of guides) {
    const content = readText(guide);
    const relGuide = toPosix(relative(root, guide));
    const skillMatch = /^\.agents\/skills\/([^/]+)\/SKILL\.md$/.exec(relGuide);
    const isPortableSkill =
      skillMatch !== null && PORTABLE_SKILL_DIRS.has(skillMatch[1]!);

    if (
      basename(guide) !== "CHANGELOG.md" &&
      !relGuide.startsWith("docs/superpowers/") &&
      !isPortableSkill
    ) {
      const sources = new Set<string>();
      for (const m of content.matchAll(/\b(?:apps|packages)\/[\w./-]+\.blood\b/g)) {
        sources.add(m[0]);
      }
      for (const source of sources) {
        const full = join(root, source);
        const isFile = existsSync(full) && statSync(full).isFile();
        requireCondition(isFile, `${relGuide} references missing ${source}`);
      }
    }

    for (const m of content.matchAll(/\]\(([^)\s]+)\)/g)) {
      const label = m[1]!;
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(label)) continue;
      const rawPath = label.split("#", 1)[0]!.split("?", 1)[0]!;
      if (!rawPath || rawPath.startsWith("/")) continue;
      const target = resolve(dirname(guide), decodeURIComponent(rawPath));
      requireCondition(existsSync(target), `${relGuide} links to missing ${label}`);
    }
  }

  // 7. Reject stray ivpkg branding outside historical specs, vendor submodules, and validator files
  const brandSkipDirs = new Set([
    ".git",
    "node_modules",
    ".vessel",
    "vendor",
    ".swarm",
    ".swarm-worktrees",
    ".superpowers",
  ]);
  const brandExcludeFiles = new Set([
    "scripts/check-workspace.ts",
    "scripts/check-workspace.test.ts",
  ]);
  const strayBrandPattern = new RegExp("ivpkg", "i");
  for (const file of walkFiles(root, brandSkipDirs).sort()) {
    const rel = toPosix(relative(root, file));
    if (rel.startsWith("docs/superpowers/") || brandExcludeFiles.has(rel)) {
      continue;
    }
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    if (text.includes("\0")) continue;
    if (strayBrandPattern.test(text)) {
      errors.push(`Stray ivpkg brand reference found in ${rel}`);
    }
  }

  errors.push(...checkArchitectureBudgets(root, budget));

  return {
    bloodMembers: names.size,
    guidesChecked: guides.length,
    errors,
  };
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, "..");
  const result = checkWorkspace(root);
  if (result.errors.length > 0) {
    console.error(result.errors.join("\n"));
    process.exit(1);
  }
  console.log(
    `Checked ${result.bloodMembers} Blood members, root Bun workspace, Docker/Railway configs, pure-Markdown docs/, and ${result.guidesChecked} guides`,
  );
}
