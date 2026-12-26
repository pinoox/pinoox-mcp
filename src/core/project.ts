import fs from 'node:fs';
import path from 'node:path';
import type { AppManifestSummary, CliKind, ProjectContext, ProjectKind, WorkspaceManifest } from '../types.js';
import { parsePhpReturnArray } from './php-parser.js';

function fileExists(p: string): boolean {
  try {
    return fs.existsSync(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function dirExists(p: string): boolean {
  try {
    return fs.existsSync(p) && fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readJsonSafe<T = Record<string, unknown>>(filePath: string): T | null {
  try {
    if (!fileExists(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function asRecord(val: unknown): Record<string, unknown> | undefined {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return undefined;
}

function asStringArray(val: unknown): string[] | undefined {
  if (Array.isArray(val)) {
    return val.map((v) => String(v));
  }
  if (typeof val === 'string' && val.trim()) {
    return [val.trim()];
  }
  return undefined;
}

export function parseAppManifest(appDir: string, projectRoot: string): AppManifestSummary | null {
  const appPhp = path.join(appDir, 'app.php');
  if (!fileExists(appPhp)) return null;

  const rawSource = fs.readFileSync(appPhp, 'utf8');
  const parsed = parsePhpReturnArray(rawSource);
  const pkg = typeof parsed['package'] === 'string' && parsed['package'].trim() ? parsed['package'].trim() : path.basename(appDir);

  const routerRec = asRecord(parsed['router']);
  const tableRec = asRecord(parsed['table']);
  const dbRec = asRecord(parsed['database']);
  const themeContextsRec = asRecord(parsed['theme-contexts']);
  let themeContexts: Record<string, Record<string, unknown>> | undefined;
  if (themeContextsRec) {
    themeContexts = {};
    for (const [k, v] of Object.entries(themeContextsRec)) {
      const rec = asRecord(v);
      if (rec) themeContexts[k] = rec;
    }
  }

  const migrationsDir = path.join(appDir, 'database', 'migrations');
  const hasMigrations =
    dirExists(migrationsDir) && fs.readdirSync(migrationsDir).some((f) => f.endsWith('.php'));

  const testsDir = path.join(appDir, 'tests');
  const hasTests = dirExists(testsDir) && fs.readdirSync(testsDir).length > 0;

  return {
    package: pkg,
    path: appDir,
    relativePath: path.relative(projectRoot, appDir).replace(/\\/g, '/') || '.',
    name: typeof parsed['name'] === 'string' ? parsed['name'] : undefined,
    title: typeof parsed['title'] === 'string' ? parsed['title'] : undefined,
    description: typeof parsed['description'] === 'string' ? parsed['description'] : undefined,
    developer: typeof parsed['developer'] === 'string' ? parsed['developer'] : undefined,
    versionName: typeof parsed['version-name'] === 'string' ? parsed['version-name'] : undefined,
    versionCode: typeof parsed['version-code'] === 'number' ? parsed['version-code'] : undefined,
    enable: typeof parsed['enable'] === 'boolean' ? parsed['enable'] : true,
    theme: typeof parsed['theme'] === 'string' ? parsed['theme'] : undefined,
    themeContext: typeof parsed['theme-context'] === 'string' ? parsed['theme-context'] : undefined,
    themeContexts,
    lang: typeof parsed['lang'] === 'string' ? parsed['lang'] : undefined,
    frontend: asRecord(parsed['frontend']),
    routerRoutes: asStringArray(routerRec?.['routes']),
    flows: asStringArray(parsed['flow']),
    aliases: asRecord(parsed['alias']),
    auth: asRecord(parsed['auth']),
    access: asRecord(parsed['access']),
    transport: asRecord(parsed['transport']),
    filesystem: asRecord(parsed['filesystem']),
    depends: parsed['depends'],
    extends: asStringArray(parsed['extends']),
    subApps: asRecord(parsed['sub_apps']),
    subappOnly: typeof parsed['subapp_only'] === 'boolean' ? parsed['subapp_only'] : undefined,
    allowedHosts: asStringArray(parsed['allowed_hosts']),
    tablePrefix:
      typeof tableRec?.['prefix'] === 'string'
        ? tableRec['prefix']
        : typeof dbRec?.['prefix'] === 'string'
          ? dbRec['prefix']
          : undefined,
    date: parsed['date'],
    boot: parsed['boot'],
    bootGlobal: typeof parsed['boot-global'] === 'boolean' ? parsed['boot-global'] : undefined,
    lifecycle: parsed['lifecycle'],
    events: parsed['events'],
    pinx: asRecord(parsed['pinx']),
    hasBootPhp: fileExists(path.join(appDir, 'boot.php')),
    hasLifecyclePhp: fileExists(path.join(appDir, 'lifecycle.php')),
    hasSchedulePhp: fileExists(path.join(appDir, 'schedule.php')),
    hasBindingsPhp: fileExists(path.join(appDir, 'bindings.php')),
    hasTests,
    hasMigrations,
    rawKeys: Object.keys(parsed),
  };
}

function detectPincoreVersion(root: string, pincorePath: string | null): string | null {
  // 1. composer.lock (most accurate installed version)
  const lockPaths = [
    path.join(root, 'composer.lock'),
    path.join(root, '.pinx-workspace', 'composer.lock'),
  ];
  for (const lockPath of lockPaths) {
    const lock = readJsonSafe<{ packages?: Array<{ name: string; version: string }> }>(lockPath);
    const found = lock?.packages?.find((p) => p.name === 'pinoox/pincore');
    if (found?.version) return found.version;
  }

  // 2. composer.json constraint
  const composer = readJsonSafe<{ require?: Record<string, string> }>(path.join(root, 'composer.json'));
  if (composer?.require?.['pinoox/pincore']) return composer.require['pinoox/pincore'];

  // 3. pincore composer.json
  if (pincorePath) {
    const coreComposer = readJsonSafe<{ version?: string; extra?: { 'branch-alias'?: Record<string, string> } }>(
      path.join(pincorePath, 'composer.json'),
    );
    return coreComposer?.version ?? coreComposer?.extra?.['branch-alias']?.['dev-master'] ?? null;
  }

  return null;
}

function collectPinooxPackages(root: string): {
  composerName: string | null;
  phpConstraint: string | null;
  packages: Record<string, string>;
} {
  const packages: Record<string, string> = {};
  const composer = readJsonSafe<{
    name?: string;
    require?: Record<string, string>;
    'require-dev'?: Record<string, string>;
  }>(path.join(root, 'composer.json'));

  const lock = readJsonSafe<{
    packages?: Array<{ name: string; version: string }>;
    'packages-dev'?: Array<{ name: string; version: string }>;
  }>(path.join(root, 'composer.lock'));

  const allReq = { ...(composer?.require ?? {}), ...(composer?.['require-dev'] ?? {}) };
  for (const [k, v] of Object.entries(allReq)) {
    if (k.startsWith('pinoox/')) packages[k] = v;
  }

  for (const pkg of [...(lock?.packages ?? []), ...(lock?.['packages-dev'] ?? [])]) {
    if (pkg.name.startsWith('pinoox/')) packages[pkg.name] = pkg.version;
  }

  return {
    composerName: composer?.name ?? null,
    phpConstraint: composer?.require?.['php'] ?? null,
    packages,
  };
}

function resolvePincorePath(root: string): string | null {
  const envCore = process.env['PINOOX_CORE_PATH'];
  const candidates = [
    path.join(root, 'vendor', 'pinoox', 'pincore'),
    path.join(root, 'pincore'),
    path.join(root, '.pinx-workspace', 'vendor', 'pinoox', 'pincore'),
    envCore ? path.resolve(envCore) : '',
  ].filter(Boolean);

  for (const c of candidates) {
    if (dirExists(c) && (dirExists(path.join(c, 'Portal')) || fileExists(path.join(c, 'composer.json')))) {
      return c;
    }
  }

  // In a workspace, check sibling apps' vendor/pinoox/pincore
  try {
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const candidate = path.join(root, entry.name, 'vendor', 'pinoox', 'pincore');
      if (dirExists(candidate) && dirExists(path.join(candidate, 'Portal'))) {
        return candidate;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

function resolveDocsPath(root: string): string | null {
  const envDocs = process.env['PINOOX_DOCS_PATH'];
  const candidates = [
    envDocs ? path.resolve(envDocs) : '',
    path.join(root, 'packages', 'docs'),
    path.join(root, 'docs', 'pinoox'),
  ].filter(Boolean);

  for (const c of candidates) {
    if (dirExists(c) && (dirExists(path.join(c, 'en')) || dirExists(path.join(c, 'fa')))) {
      return c;
    }
  }
  return null;
}

/**
 * Resolve the effective project root from explicit argument, PINOOX_ROOT env, or cwd.
 */
export function resolveProjectRoot(explicitPath?: string): string {
  const raw = explicitPath?.trim() || process.env['PINOOX_ROOT']?.trim() || process.cwd();
  return path.resolve(raw);
}

/**
 * Inspect any directory and classify it as:
 * - `workspace` (`pinx.workspace.json` or multi-app sibling directory with `.pinx-workspace`)
 * - `platform` (`pinoox` binary + `apps/` directory, or `pincore/` + `apps/`)
 * - `single-app` (`app.php` at root)
 * - `unknown`
 */
export function detectProject(explicitPath?: string): ProjectContext {
  const root = resolveProjectRoot(explicitPath);

  let kind: ProjectKind = 'unknown';
  let cli: CliKind = 'none';
  let cliBinary: string | null = null;
  let workspaceManifest: WorkspaceManifest | null = null;
  const apps: AppManifestSummary[] = [];

  const hasWorkspaceJson = fileExists(path.join(root, 'pinx.workspace.json'));
  const hasWorkspaceRuntime = dirExists(path.join(root, '.pinx-workspace'));
  const hasRootAppPhp = fileExists(path.join(root, 'app.php'));
  const hasPlatformPinooxBin = fileExists(path.join(root, 'pinoox'));
  const hasAppsDir = dirExists(path.join(root, 'apps'));
  const hasPinxBin = fileExists(path.join(root, 'bin', 'pinx'));
  const hasVendorPinxBin = fileExists(path.join(root, 'vendor', 'pinoox', 'pinx-cli', 'bin', 'pinx'));
  const resolvedPinxBin = hasPinxBin
    ? path.join(root, 'bin', 'pinx')
    : hasVendorPinxBin
      ? path.join(root, 'vendor', 'pinoox', 'pinx-cli', 'bin', 'pinx')
      : 'pinx';

  if (hasWorkspaceJson || (hasWorkspaceRuntime && !hasRootAppPhp)) {
    kind = 'workspace';
    workspaceManifest = readJsonSafe<WorkspaceManifest>(path.join(root, 'pinx.workspace.json'));
    cli = 'pinx';
    cliBinary = resolvedPinxBin;

    // Discover sibling apps
    if (dirExists(root)) {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        if (workspaceManifest?.exclude?.includes(entry.name)) continue;
        const subDir = path.join(root, entry.name);
        const manifest = parseAppManifest(subDir, root);
        if (manifest) apps.push(manifest);
      }
    }
  } else if (hasRootAppPhp) {
    kind = 'single-app';
    cli = 'pinx';
    cliBinary = resolvedPinxBin;
    const manifest = parseAppManifest(root, root);
    if (manifest) apps.push(manifest);

    // Also include linked external apps under apps/ if present
    if (hasAppsDir) {
      for (const entry of fs.readdirSync(path.join(root, 'apps'), { withFileTypes: true })) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
        const linkedDir = path.join(root, 'apps', entry.name);
        const linked = parseAppManifest(linkedDir, root);
        if (linked && linked.package !== manifest?.package) {
          apps.push(linked);
        }
      }
    }
  } else if (hasPlatformPinooxBin || (hasAppsDir && (dirExists(path.join(root, 'pincore')) || dirExists(path.join(root, 'vendor', 'pinoox', 'pincore'))))) {
    kind = 'platform';
    cli = 'pinoox';
    cliBinary = hasPlatformPinooxBin ? path.join(root, 'pinoox') : null;

    if (hasAppsDir) {
      for (const entry of fs.readdirSync(path.join(root, 'apps'), { withFileTypes: true })) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
        const appDir = path.join(root, 'apps', entry.name);
        const manifest = parseAppManifest(appDir, root);
        if (manifest) apps.push(manifest);
      }
    }
  } else if (dirExists(root)) {
    // Check if directory contains sibling Pinoox apps (implicit workspace without pinx.workspace.json)
    const discovered: AppManifestSummary[] = [];
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const manifest = parseAppManifest(path.join(root, entry.name), root);
      if (manifest) discovered.push(manifest);
    }
    if (discovered.length >= 2) {
      kind = 'workspace';
      cli = 'pinx';
      cliBinary = 'pinx';
      apps.push(...discovered);
    }
  }

  apps.sort((a, b) => a.package.localeCompare(b.package));

  const pincorePath = resolvePincorePath(root);
  const pincoreVersion = detectPincoreVersion(root, pincorePath);
  const docsPath = resolveDocsPath(root);
  const composerInfo = collectPinooxPackages(root);

  let primaryPackage: string | null = null;
  if (kind === 'single-app') {
    primaryPackage = apps.find((a) => a.relativePath === '.')?.package ?? apps[0]?.package ?? null;
  } else if (kind === 'workspace' && workspaceManifest?.root) {
    primaryPackage = workspaceManifest.root;
  } else if (apps.length === 1) {
    primaryPackage = apps[0]!.package;
  }

  return {
    root,
    kind,
    cli,
    cliBinary,
    pincorePath,
    pincoreVersion,
    docsPath,
    composerName: composerInfo.composerName,
    phpConstraint: composerInfo.phpConstraint,
    pinooxPackages: composerInfo.packages,
    workspaceManifest,
    apps,
    primaryPackage,
  };
}

/**
 * Find a target app inside a detected project (defaults to the single-app root or workspace root).
 */
export function resolveTargetApp(project: ProjectContext, packageName?: string): AppManifestSummary | null {
  if (packageName) {
    const exact = project.apps.find((a) => a.package === packageName);
    if (exact) return exact;
    const byFolder = project.apps.find((a) => path.basename(a.path) === packageName);
    if (byFolder) return byFolder;
    return null;
  }
  if (project.primaryPackage) {
    return project.apps.find((a) => a.package === project.primaryPackage) ?? project.apps[0] ?? null;
  }
  return project.apps[0] ?? null;
}
