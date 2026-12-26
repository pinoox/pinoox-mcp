import fs from 'node:fs';
import path from 'node:path';
import type {
  AppManifestSummary,
  MigrationTableInfo,
  ModelInfo,
  ProjectContext,
  RouteEntry,
  ThemeInfo,
} from '../types.js';
import { runPinooxCli } from './cli-bridge.js';
import { parseMigrationFile, parseModelFile, parsePhpReturnArray, parseRouteFile } from './php-parser.js';
import { getPincoreApi } from './pincore-api.js';
import { resolveTargetApp } from './project.js';

function walkDir(dir: string, filter?: (fullPath: string) => boolean, maxDepth = 6, depth = 0): string[] {
  if (depth > maxDepth || !fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'vendor' || entry.name === '.git' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkDir(full, filter, maxDepth, depth + 1));
    } else if (!filter || filter(full)) {
      out.push(full);
    }
  }
  return out;
}

function readJsonSafe<T = Record<string, unknown>>(p: string): T | null {
  try {
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  } catch {
    return null;
  }
}

function flattenKeys(obj: unknown, prefix = '', depth = 0): string[] {
  if (depth > 4 || !obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const full = prefix ? `${prefix}.${k}` : k;
    keys.push(full);
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full, depth + 1));
    }
  }
  return keys;
}

function selectApps(project: ProjectContext, packageName?: string): AppManifestSummary[] {
  if (packageName) {
    const app = resolveTargetApp(project, packageName);
    return app ? [app] : [];
  }
  return project.apps;
}

export function getProjectInfo(project: ProjectContext): Record<string, unknown> {
  return {
    root: project.root,
    kind: project.kind,
    cli: project.cli,
    cliBinary: project.cliBinary,
    primaryPackage: project.primaryPackage,
    pincorePath: project.pincorePath,
    pincoreVersion: project.pincoreVersion,
    docsPath: project.docsPath,
    composerName: project.composerName,
    phpConstraint: project.phpConstraint,
    pinooxPackages: project.pinooxPackages,
    workspaceManifest: project.workspaceManifest,
    appCount: project.apps.length,
    apps: project.apps.map((a) => ({
      package: a.package,
      name: a.name ?? a.title,
      relativePath: a.relativePath,
      version: a.versionName,
      versionCode: a.versionCode,
      enable: a.enable,
      theme: a.theme,
      themeContexts: a.themeContexts ? Object.keys(a.themeContexts) : [],
      frontendStack: a.frontend?.['stack'] ?? null,
      frontendProfile: a.frontend?.['profile'] ?? null,
      depends: a.depends ?? null,
      transport: a.transport ?? null,
      subApps: a.subApps ? Object.keys(a.subApps) : [],
      subappOnly: a.subappOnly ?? false,
    })),
  };
}

export function readAppManifestDetails(
  project: ProjectContext,
  packageName?: string,
): Record<string, unknown> | { error: string } {
  const app = resolveTargetApp(project, packageName);
  if (!app) {
    return {
      error: packageName
        ? `App "${packageName}" not found in project ${project.root}. Available: ${project.apps.map((a) => a.package).join(', ') || 'none'}`
        : `No Pinoox app found in ${project.root}.`,
    };
  }

  const themes = getFrontendInfo(project, app.package);
  return {
    manifest: app,
    themes: themes.themes,
    portCollisions: themes.portCollisions,
  };
}

export async function listRoutes(
  project: ProjectContext,
  options?: { packageName?: string; includeLiveCli?: boolean },
): Promise<{
  package: string | 'all';
  staticRoutes: RouteEntry[];
  cliActions?: unknown;
  cliError?: string;
}> {
  const targetApps = selectApps(project, options?.packageName);
  const staticRoutes: RouteEntry[] = [];

  for (const app of targetApps) {
    const routesDir = path.join(app.path, 'routes');
    const routeFiles = walkDir(routesDir, (f) => f.endsWith('.php'));
    const bootFile = path.join(app.path, 'boot.php');
    if (fs.existsSync(bootFile)) routeFiles.push(bootFile);

    for (const file of routeFiles) {
      const rel = path.relative(project.root, file).replace(/\\/g, '/');
      const src = fs.readFileSync(file, 'utf8');
      staticRoutes.push(...parseRouteFile(src, app.package, rel));
    }
  }

  let cliActions: unknown;
  let cliError: string | undefined;

  if (options?.includeLiveCli) {
    const targetApp = resolveTargetApp(project, options?.packageName);
    const args =
      project.kind === 'platform' && targetApp
        ? [targetApp.package, '--json']
        : ['--json'];
    const res = await runPinooxCli(project, project.cli === 'pinx' ? 'routes' : 'route:actions', args, {
      appPath: project.kind === 'workspace' ? targetApp?.path : undefined,
      timeoutMs: 12_000,
    });
    if (res.ok && res.json) {
      cliActions = res.json;
    } else if (!res.ok) {
      cliError = res.error ?? res.stderr;
    }
  }

  return {
    package: options?.packageName ?? (targetApps.length === 1 ? targetApps[0]!.package : 'all'),
    staticRoutes,
    ...(cliActions !== undefined ? { cliActions } : {}),
    ...(cliError ? { cliError } : {}),
  };
}

