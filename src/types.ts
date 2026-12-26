export type ProjectKind = 'single-app' | 'platform' | 'workspace' | 'unknown';

export type CliKind = 'pinx' | 'pinoox' | 'none';

export type AuditSeverity = 'error' | 'warning' | 'info';

export type AgentTarget =
  | 'antigravity'
  | 'cursor'
  | 'claude'
  | 'codex'
  | 'opencode'
  | 'vscode'
  | 'windsurf';

export interface WorkspaceManifest {
  name?: string;
  root?: string;
  mode?: string;
  port?: number;
  domain?: string;
  apps?: Record<string, unknown>;
  exclude?: string[];
}

export interface AppManifestSummary {
  package: string;
  path: string;
  relativePath: string;
  name?: string;
  title?: string;
  description?: string;
  developer?: string;
  versionName?: string;
  versionCode?: number;
  enable?: boolean;
  theme?: string;
  themeContext?: string;
  themeContexts?: Record<string, Record<string, unknown>>;
  lang?: string;
  frontend?: Record<string, unknown>;
  routerRoutes?: string[];
  flows?: string[];
  aliases?: Record<string, unknown>;
  auth?: Record<string, unknown>;
  access?: Record<string, unknown>;
  transport?: Record<string, unknown>;
  filesystem?: Record<string, unknown>;
  depends?: unknown;
  extends?: string[];
  subApps?: Record<string, unknown>;
  subappOnly?: boolean;
  allowedHosts?: string[];
  tablePrefix?: string;
  date?: unknown;
  boot?: unknown;
  bootGlobal?: boolean;
  lifecycle?: unknown;
  events?: unknown;
  pinx?: Record<string, unknown>;
  hasBootPhp: boolean;
  hasLifecyclePhp: boolean;
  hasSchedulePhp: boolean;
  hasBindingsPhp: boolean;
  hasTests: boolean;
  hasMigrations: boolean;
  rawKeys: string[];
}

export interface ProjectContext {
  root: string;
  kind: ProjectKind;
  cli: CliKind;
  cliBinary: string | null;
  pincorePath: string | null;
  pincoreVersion: string | null;
  docsPath: string | null;
  composerName: string | null;
  phpConstraint: string | null;
  pinooxPackages: Record<string, string>;
  workspaceManifest: WorkspaceManifest | null;
  apps: AppManifestSummary[];
  primaryPackage: string | null;
}

export interface ThemeInfo {
  package: string;
  name: string;
  path: string;
  relativePath: string;
  hasThemePhp: boolean;
  manifest: Record<string, unknown> | null;
  extends: string[];
  hasFrontendConfig: boolean;
  frontendConfig: Record<string, unknown> | null;
  profile: string | null;
  stack: string | null;
  entry: string | string[] | null;
  mount: string | null;
  devPort: number | null;
  hasPackageJson: boolean;
  vitePluginVersion: string | null;
  jsDependencies: string[];
  hasViteConfig: boolean;
  hasTwigMain: boolean;
  twigFileCount: number;
  hasBuiltManifest: boolean;
  hasHotFile: boolean;
  devJsonState: Record<string, unknown> | null;
  contexts: string[];
}

export interface RouteEntry {
  package: string;
  file: string;
  line: number;
  kind: 'route' | 'action' | 'collection' | 'group' | 'subApp' | 'fallback' | 'api';
  method?: string;
  path?: string;
  action?: string;
  name?: string;
  context?: string;
  flows?: string[];
  permission?: string;
  targetPackage?: string;
}

export interface ModelInfo {
  package: string;
  className: string;
  fqcn: string;
  file: string;
  extendsClass: string | null;
  usesPinooxBaseModel: boolean;
  table: string | null;
  primaryKey: string | null;
  explicitPackage: string | null;
  fillable: string[];
  casts: Record<string, string>;
  relations: Array<{ name: string; type: string; target?: string }>;
  isTableConstantsClass: boolean;
  constants?: Record<string, string>;
}

export interface MigrationColumnInfo {
  name: string;
  type: string;
  modifiers: string[];
}

export interface MigrationTableInfo {
  package: string;
  table: string;
  operation: 'create' | 'alter' | 'drop';
  file: string;
  columns: MigrationColumnInfo[];
  foreignKeys: string[];
  hasDown: boolean;
}

export interface DocEntry {
  slug: string;
  lang: 'en' | 'fa';
  category: string;
  title: string;
  headings: string[];
  summary: string;
  content: string;
  sourcePath: string;
}

export interface DocsIndex {
  generatedAt: string;
  sourceRoot: string;
  docs: DocEntry[];
}

export interface PincoreMethodSignature {
  name: string;
  signature: string;
  returnType: string;
  source: 'phpdoc' | 'method';
  description?: string;
}

export interface PincorePortalSymbol {
  name: string;
  fqcn: string;
  relativePath: string;
  description: string;
  seeTarget: string | null;
  methods: PincoreMethodSignature[];
}

export interface PincoreHelperSymbol {
  name: string;
  file: string;
  signature: string;
  returnType: string;
  description: string;
}

export interface PincoreClassSymbol {
  name: string;
  fqcn: string;
  category: 'flow' | 'model' | 'controller' | 'component';
  relativePath: string;
  extendsClass: string | null;
  description: string;
  methods: PincoreMethodSignature[];
}

export interface PincoreApiSnapshot {
  generatedAt: string;
  pincoreVersion: string | null;
  portals: PincorePortalSymbol[];
  helpers: PincoreHelperSymbol[];
  flows: PincoreClassSymbol[];
  models: PincoreClassSymbol[];
  coreClasses: PincoreClassSymbol[];
  stubs: string[];
  terminalCommands: string[];
}

export interface AuditFinding {
  ruleId: string;
  category:
    | 'routing'
    | 'http-request'
    | 'file-storage'
    | 'outbound-http'
    | 'config-path-url'
    | 'database-orm'
    | 'date-calendar'
    | 'architecture'
    | 'themes-frontend'
    | 'sub-app';
  severity: AuditSeverity;
  file: string;
  line: number;
  snippet: string;
  message: string;
  pinooxWay: string;
  docSlug?: string;
}

export interface AuditReport {
  scannedRoot: string;
  scannedFiles: number;
  summary: {
    errors: number;
    warnings: number;
    infos: number;
    score: number;
    passed: boolean;
  };
  findings: AuditFinding[];
}

export interface GuideTopic {
  id: string;
  title: string;
  keywords: string[];
  summary: string;
  preferenceOrder: string[];
  avoid: string[];
  docs: string[];
  pincoreSymbols: string[];
  cliCommands: {
    singleApp?: string[];
    platform?: string[];
    workspace?: string[];
  };
  codeExample: string;
  notes?: string[];
}

export interface BlueprintFile {
  relativePath: string;
  description: string;
  content: string;
}

export interface BlueprintResult {
  kind: string;
  projectKind: ProjectKind;
  packageName: string;
  namespace: string;
  cliCommands: string[];
  notes: string[];
  files: BlueprintFile[];
}
