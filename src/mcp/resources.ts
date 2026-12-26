import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AUDIT_RULES } from '../core/auditor.js';
import { fetchPinooxDoc, getDocsIndex } from '../core/docs-engine.js';
import { getProjectInfo } from '../core/introspect.js';
import { getPincoreApi } from '../core/pincore-api.js';
import { detectProject } from '../core/project.js';
import type { ServerRuntimeConfig } from './tools.js';

const PINOOX_FIRST_MANIFESTO = `# Pinoox-First Architecture & Development Rules

## Mandatory Investigation Order
Before writing any PHP, Twig, or theme code in a Pinoox 3.x project:
1. Call \`project_info\` to detect project kind (\`single-app\`, \`platform\`, or \`workspace\`), package name, and installed \`pincore\` version.
2. Call \`pinoox_guide\` or \`search_docs\` to find the official Pinoox way.
3. Call \`inspect_pincore_api\` to verify exact Portal, helper, Flow, and Controller signatures from the installed \`pincore\`.
4. Use official CLI scaffolding (\`pinx make ...\` / \`php pinoox ...:create\`) or \`scaffold_blueprint\`.
5. After editing code, run \`audit_pinoox_code\` to guarantee zero anti-patterns and 100% Pinoox-First compliance.

## Strict Preference Ladder (Highest -> Lowest)
1. **Global Pinoox Helpers**: \`config()\`, \`url()\`, \`file_url()\`, \`file_thumb()\`, \`file_temporary_url()\`, \`path()\`, \`assets()\`, \`t()\`, \`auth()\`, \`user()\`, \`isLogin()\`, \`can()\`, \`cannot()\`, \`event()\`, \`now()\`, \`date_display()\`, \`jformat()\`, \`use_app()\`, \`is_sub_app()\`, \`sub_app_context()\`, \`redirect()\`, \`response()\`, \`transaction()\`.
2. **Core Portals (\`Pinoox\\Portal\\*\`)**: \`File\`, \`Http\`, \`View\`, \`Route\`, \`Config\`, \`Url\`, \`Path\`, \`Storage\`, \`Validation\`, \`Date\`, \`Auth\`, \`Access\`, \`Event\`, \`SubApp\`, \`Transport\`, \`RateLimiter\`, \`Cors\`, \`Pinion\`, \`Pinker\`, \`Database\\DB\`.
3. **Pinoox Base Classes & Builders**: \`ApiController\`, \`Controller\`, \`Pinoox\\Component\\Database\\Model\`, \`MigrationBase\`, \`FormRequest\`, \`ApiResource\`, \`BootstrapFlow\`, \`ApiAuthFlow\`, \`AccessFlow\`, \`File::upload()->save()\`.
4. **Plain PHP / Symfony**: LAST RESORT ONLY when Pinoox has no built-in API (must be explicitly noted).

## Non-Negotiable Hard Constraints
- NEVER modify \`vendor/pinoox/pincore/\`.
- NEVER use \`Pinoox\\Portal\\Router::get/post/...\` to define routes (use \`Pinoox\\Router\\*\` functions or \`Pinoox\\Portal\\Route\`).
- NEVER call \`request()\` (does not exist in Pinoox — inject \`Pinoox\\Component\\Http\\Request $request\` or use \`runtime()->getRequest()\`).
- NEVER call \`Url::get()\` or \`Url::app()\` (use \`url()\`, \`Url::link()\`, \`Url::forApp()\`).
- NEVER upload files via \`move_uploaded_file()\`, \`$file->move()\`, or manual \`FileModel::create()\` (use \`File::upload(...)->save()\`).
- NEVER use raw cURL, Guzzle, or \`file_get_contents('http...')\` (use \`Pinoox\\Portal\\Http\`).
- NEVER extend \`Illuminate\\Database\\Eloquent\\Model\` directly (extend \`Pinoox\\Component\\Database\\Model\`).
- NEVER use raw \`$_GET\`, \`$_POST\`, \`$_FILES\`, \`$_SESSION\`, \`$_COOKIE\`, \`new PDO\`, \`header('Location: ...')\`, or \`require '*.config.php'\`.
- NEVER name folders \`Controllers/\` or \`Models/\` (always singular: \`Controller/\`, \`Model/\`) or \`migrations/\` (always \`database/migrations/\`).
- NEVER hardcode external CDNs or hardcoded SPA base paths in themes — use local assets, \`theme.php\`, \`frontend.config.php\`, \`@pinooxhq/vite-plugin\`, and \`window.__PINOOX__.url.MOUNT_PATH || window.__PINOOX__.url.BASE || '/'\`.
`;