export function listModels(project: ProjectContext, packageName?: string): { models: ModelInfo[] } {
  const targetApps = selectApps(project, packageName);
  const models: ModelInfo[] = [];

  for (const app of targetApps) {
    const dirs = [path.join(app.path, 'Model'), path.join(app.path, 'Models')];
    for (const dir of dirs) {
      for (const file of walkDir(dir, (f) => f.endsWith('.php'))) {
        const rel = path.relative(project.root, file).replace(/\\/g, '/');
        const parsed = parseModelFile(fs.readFileSync(file, 'utf8'), app.package, rel);
        if (parsed) models.push(parsed);
      }
    }
    const dbTablesFile = path.join(app.path, 'database', 'Tables.php');
    if (fs.existsSync(dbTablesFile)) {
      const rel = path.relative(project.root, dbTablesFile).replace(/\\/g, '/');
      const parsed = parseModelFile(fs.readFileSync(dbTablesFile, 'utf8'), app.package, rel);
      if (parsed) models.push(parsed);
    }
  }

  return { models };
}

export function getDbSchema(
  project: ProjectContext,
  packageName?: string,
): {
  tables: MigrationTableInfo[];
  tableSummary: Record<string, { package: string; columns: string[]; foreignKeys: string[]; files: string[] }>;
} {
  const targetApps = selectApps(project, packageName);
  const tables: MigrationTableInfo[] = [];

  for (const app of targetApps) {
    const migDir = path.join(app.path, 'database', 'migrations');
    const files = walkDir(migDir, (f) => f.endsWith('.php')).sort();
    for (const file of files) {
      const rel = path.relative(project.root, file).replace(/\\/g, '/');
      tables.push(...parseMigrationFile(fs.readFileSync(file, 'utf8'), app.package, rel));
    }
  }

  const tableSummary: Record<string, { package: string; columns: string[]; foreignKeys: string[]; files: string[] }> = {};
  for (const entry of tables) {
    const key = `${entry.package}:${entry.table}`;
    if (!tableSummary[key]) {
      tableSummary[key] = { package: entry.package, columns: [], foreignKeys: [], files: [] };
    }
    const bucket = tableSummary[key]!;
    if (!bucket.files.includes(entry.file)) bucket.files.push(entry.file);
    for (const col of entry.columns) {
      const label = `${col.name} (${col.type})`;
      if (!bucket.columns.includes(label)) bucket.columns.push(label);
    }
    for (const fk of entry.foreignKeys) {
      if (!bucket.foreignKeys.includes(fk)) bucket.foreignKeys.push(fk);
    }
  }

  return { tables, tableSummary };
}

export async function getMigrationStatus(
  project: ProjectContext,
  packageName?: string,
): Promise<Record<string, unknown>> {
  const targetApp = resolveTargetApp(project, packageName);
  const targetApps = selectApps(project, packageName);

  const staticFiles = targetApps.map((app) => {
    const migDir = path.join(app.path, 'database', 'migrations');
    const files = fs.existsSync(migDir)
      ? fs
          .readdirSync(migDir)
          .filter((f) => f.endsWith('.php'))
          .sort()
      : [];
    return { package: app.package, count: files.length, files };
  });

  const args: string[] = [];
  if (project.kind === 'platform') {
    args.push(targetApp ? targetApp.package : '--all');
  } else if (packageName && targetApp && targetApp.relativePath !== '.') {
    args.push(targetApp.package);
  }

  const cli = await runPinooxCli(project, 'migrate:status', args, {
    appPath: project.kind === 'workspace' ? targetApp?.path : undefined,
    timeoutMs: 12_000,
  });

  return {
    cliAvailable: cli.ok,
    cliCommand: cli.command,
    cliOutput: cli.stdout || cli.stderr || null,
    staticMigrations: staticFiles,
  };
}

