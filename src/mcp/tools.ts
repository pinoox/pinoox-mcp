import path from 'node:path';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { auditCodeSnippet, auditPinooxPath } from '../core/auditor.js';
import { type BlueprintKind, generateBlueprint } from '../core/blueprints.js';
import { ALLOWED_READONLY_CLI_COMMANDS, runPinooxCli } from '../core/cli-bridge.js';
import { fetchPinooxDoc, searchPinooxDocs } from '../core/docs-engine.js';
import { resolvePinooxGuide } from '../core/guide-engine.js';
import {
  getDbSchema,
  getFrontendInfo,
  getMigrationStatus,
  getPinkerStatus,
  getProjectInfo,
  listCliCommands,
  listConfigKeys,
  listEnvKeys,
  listModels,
  listRoutes,
  readAppManifestDetails,
  readLogEntries,
  readProjectFileSafe,
  runProjectDoctor,
} from '../core/introspect.js';
import { inspectPincoreApi } from '../core/pincore-api.js';
import { detectProject } from '../core/project.js';

export interface ServerRuntimeConfig {
  defaultRoot?: string;
  defaultDocsPath?: string;
  defaultCorePath?: string;
}

function jsonResult(data: unknown, isError = false) {
  return {
    isError,
    content: [
      {
        type: 'text' as const,
        text: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function registerPinooxTools(server: McpServer, cfg: ServerRuntimeConfig): void {
  const resolveProject = (projectPath?: string) => detectProject(projectPath || cfg.defaultRoot);
  const resolveDocs = (projectDocs?: string | null) => projectDocs || cfg.defaultDocsPath || null;
  const resolveCore = (projectCore?: string | null) => projectCore || cfg.defaultCorePath || null;

  // 1. project_info
  server.registerTool(
    'project_info',
    {
      title: 'Pinoox Project Info',
      description:
        'Detect the Pinoox project kind (single-app, platform, or multi-app workspace), pincore version, installed Pinoox packages, CLI binary, apps, themes, and stacks. Always call this first when starting work in a Pinoox project.',
      inputSchema: {
        projectPath: z.string().optional().describe('Optional path to Pinoox project root (defaults to PINOOX_ROOT or cwd).'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(getProjectInfo(project));
    },
  );

  // 2. list_apps
  server.registerTool(
    'list_apps',
    {
      title: 'List Pinoox Apps',
      description:
        'List all Pinoox apps in a platform, multi-app workspace, or single-app project (including linked apps), with versions, themes, contexts, depends, transport, and sub-apps.',
      inputSchema: {
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult({
        projectKind: project.kind,
        root: project.root,
        count: project.apps.length,
        apps: project.apps,
      });
    },
  );

  // 3. read_app_manifest
  server.registerTool(
    'read_app_manifest',
    {
      title: 'Read App Manifest (app.php)',
      description:
        'Parse and return full structured details of an app manifest (`app.php`), its themes, theme-contexts, flows, aliases, transport, auth, filesystem, sub-apps, and Vite port collision checks.',
      inputSchema: {
        packageName: z.string().optional().describe('App package name (optional in single-app projects).'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      const data = readAppManifestDetails(project, packageName);
      return jsonResult(data, 'error' in data);
    },
  );

  // 4. list_routes
  server.registerTool(
    'list_routes',
    {
      title: 'List App Routes & Actions',
      description:
        'Inspect routes, collections, theme contexts, sub-app mounts, fallbacks, API endpoints, and named actions across routes/**/*.php and boot.php (with optional live CLI routes --json).',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        includeLiveCli: z
          .boolean()
          .optional()
          .default(false)
          .describe('Also execute `pinx routes --json` / `php pinoox route:actions --json` for live resolved actions.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, includeLiveCli, projectPath }) => {
      const project = resolveProject(projectPath);
      const res = await listRoutes(project, { packageName, includeLiveCli });
      return jsonResult(res);
    },
  );

  // 5. list_models
  server.registerTool(
    'list_models',
    {
      title: 'List Eloquent Models & Table Constants',
      description:
        'List all Eloquent models under Model/ (checking whether they extend Pinoox\\Component\\Database\\Model), their table names, fillable fields, casts, relationships, and Table constants.',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(listModels(project, packageName));
    },
  );

  // 6. db_schema
  server.registerTool(
    'db_schema',
    {
      title: 'Inspect Database Schema (Migrations)',
      description:
        'Inspect logical tables, columns, foreign keys, and down() coverage parsed from database/migrations/*.php.',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(getDbSchema(project, packageName));
    },
  );

  // 7. migration_status
  server.registerTool(
    'migration_status',
    {
      title: 'Migration Status',
      description: 'Check migration state via `pinx migrate:status` / `php pinoox migrate:status` plus static migration list.',
      inputSchema: {
        packageName: z.string().optional().describe('Target app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(await getMigrationStatus(project, packageName));
    },
  );

  // 8. list_config_keys
  server.registerTool(
    'list_config_keys',
    {
      title: 'List Config Files & Keys',
      description: 'List all *.config.php files and their dot-notation keys across app/platform/pincore without exposing secret values.',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(listConfigKeys(project, packageName));
    },
  );

  // 9. list_env_keys
  server.registerTool(
    'list_env_keys',
    {
      title: 'List Environment Variable Keys',
      description: 'List environment variable key names and set/unset status from .env and .env.example (secret values are never returned).',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(listEnvKeys(project, packageName));
    },
  );

  // 10. frontend_info
  server.registerTool(
    'frontend_info',
    {
      title: 'Inspect Themes, Contexts & Vite Frontend',
      description:
        'Inspect all themes under theme/*: theme.php manifest & extends, frontend.config.php profile/stack/mount/dev.port, @pinooxhq/vite-plugin version, Twig count, built manifest, HMR dev.json state, theme-contexts mapping, and Vite port collisions.',
      inputSchema: {
        packageName: z.string().optional().describe('Filter by app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(getFrontendInfo(project, packageName));
    },
  );

  // 11. project_doctor
  server.registerTool(
    'project_doctor',
    {
      title: 'Pinoox Project Doctor',
      description:
        'Run `pinx doctor --json` / `php pinoox doctor --json` (or `ws:deps` + `ws:ls` for workspaces) plus static checks for theme manifests and Vite port collisions.',
      inputSchema: {
        packageName: z.string().optional().describe('Target app package name.'),
        skipDb: z.boolean().optional().default(true).describe('Skip live DB connectivity check (default true for fast diagnostics).'),
        skipFrontend: z.boolean().optional().default(false).describe('Skip frontend checks.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ packageName, skipDb, skipFrontend, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(await runProjectDoctor(project, { packageName, skipDb, skipFrontend }));
    },
  );

  // 12. pinker_status
  server.registerTool(
    'pinker_status',
    {
      title: 'Pinker Cache Status',
      description: 'Inspect Pinker bake cache status and override files.',
      inputSchema: {
        packageName: z.string().optional().describe('Target app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(await getPinkerStatus(project, packageName));
    },
  );

  // 13. read_log_entries
  server.registerTool(
    'read_log_entries',
    {
      title: 'Read Pinoox Logs',
      description: 'Read recent log entries from storage/logs/*.log with optional level and search filters.',
      inputSchema: {
        lines: z.number().int().min(1).max(300).optional().default(60).describe('Max lines to return.'),
        level: z.string().optional().describe('Filter by log level (ERROR, WARNING, INFO, DEBUG).'),
        search: z.string().optional().describe('Case-insensitive substring search filter.'),
        packageName: z.string().optional().describe('Optional app package name.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ lines, level, search, packageName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(readLogEntries(project, { lines, level, search, packageName }));
    },
  );

  // 14. list_cli_commands
  server.registerTool(
    'list_cli_commands',
    {
      title: 'List Pinoox / Pinx CLI Commands',
      description: 'List official CLI commands available in the current Pinoox project (`pinx` or `php pinoox`).',
      inputSchema: {
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(await listCliCommands(project));
    },
  );

  // 15. read_project_file
  server.registerTool(
    'read_project_file',
    {
      title: 'Read Project File (Sandboxed)',
      description:
        'Safely read a source file inside the active Pinoox project, pincore, or docs (blocks .env secret files).',
      inputSchema: {
        filePath: z.string().describe('Relative path from project root, or absolute path inside project/pincore/docs.'),
        startLine: z.number().int().min(1).optional().describe('1-based start line.'),
        endLine: z.number().int().min(1).optional().describe('1-based end line.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ filePath, startLine, endLine, projectPath }) => {
      const project = resolveProject(projectPath);
      const res = readProjectFileSafe(project, filePath, { startLine, endLine });
      return jsonResult(res, !res.ok);
    },
  );

  // 16. run_cli
  server.registerTool(
    'run_cli',
    {
      title: 'Run Read-Only Pinoox/Pinx CLI',
      description: `Execute an allowlisted read-only/diagnostic CLI command (${[...ALLOWED_READONLY_CLI_COMMANDS].slice(0, 14).join(', ')}, ...) in the project root.`,
      inputSchema: {
        command: z.string().describe('CLI command name (e.g. "doctor", "routes", "app:deps", "ws:ls", "fe:info", "migrate:status").'),
        args: z.array(z.string()).optional().default([]).describe('Safe arguments/flags (e.g. ["--json"]).'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ command, args, projectPath }) => {
      const project = resolveProject(projectPath);
      const res = await runPinooxCli(project, command, args);
      return jsonResult(res, !res.ok);
    },
  );

  // 17. search_docs
  server.registerTool(
    'search_docs',
    {
      title: 'Search Official Pinoox Documentation',
      description:
        'Search Pinoox 3.x documentation offline (or live local packages/docs) in English ("en") or Persian ("fa") for routers, controllers, flows, files, themes, Vite, Sub-Apps, Transport, Pinx CLI, Eloquent, testing, and Pinroll.',
      inputSchema: {
        query: z.string().describe('Search terms (English or Persian), e.g. "file upload thumbnail", "theme contexts", "subApp lazy context".'),
        lang: z.enum(['en', 'fa', 'all']).optional().default('en').describe('Documentation language.'),
        category: z.string().optional().describe('Optional category filter: start, basic, database, eloquent-orm, advanced, deploy, examples, test, faq.'),
        limit: z.number().int().min(1).max(20).optional().default(8),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ query, lang, category, limit, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(
        searchPinooxDocs(query, {
          lang,
          category,
          limit,
          localDocsRoot: resolveDocs(project.docsPath),
        }),
      );
    },
  );

  // 18. fetch_doc
  server.registerTool(
    'fetch_doc',
    {
      title: 'Fetch Pinoox Documentation Page',
      description:
        'Retrieve full Markdown content (or a specific heading section) of a Pinoox documentation page by slug (e.g. "advanced/file-management", "basic/theme-contexts", "start/pinx-cli").',
      inputSchema: {
        doc: z.string().describe('Doc slug or path, e.g. "advanced/file-management", "basic/routers", "en/basic/portal.md".'),
        lang: z.enum(['en', 'fa']).optional().default('en'),
        section: z.string().optional().describe('Optional heading substring to extract only that section.'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ doc, lang, section, projectPath }) => {
      const project = resolveProject(projectPath);
      const res = fetchPinooxDoc(doc, { lang, section, localDocsRoot: resolveDocs(project.docsPath) });
      return jsonResult(res, !res.found);
    },
  );

  // 19. inspect_pincore_api
  server.registerTool(
    'inspect_pincore_api',
    {
      title: 'Inspect Live Pincore API (Portals, Helpers, Flows, Core Classes)',
      description:
        'Reflect exact verified method signatures, parameters, return types, and docblocks directly from the installed `vendor/pinoox/pincore` (or bundled snapshot). Always use this to verify Portal/helper signatures before coding — never guess methods!',
      inputSchema: {
        query: z.string().optional().describe('Symbol or keyword to search (e.g. "File", "Http", "Date", "SubApp", "file_url", "ApiController", "UploadBuilder").'),
        kind: z.enum(['all', 'portal', 'helper', 'flow', 'model', 'class']).optional().default('all'),
        limit: z.number().int().min(1).max(60).optional().default(12),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ query, kind, limit, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(
        inspectPincoreApi({
          query,
          kind,
          limit,
          pincoreRoot: resolveCore(project.pincorePath),
        }),
      );
    },
  );

  // 20. pinoox_guide
  server.registerTool(
    'pinoox_guide',
    {
      title: 'Pinoox-First Decision Guide',
      description:
        'Ask "How should I implement X the Pinoox way?" BEFORE writing code. Returns the exact Pinoox-First preference order (Helper -> Portal -> Base Class -> CLI), anti-patterns to avoid, verified code example adapted to your project, and doc/symbol pointers.',
      inputSchema: {
        task: z
          .string()
          .describe('Describe what you want to build (English or Persian), e.g. "upload product image with thumbnail", "two themes site and panel", "mount payment sub-app", "Jalali date", "outbound webhook HTTP".'),
        limit: z.number().int().min(1).max(5).optional().default(2),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ task, limit, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(resolvePinooxGuide(task, project, limit));
    },
  );

  // 21. audit_pinoox_code
  server.registerTool(
    'audit_pinoox_code',
    {
      title: 'Audit Code for Pinoox-First Compliance',
      description:
        'Run the 28-rule Pinoox-First static compliance auditor on a file, folder, or inline code snippet. Catches raw PHP/Laravel/cURL/PDO/manual-upload/CDN/wrong-router/wrong-namespace anti-patterns and outputs exact Pinoox replacements. Always run this after writing or editing Pinoox code!',
      inputSchema: {
        targetPath: z.string().optional().describe('File or directory path (relative to project root or absolute) to audit.'),
        code: z.string().optional().describe('Inline PHP/Twig/JS/Vue code snippet to audit directly without touching disk.'),
        fileName: z.string().optional().default('snippet.php').describe('Virtual filename when auditing inline `code` (e.g. "Controller/OrderController.php", "theme/site/main.twig").'),
        minSeverity: z.enum(['error', 'warning', 'info']).optional().default('info'),
        includeTests: z.boolean().optional().default(false),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ targetPath, code, fileName, minSeverity, includeTests, projectPath }) => {
      const project = resolveProject(projectPath);

      if (code !== undefined) {
        const res = auditCodeSnippet(code, fileName);
        const errors = res.findings.filter((f) => f.severity === 'error').length;
        const warnings = res.findings.filter((f) => f.severity === 'warning').length;
        return jsonResult({
          mode: 'snippet',
          file: res.file,
          summary: {
            errors,
            warnings,
            passed: errors === 0,
            score: Math.max(0, 100 - errors * 10 - warnings * 3),
          },
          findings: res.findings,
        });
      }

      const resolvedTarget = targetPath
        ? path.isAbsolute(targetPath)
          ? targetPath
          : path.resolve(project.root, targetPath)
        : project.root;

      const report = auditPinooxPath(resolvedTarget, {
        project,
        minSeverity,
        includeTests,
      });
      return jsonResult(report);
    },
  );

  // 22. scaffold_blueprint
  server.registerTool(
    'scaffold_blueprint',
    {
      title: 'Generate Idiomatic Pinoox Blueprint',
      description:
        'Generate idiomatic, project-aware Pinoox 3.x file templates and official CLI scaffold commands adapted to the detected project kind (single-app, platform, workspace) and package namespace.',
      inputSchema: {
        kind: z
          .enum([
            'api-crud',
            'web-crud',
            'theme-twig',
            'theme-vue-spa',
            'theme-react-spa',
            'theme-hybrid-vite',
            'theme-multi-context',
            'flow',
            'event-listener',
            'portal-component',
            'subapp',
            'workspace',
            'schedule',
            'patch',
            'lifecycle',
          ])
          .describe('Type of Pinoox feature/theme/module blueprint to generate.'),
        name: z.string().optional().describe('Entity, feature, theme, or guest app name (e.g. "Invoice", "storefront", "com_pinoox_pay").'),
        packageName: z.string().optional().describe('Override app package name (auto-detected if omitted).'),
        themeName: z.string().optional().describe('Theme folder name (e.g. "default", "panel", "site").'),
        projectPath: z.string().optional().describe('Optional project root path.'),
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ kind, name, packageName, themeName, projectPath }) => {
      const project = resolveProject(projectPath);
      return jsonResult(
        generateBlueprint({
          kind: kind as BlueprintKind,
          name,
          packageName,
          themeName,
          project,
        }),
      );
    },
  );
}