export function registerPinooxResources(server: McpServer, cfg: ServerRuntimeConfig): void {
  const resolveProject = () => detectProject(cfg.defaultRoot);

  server.registerResource(
    'pinoox-first-rules',
    'pinoox://rules/pinoox-first',
    {
      title: 'Pinoox-First Manifesto & Rules',
      description: 'Canonical Pinoox-First coding discipline, preference ladder, and non-negotiable constraints.',
      mimeType: 'text/markdown',
    },
    async () => ({
      contents: [
        {
          uri: 'pinoox://rules/pinoox-first',
          mimeType: 'text/markdown',
          text: PINOOX_FIRST_MANIFESTO,
        },
      ],
    }),
  );

  server.registerResource(
    'pinoox-helpers-reference',
    'pinoox://reference/helpers',
    {
      title: 'Pinoox Global Helpers Reference',
      description: 'Complete list of global PHP helper functions extracted from pincore/functions/*.php.',
      mimeType: 'text/markdown',
    },
    async () => {
      const project = resolveProject();
      const { snapshot, source } = getPincoreApi(project.pincorePath || cfg.defaultCorePath);
      const grouped = new Map<string, string[]>();
      for (const h of snapshot.helpers) {
        const list = grouped.get(h.file) ?? [];
        list.push(`- \`${h.signature}\`${h.description ? ` — ${h.description}` : ''}`);
        grouped.set(h.file, list);
      }
      const md = [
        `# Pinoox Global Helpers (${snapshot.helpers.length} functions, source: ${source})`,
        '',
        ...[...grouped.entries()].flatMap(([file, items]) => [`## ${file}`, ...items, '']),
      ].join('\n');
      return {
        contents: [{ uri: 'pinoox://reference/helpers', mimeType: 'text/markdown', text: md }],
      };
    },
  );

  server.registerResource(
    'pinoox-portals-reference',
    'pinoox://reference/portals',
    {
      title: 'Pinoox Core Portals Reference',
      description: 'Complete list of Pinoox\\Portal\\* facades and their top methods.',
      mimeType: 'text/markdown',
    },
    async () => {
      const project = resolveProject();
      const { snapshot, source } = getPincoreApi(project.pincorePath || cfg.defaultCorePath);
      const md = [
        `# Pinoox Core Portals (${snapshot.portals.length} portals, source: ${source})`,
        '',
        ...snapshot.portals.map(
          (p) =>
            `## \`${p.fqcn}\`\n${p.description ? p.description + '\n' : ''}${p.methods
              .slice(0, 12)
              .map((m) => `- \`${m.signature}\``)
              .join('\n')}\n`,
        ),
      ].join('\n');
      return {
        contents: [{ uri: 'pinoox://reference/portals', mimeType: 'text/markdown', text: md }],
      };
    },
  );

  server.registerResource(
    'pinoox-anti-patterns',
    'pinoox://reference/anti-patterns',
    {
      title: 'Pinoox Anti-Patterns & Replacements',
      description: 'Complete catalog of all static audit rules and their idiomatic Pinoox replacements.',
      mimeType: 'text/markdown',
    },
    async () => {
      const md = [
        '# Pinoox Anti-Patterns & Idiomatic Replacements',
        '',
        '| Rule ID | Severity | Category | Problem | Pinoox Way |',
        '|---------|----------|----------|---------|------------|',
        ...AUDIT_RULES.map(
          (r) =>
            `| \`${r.ruleId}\` | ${r.severity} | ${r.category} | ${r.message.replace(/\|/g, '\\|')} | ${r.pinooxWay.replace(/\|/g, '\\|')} |`,
        ),
      ].join('\n');
      return {
        contents: [{ uri: 'pinoox://reference/anti-patterns', mimeType: 'text/markdown', text: md }],
      };
    },
  );

  server.registerResource(
    'pinoox-project-summary',
    'pinoox://project/summary',
    {
      title: 'Active Pinoox Project Summary',
      description: 'Live auto-detected summary of the current Pinoox project (kind, apps, themes, packages).',
      mimeType: 'application/json',
    },
    async () => {
      const project = resolveProject();
      return {
        contents: [
          {
            uri: 'pinoox://project/summary',
            mimeType: 'application/json',
            text: JSON.stringify(getProjectInfo(project), null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    'pinoox-doc-page',
    new ResourceTemplate('pinoox://docs/{lang}/{+slug}', {
      list: async () => {
        const project = resolveProject();
        const { index } = getDocsIndex(project.docsPath || cfg.defaultDocsPath);
        return {
          resources: index.docs
            .filter((d) => d.lang === 'en')
            .slice(0, 100)
            .map((d) => ({
              uri: `pinoox://docs/${d.lang}/${d.slug}`,
              name: `${d.title} (${d.slug})`,
              description: d.summary,
              mimeType: 'text/markdown',
            })),
        };
      },
    }),
    {
      title: 'Pinoox Documentation Page',
      description: 'Read any official Pinoox 3.x documentation page in English (en) or Persian (fa).',
      mimeType: 'text/markdown',
    },
    async (uri, variables) => {
      const project = resolveProject();
      const lang = variables['lang'] === 'fa' ? 'fa' : 'en';
      const slug = Array.isArray(variables['slug']) ? variables['slug'].join('/') : String(variables['slug'] ?? 'README');
      const res = fetchPinooxDoc(slug, { lang, localDocsRoot: project.docsPath || cfg.defaultDocsPath });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'text/markdown',
            text: res.found && res.content ? res.content : `Documentation page "${lang}/${slug}" not found.`,
          },
        ],
      };
    },
  );
}