export function listConfigKeys(
  project: ProjectContext,
  packageName?: string,
): { configs: Array<{ scope: string; name: string; file: string; keys: string[] }> } {
  const configs: Array<{ scope: string; name: string; file: string; keys: string[] }> = [];

  const scanConfigDir = (dir: string, scope: string) => {
    if (!fs.existsSync(dir)) return;
    for (const file of walkDir(dir, (f) => f.endsWith('.php'), 2)) {
      const base = path.basename(file);
      const name = base.replace(/\.config\.php$/, '').replace(/\.php$/, '');
      const parsed = parsePhpReturnArray(fs.readFileSync(file, 'utf8'));
      configs.push({
        scope,
        name,
        file: path.relative(project.root, file).replace(/\\/g, '/'),
        keys: flattenKeys(parsed),
      });
    }
  };

  if (project.kind === 'platform') {
    scanConfigDir(path.join(project.root, 'platform'), 'platform');
    if (project.pincorePath) {
      scanConfigDir(path.join(project.pincorePath, 'config'), 'pincore');
    }
  } else if (project.kind === 'workspace') {
    scanConfigDir(path.join(project.root, '.pinx-workspace', 'platform'), 'workspace');
  }

  for (const app of selectApps(project, packageName)) {
    scanConfigDir(path.join(app.path, 'config'), app.package);
  }

  return { configs };
}

export function listEnvKeys(
  project: ProjectContext,
  packageName?: string,
): {
  note: string;
  files: Array<{ file: string; keys: Array<{ key: string; hasValue: boolean }> }>;
} {
  const candidates = new Set<string>([
    path.join(project.root, '.env'),
    path.join(project.root, '.env.example'),
    path.join(project.root, '.pinx-workspace', '.env'),
  ]);

  for (const app of selectApps(project, packageName)) {
    candidates.add(path.join(app.path, '.env'));
    candidates.add(path.join(app.path, '.env.example'));
  }

  const files: Array<{ file: string; keys: Array<{ key: string; hasValue: boolean }> }> = [];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    const keys: Array<{ key: string; hasValue: boolean }> = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      keys.push({ key, hasValue: val.length > 0 && val !== '""' && val !== "''" });
    }
    files.push({
      file: path.relative(project.root, filePath).replace(/\\/g, '/'),
      keys,
    });
  }

  return {
    note: 'Secret values are intentionally omitted. Only key names and presence are returned.',
    files,
  };
}

