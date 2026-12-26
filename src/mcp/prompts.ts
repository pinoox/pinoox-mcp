import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export function registerPinooxPrompts(server: McpServer): void {
  server.registerPrompt(
    'pinoox-develop-feature',
    {
      title: 'Develop Feature (Pinoox-First)',
      description: 'End-to-end Pinoox-First workflow for implementing a new backend or full-stack feature using built-in platform APIs.',
      argsSchema: {
        feature: z.string().describe('What feature you want to build.'),
        packageName: z.string().optional().describe('Target app package name (if multi-app).'),
      },
    },
    async ({ feature, packageName }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Implement the following feature strictly in the Pinoox-First way: "${feature}"${packageName ? ` (app: ${packageName})` : ''}.`,
              '',
              'Follow this mandatory workflow:',
              '1. Call `project_info` and `read_app_manifest` to detect project kind (single-app/platform/workspace), package namespace, routes, and existing patterns.',
              '2. Call `pinoox_guide` for the core capabilities needed (uploads, HTTP, DB, flows, events, dates, themes, sub-apps, etc.).',
              '3. Call `inspect_pincore_api` to verify exact Portal & helper signatures in the installed pincore — never guess APIs.',
              '4. Use `scaffold_blueprint` or official `pinx`/`php pinoox` CLI conventions (singular `Controller/`, `Model/`, `database/migrations/`, `ApiController`, `Pinoox\\Component\\Database\\Model`, `Pinoox\\Router\\*`).',
              '5. Write automated Pest tests covering success and validation/auth edge cases.',
              '6. Run `audit_pinoox_code` on every created/modified file and fix all findings before finishing.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'pinoox-create-theme',
    {
      title: 'Create or Upgrade Pinoox Theme',
      description: 'Guided workflow to create a Twig, Hybrid Vite, Vue/React SPA, or Multi-Context (site + panel) theme.',
      argsSchema: {
        themeName: z.string().describe('Theme folder name (e.g. default, storefront, panel).'),
        stack: z.string().optional().describe('twig | hybrid | vue | react | svelte | multi-context'),
      },
    },
    async ({ themeName, stack }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Create or configure Pinoox theme "${themeName}" (stack: ${stack ?? 'auto'}).`,
              '',
              'Follow these Pinoox theme standards:',
              '1. Call `project_info` and `frontend_info` first to inspect existing themes, contexts, and used Vite dev ports.',
              '2. Call `pinoox_guide` with "theme vite" and `scaffold_blueprint` for the appropriate theme profile.',
              '3. Always include `theme.php` (with `name`, `package`, `extends`), `frontend.config.php` (with unique `dev.port`), and `@pinooxhq/vite-plugin` when using Vite.',
              '4. Use Twig helpers `{{ seo_tags()|raw }}`, `{{ pinoox_bootstrap(bootstrap|default({}))|raw }}`, `{{ vite_tags(...) |raw }}`, `{{ assets(...) }}`, `{{ url(...) }}`.',
              '5. Zero external CDNs; bundle fonts/assets locally. For SPAs, use `window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/"` for router history.',
              '6. Run `audit_pinoox_code` on the theme directory to verify zero CDN, port collision, or multi-theme leaks.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'pinoox-build-api',
    {
      title: 'Build Idiomatic Pinoox REST API',
      description: 'Build a complete CRUD/REST API with Migration, Model, FormRequest, ApiResource, ApiController, Flows, and Pest HTTP tests.',
      argsSchema: {
        resource: z.string().describe('Domain entity name (e.g. Order, Invoice, Product).'),
      },
    },
    async ({ resource }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Build a complete Pinoox REST API for "${resource}".`,
              '1. Call `project_info`, `list_models`, `list_routes`, and `scaffold_blueprint(kind: "api-crud", name: "' + resource + '")`.',
              '2. Ensure Migration extends `MigrationBase` with proper `down()`, Model extends `Pinoox\\Component\\Database\\Model`, Controller extends `ApiController` (`ok`, `fail`, `resource`, `paginator`, `validate`), and routes use `Pinoox\\Router\\*` with `api.auth` / `throttle` / `permission`.',
              '3. Add Pest HTTP tests and run `audit_pinoox_code` before reporting completion.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'pinoox-integrate-subapp',
    {
      title: 'Integrate Sub-App or Multi-App Ecosystem',
      description: 'Mount a Sub-App, configure Transport shared auth, declare depends, or set up a Pinx Workspace.',
      argsSchema: {
        guestApp: z.string().describe('Guest or sibling app package name (e.g. com_pinoox_pay, com_pinoox_sms).'),
        mountPath: z.string().optional().describe('Sub-path to mount under (e.g. /pay, /sms).'),
      },
    },
    async ({ guestApp, mountPath }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Integrate Pinoox app "${guestApp}"${mountPath ? ` at mount path "${mountPath}"` : ''}.`,
              '1. Call `project_info`, `list_apps`, `pinoox_guide(task: "subapp mount transport")`, and `scaffold_blueprint(kind: "subapp", name: "' + guestApp + '")`.',
              '2. Use `Route::subApp()` / `subApp()` or `app.php -> sub_apps` with lazy closures in `context([...])`, selective `routes()` / `only()`, and `Transport` (`transport.user`) instead of duplicating auth blocks.',
              '3. Verify guest SPA uses `window.__PINOOX__?.url?.MOUNT_PATH` and run `audit_pinoox_code` + `project_doctor`.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'pinoox-audit-codebase',
    {
      title: 'Audit Codebase for Pinoox-First Compliance',
      description: 'Run a full static audit on the project and produce a prioritized refactoring plan to adopt native Pinoox APIs.',
      argsSchema: {
        targetPath: z.string().optional().describe('Optional subfolder or file to audit.'),
      },
    },
    async ({ targetPath }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Run a complete Pinoox-First audit${targetPath ? ` on "${targetPath}"` : ' on the current project'}.`,
              '1. Call `project_info` and `audit_pinoox_code`' + (targetPath ? ` with targetPath="${targetPath}"` : '') + '.',
              '2. Call `frontend_info` and `project_doctor` to catch manifest, dependency, and Vite port issues.',
              '3. Group findings by severity (error -> warning -> info), explain each violation, and show the exact Pinoox-native replacement verified via `inspect_pincore_api`.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'pinoox-upgrade-to-pinoox-way',
    {
      title: 'Refactor Raw PHP to Idiomatic Pinoox',
      description: 'Refactor an existing file or snippet that uses plain PHP/Laravel/cURL/raw uploads into idiomatic Pinoox helpers and Portals.',
      argsSchema: {
        filePath: z.string().describe('Path to the file to refactor.'),
      },
    },
    async ({ filePath }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Refactor "${filePath}" to strictly follow Pinoox 3.x best practices.`,
              '1. Read the file using `read_project_file` and audit it using `audit_pinoox_code`.',
              '2. For every finding, look up the exact Pinoox API via `pinoox_guide` and `inspect_pincore_api`.',
              '3. Apply minimal, behavior-preserving edits using native Pinoox helpers, Portals, and base classes.',
              '4. Re-run `audit_pinoox_code` on the file until errors = 0 and warnings = 0.',
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