export function getFrontendInfo(
  project: ProjectContext,
  packageName?: string,
): {
  themes: ThemeInfo[];
  portCollisions: Array<{ port: number; themes: string[] }>;
} {
  const targetApps = selectApps(project, packageName);
  const themes: ThemeInfo[] = [];

  for (const app of targetApps) {
    const themeRoot = path.join(app.path, 'theme');
    if (!fs.existsSync(themeRoot)) continue;

    // Map theme folder -> contexts from app.php theme-contexts
    const themeToContexts = new Map<string, string[]>();
    if (app.themeContexts) {
      for (const [ctxName, ctxCfg] of Object.entries(app.themeContexts)) {
        const tName = typeof ctxCfg['theme'] === 'string' ? ctxCfg['theme'] : ctxName;
        const arr = themeToContexts.get(tName) ?? [];
        arr.push(ctxName);
        themeToContexts.set(tName, arr);
      }
    }

    for (const entry of fs.readdirSync(themeRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const themeDir = path.join(themeRoot, entry.name);
      const themePhpPath = path.join(themeDir, 'theme.php');
      const feConfigPath = path.join(themeDir, 'frontend.config.php');
      const pkgJsonPath = path.join(themeDir, 'package.json');
      const devJsonPath = path.join(themeDir, '.pinoox', 'dev.json');
      const manifestPath = path.join(themeDir, 'dist', '.vite', 'manifest.json');
      const hotFilePath = path.join(themeDir, 'dist', 'hot');

      const hasThemePhp = fs.existsSync(themePhpPath);
      const manifest = hasThemePhp ? parsePhpReturnArray(fs.readFileSync(themePhpPath, 'utf8')) : null;

      const rawExtends = manifest?.['extends'];
      const extendsList = Array.isArray(rawExtends)
        ? rawExtends.map(String)
        : typeof rawExtends === 'string'
          ? [rawExtends]
          : [];

      const hasFrontendConfig = fs.existsSync(feConfigPath);
      const frontendConfig = hasFrontendConfig ? parsePhpReturnArray(fs.readFileSync(feConfigPath, 'utf8')) : null;

      const hasPackageJson = fs.existsSync(pkgJsonPath);
      const pkgJson = readJsonSafe<{
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      }>(pkgJsonPath);
      const allJsDeps = { ...(pkgJson?.dependencies ?? {}), ...(pkgJson?.devDependencies ?? {}) };

      const viteConfigExists =
        fs.existsSync(path.join(themeDir, 'vite.config.js')) ||
        fs.existsSync(path.join(themeDir, 'vite.config.ts')) ||
        fs.existsSync(path.join(themeDir, 'vite.config.mjs'));

      let devPort: number | null = null;
      const devCfg = frontendConfig?.['dev'] as Record<string, unknown> | undefined;
      if (typeof devCfg?.['port'] === 'number') {
        devPort = devCfg['port'];
      } else if (viteConfigExists) {
        const vcFile = ['vite.config.js', 'vite.config.ts', 'vite.config.mjs']
          .map((f) => path.join(themeDir, f))
          .find((f) => fs.existsSync(f));
        if (vcFile) {
          const vcSrc = fs.readFileSync(vcFile, 'utf8');
          const portM = /\bport\s*:\s*(\d{4,5})/.exec(vcSrc);
          if (portM) devPort = Number.parseInt(portM[1]!, 10);
        }
      }

      const twigFiles = walkDir(themeDir, (f) => f.endsWith('.twig'), 4);

      const ctxFrontend = app.themeContexts
        ? Object.values(app.themeContexts).find((c) => c['theme'] === entry.name)?.['frontend'] as
            | Record<string, unknown>
            | undefined
        : undefined;

      const profile =
        (typeof frontendConfig?.['profile'] === 'string' ? frontendConfig['profile'] : null) ??
        (typeof ctxFrontend?.['profile'] === 'string' ? ctxFrontend['profile'] : null) ??
        (typeof app.frontend?.['profile'] === 'string' ? app.frontend['profile'] : null) ??
        (viteConfigExists ? 'hybrid' : 'twig');

      const stack =
        (typeof frontendConfig?.['stack'] === 'string' ? frontendConfig['stack'] : null) ??
        (typeof ctxFrontend?.['stack'] === 'string' ? ctxFrontend['stack'] : null) ??
        (typeof app.frontend?.['stack'] === 'string' ? app.frontend['stack'] : null) ??
        (allJsDeps['vue'] ? 'vue' : allJsDeps['react'] ? 'react' : allJsDeps['svelte'] ? 'svelte' : viteConfigExists ? 'vite' : 'twig');

      const entryVal =
        (frontendConfig?.['entry'] as string | string[] | undefined) ??
        (frontendConfig?.['entries'] as string | string[] | undefined) ??
        null;

      themes.push({
        package: app.package,
        name: entry.name,
        path: themeDir,
        relativePath: path.relative(project.root, themeDir).replace(/\\/g, '/'),
        hasThemePhp,
        manifest,
        extends: extendsList,
        hasFrontendConfig,
        frontendConfig,
        profile,
        stack,
        entry: entryVal,
        mount: typeof frontendConfig?.['mount'] === 'string' ? frontendConfig['mount'] : null,
        devPort,
        hasPackageJson,
        vitePluginVersion: allJsDeps['@pinooxhq/vite-plugin'] ?? null,
        jsDependencies: Object.keys(allJsDeps).sort(),
        hasViteConfig: viteConfigExists,
        hasTwigMain: fs.existsSync(path.join(themeDir, 'main.twig')),
        twigFileCount: twigFiles.length,
        hasBuiltManifest: fs.existsSync(manifestPath),
        hasHotFile: fs.existsSync(hotFilePath),
        devJsonState: readJsonSafe(devJsonPath),
        contexts: themeToContexts.get(entry.name) ?? [],
      });
    }
  }

  // Detect Vite dev port collisions
  const portMap = new Map<number, string[]>();
  for (const t of themes) {
    if (t.devPort !== null) {
      const list = portMap.get(t.devPort) ?? [];
      list.push(`${t.package}/${t.name}`);
      portMap.set(t.devPort, list);
    }
  }
  const portCollisions = [...portMap.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([port, list]) => ({ port, themes: list }));

  return { themes, portCollisions };
}

export async function runProjectDoctor(
  project: ProjectContext,
  options?: { packageName?: string; skipDb?: boolean; skipFrontend?: boolean },
): Promise<Record<string, unknown>> {
  const targetApp = resolveTargetApp(project, options?.packageName);
  const args: string[] = ['--json'];
  if (options?.skipDb) args.push('--skip-db');
  if (options?.skipFrontend) args.push('--skip-frontend');

  if (project.kind === 'workspace') {
    const wsDeps = await runPinooxCli(project, 'ws:deps', ['--json'], { timeoutMs: 15_000 });
    const wsLs = await runPinooxCli(project, 'ws:ls', ['--json'], { timeoutMs: 15_000 });
    return {
      mode: 'workspace',
      workspaceList: wsLs.json ?? wsLs.stdout,
      workspaceDeps: wsDeps.json ?? wsDeps.stdout,
      ok: wsLs.ok && wsDeps.ok,
    };
  }

  if (project.kind === 'platform' && targetApp) {
    args.unshift(targetApp.package);
  }

  const res = await runPinooxCli(project, 'doctor', args, { timeoutMs: 18_000 });
  const feInfo = getFrontendInfo(project, options?.packageName);

  return {
    ok: res.ok,
    command: res.command,
    report: res.json ?? res.stdout ?? res.stderr,
    staticChecks: {
      projectKind: project.kind,
      pincoreDetected: Boolean(project.pincorePath),
      pincoreVersion: project.pincoreVersion,
      themePortCollisions: feInfo.portCollisions,
      themesMissingManifest: feInfo.themes.filter((t) => !t.hasThemePhp).map((t) => t.relativePath),
    },
  };
}

export async function getPinkerStatus(project: ProjectContext, packageName?: string): Promise<Record<string, unknown>> {
  const targetApp = resolveTargetApp(project, packageName);
  const args = project.kind === 'platform' && targetApp ? [targetApp.package] : [];
  const res = await runPinooxCli(project, 'pinker:status', args, {
    appPath: project.kind === 'workspace' ? targetApp?.path : undefined,
    timeoutMs: 12_000,
  });

  const pinkerDirs = [
    path.join(project.root, 'pinker'),
    path.join(project.root, '.pinx-workspace', 'pinker'),
    ...(targetApp ? [path.join(targetApp.path, 'pinker')] : []),
  ].filter((d) => fs.existsSync(d));

  return {
    ok: res.ok,
    command: res.command,
    output: res.stdout || res.stderr || null,
    pinkerDirectories: pinkerDirs.map((d) => ({
      path: path.relative(project.root, d).replace(/\\/g, '/') || 'pinker',
      files: walkDir(d, undefined, 4).slice(0, 60).map((f) => path.relative(d, f).replace(/\\/g, '/')),
    })),
  };
}

export function readLogEntries(
  project: ProjectContext,
  options?: { lines?: number; level?: string; search?: string; packageName?: string },
): {
  logFiles: string[];
  entries: Array<{ file: string; line: number; text: string }>;
} {
  const limit = Math.min(Math.max(options?.lines ?? 60, 1), 300);
  const logDirs = new Set<string>([
    path.join(project.root, 'storage', 'logs'),
    path.join(project.root, '.pinx-workspace', 'storage', 'logs'),
  ]);

  for (const app of selectApps(project, options?.packageName)) {
    logDirs.add(path.join(app.path, 'storage', 'logs'));
  }

  const foundFiles: Array<{ file: string; mtime: number }> = [];
  for (const dir of logDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.log')) continue;
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isFile()) foundFiles.push({ file: full, mtime: stat.mtimeMs });
    }
  }
  foundFiles.sort((a, b) => b.mtime - a.mtime);

  const levelUpper = options?.level?.toUpperCase().trim();
  const searchLower = options?.search?.toLowerCase().trim();
  const entries: Array<{ file: string; line: number; text: string }> = [];

  for (const item of foundFiles.slice(0, 3)) {
    const raw = fs.readFileSync(item.file, 'utf8');
    const allLines = raw.split(/\r?\n/);
    const rel = path.relative(project.root, item.file).replace(/\\/g, '/');

    for (let i = allLines.length - 1; i >= 0 && entries.length < limit; i--) {
      const text = allLines[i]!;
      if (!text.trim()) continue;
      if (levelUpper && !text.toUpperCase().includes(levelUpper)) continue;
      if (searchLower && !text.toLowerCase().includes(searchLower)) continue;
      entries.push({ file: rel, line: i + 1, text: text.slice(0, 800) });
    }
  }

  entries.reverse();
  return {
    logFiles: foundFiles.map((f) => path.relative(project.root, f.file).replace(/\\/g, '/')),
    entries,
  };
}

export async function listCliCommands(project: ProjectContext): Promise<Record<string, unknown>> {
  const { snapshot } = getPincoreApi(project.pincorePath);
  const cli = await runPinooxCli(project, 'list', ['--format=json'], { timeoutMs: 12_000 });

  if (cli.ok && cli.json && typeof cli.json === 'object') {
    const data = cli.json as { commands?: Array<{ name: string; description?: string; hidden?: boolean }> };
    if (Array.isArray(data.commands)) {
      return {
        source: 'live-cli',
        cli: project.cli,
        count: data.commands.filter((c) => !c.hidden).length,
        commands: data.commands
          .filter((c) => !c.hidden)
          .map((c) => ({ name: c.name, description: c.description ?? '' })),
      };
    }
  }

  return {
    source: 'bundled-catalog',
    cli: project.cli,
    pinxShorthands: [
      'pinx new <name>',
      'pinx setup',
      'pinx dev [--no-frontend|--network]',
      'pinx doctor [--json|--skip-db|--skip-frontend]',
      'pinx make <controller|model|migration|patch|portal|form-request|seeder|test> <Name>',
      'pinx migrate / migrate:st / migrate:rb / migrate:cr <name>',
      'pinx routes [--json|--validate]',
      'pinx fe:info / fe:i / fe:d / fe:b / fe:w / fe:sc --stack=vue|react|twig',
      'pinx pinker:st / pinker:rb / pinker:df',
      'pinx test',
      'pinx app:link <path> [--route=/x] / app:unlink <pkg>',
      'pinx ws:ls / ws:deps / ws:sync / ws:dev / ws:run <cmd>',
      'pinx build / release --bump=patch / deploy <host>',
    ],
    pincoreCommands: snapshot.terminalCommands,
  };
}

export function readProjectFileSafe(
  project: ProjectContext,
  relativeOrAbsolutePath: string,
  options?: { startLine?: number; endLine?: number },
): { ok: boolean; path?: string; totalLines?: number; content?: string; error?: string } {
  const resolved = path.isAbsolute(relativeOrAbsolutePath)
    ? path.resolve(relativeOrAbsolutePath)
    : path.resolve(project.root, relativeOrAbsolutePath);

  const allowedRoots = [project.root, project.pincorePath, project.docsPath]
    .filter((r): r is string => Boolean(r))
    .map((r) => path.resolve(r).toLowerCase());

  const resolvedLower = resolved.toLowerCase();
  const isInsideAllowed = allowedRoots.some(
    (root) => resolvedLower === root || resolvedLower.startsWith(root + path.sep),
  );

  if (!isInsideAllowed) {
    return { ok: false, error: `Access denied: "${resolved}" is outside the active Pinoox project root.` };
  }

  const base = path.basename(resolved).toLowerCase();
  if (base === '.env' || (base.startsWith('.env.') && !base.endsWith('.example'))) {
    return {
      ok: false,
      error: 'Direct reading of .env files is blocked to protect secrets. Use `list_env_keys` instead.',
    };
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return { ok: false, error: `File not found: ${resolved}` };
  }

  const stat = fs.statSync(resolved);
  if (stat.size > 1024 * 1024) {
    return { ok: false, error: `File too large (${stat.size} bytes). Use startLine/endLine on smaller files.` };
  }

  const lines = fs.readFileSync(resolved, 'utf8').split(/\r?\n/);
  const start = Math.max(1, options?.startLine ?? 1);
  const end = Math.min(lines.length, options?.endLine ?? Math.min(lines.length, start + 399));
  const slice = lines.slice(start - 1, end);

  return {
    ok: true,
    path: resolved,
    totalLines: lines.length,
    content: slice.map((l, idx) => `${start + idx}: ${l}`).join('\n'),
  };
}
