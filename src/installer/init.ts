import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentTarget, ProjectContext } from '../types.js';
import { detectProject } from '../core/project.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');

export const ALL_AGENTS: AgentTarget[] = [
  'antigravity',
  'cursor',
  'claude',
  'codex',
  'opencode',
  'vscode',
  'windsurf',
];

export interface InitOptions {
  targetDir: string;
  agents: AgentTarget[];
  useLocalBinary?: boolean;
  installHooks?: boolean;
  dryRun?: boolean;
  force?: boolean;
}

export interface InitAction {
  path: string;
  action: 'created' | 'updated' | 'merged' | 'skipped';
  reason?: string;
}

export interface InitResult {
  projectKind: string;
  targetDir: string;
  agents: AgentTarget[];
  dryRun: boolean;
  actions: InitAction[];
  manualNotes: string[];
}

function getMcpLauncher(useLocalBinary: boolean, targetDir: string): {
  command: string;
  args: string[];
  env: Record<string, string>;
} {
  const normalizedRoot = path.resolve(targetDir).replace(/\\/g, '/');
  if (useLocalBinary) {
    const cliJs = path.join(PACKAGE_ROOT, 'dist', 'cli.js').replace(/\\/g, '/');
    return {
      command: 'node',
      args: [cliJs, 'serve'],
      env: { PINOOX_ROOT: normalizedRoot },
    };
  }
  return {
    command: 'npx',
    args: ['-y', '@pinooxhq/mcp'],
    env: { PINOOX_ROOT: normalizedRoot },
  };
}

function generateAgentsMd(project: ProjectContext): string {
  const pkg = project.primaryPackage || project.apps[0]?.package || 'com_acme_app';
  const cliLine =
    project.kind === 'workspace'
      ? '`pinx ws:ls`, `pinx ws:deps`, `pinx ws:sync`, `pinx ws:dev`, `pinx ws:run test`'
      : project.kind === 'platform'
        ? `\`php pinoox serve\`, \`php pinoox dev\`, \`php pinoox migrate ${pkg}\`, \`php pinoox doctor ${pkg} --json\`, \`php pinoox test ${pkg}\``
        : '`pinx dev`, `pinx migrate`, `pinx make ...`, `pinx routes --json`, `pinx fe:info`, `pinx fe:b`, `pinx doctor --json`, `pinx test`';

  const appRows =
    project.apps.length > 0
      ? project.apps
          .slice(0, 12)
          .map(
            (a) =>
              `| \`${a.package}\` | \`${a.relativePath}\` | ${a.theme ?? 'default'} | ${a.themeContexts ? Object.keys(a.themeContexts).join(', ') : '-'} | ${String(a.frontend?.['stack'] ?? 'twig')} |`,
          )
          .join('\n')
      : '| *(no app detected yet)* | `.` | default | - | twig |';

  return `# Pinoox 3.x — AI Agent Instructions

You are working on a **Pinoox 3.x** PHP HMVC project (**mode**: \`${project.kind}\`${project.pincoreVersion ? `, **pincore**: \`${project.pincoreVersion}\`` : ''}).
Use the connected **\`pinoox-mcp\`** server and Pinoox Agent Skills (\`.agents/skills/pinoox-*\`) for grounded project context — **never guess routes, Portals, or APIs**.

## Detected Apps

| Package | Path | Default Theme | Theme Contexts | Frontend Stack |
|---------|------|---------------|----------------|----------------|
${appRows}

## Mandatory Pinoox-First Workflow

Before writing ANY PHP, Twig, or theme code, follow this exact order:

1. **Discover project state**: Call \`project_info\`, \`read_app_manifest\`, \`list_routes\`, \`list_models\`, or \`frontend_info\`.
2. **Resolve the Pinoox way**: Call \`pinoox_guide\` (or \`search_docs\` / \`fetch_doc\`) to see the native Pinoox API.
3. **Verify exact signatures**: Call \`inspect_pincore_api\` against the installed \`pincore\` — never guess Portal or helper methods.
4. **Scaffold idiomatically**: Use \`scaffold_blueprint\` or official CLI commands (${cliLine}).
5. **Audit after every edit**: Run \`audit_pinoox_code\` (or \`npx -y @pinooxhq/mcp audit\`) and fix all errors/warnings before finishing.

## Strict Preference Ladder (Highest -> Lowest)

1. **Global Pinoox Helpers**: \`config()\`, \`url()\`, \`file_url()\`, \`file_thumb()\`, \`file_temporary_url()\`, \`path()\`, \`assets()\`, \`t()\`, \`auth()\`, \`user()\`, \`isLogin()\`, \`can()\`, \`cannot()\`, \`event()\`, \`now()\`, \`date_display()\`, \`jformat()\`, \`use_app()\`, \`is_sub_app()\`, \`sub_app_context()\`, \`redirect()\`, \`response()\`, \`transaction()\`.
2. **Core Portals (\`Pinoox\\Portal\\*\`)**: \`File\`, \`Http\`, \`View\`, \`Route\`, \`Config\`, \`Url\`, \`Path\`, \`Storage\`, \`Validation\`, \`Date\`, \`Auth\`, \`Access\`, \`Event\`, \`SubApp\`, \`Transport\`, \`RateLimiter\`, \`Cors\`, \`Pinion\`, \`Pinker\`, \`Database\\DB\`.
3. **Pinoox Base Classes & Builders**: \`ApiController\`, \`Controller\`, \`Pinoox\\Component\\Database\\Model\`, \`MigrationBase\`, \`PatchBase\`, \`FormRequest\`, \`ApiResource\`, \`BootstrapFlow\`, \`ApiAuthFlow\`, \`AccessFlow\`, \`File::upload()->save()\`.
4. **Plain PHP / Symfony**: LAST RESORT ONLY when Pinoox has no built-in API (explicitly state why).

## Non-Negotiable Constraints

- **NEVER** modify \`vendor/pinoox/pincore/\`.
- **NEVER** define routes with \`Pinoox\\Portal\\Router::get/post/...\` — use \`use function Pinoox\\Router\\{get, post, group, collection, fallback, subApp}\` or \`Pinoox\\Portal\\Route\`.
- **NEVER** call \`request()\` (does not exist in Pinoox — inject \`Pinoox\\Component\\Http\\Request $request\` or use \`runtime()->getRequest()\`).
- **NEVER** call \`Url::get()\` or \`Url::app()\` — use \`url()\`, \`Url::link()\`, \`Url::forApp()\`.
- **NEVER** upload files via \`move_uploaded_file()\`, \`$file->move()\`, or manual \`FileModel::create()\` — use \`File::upload(...)->save()\`.
- **NEVER** use raw cURL, Guzzle, or \`file_get_contents('https://...')\` — use \`Pinoox\\Portal\\Http\`.
- **NEVER** extend \`Illuminate\\Database\\Eloquent\\Model\` directly — extend \`Pinoox\\Component\\Database\\Model\`.
- **NEVER** use raw \`$_GET\`, \`$_POST\`, \`$_FILES\`, \`$_SESSION\`, \`$_COOKIE\`, \`new PDO\`, \`header('Location: ...')\`, or \`require '*.config.php'\`.
- **NEVER** use plural \`Controllers/\`, \`Models/\`, or legacy \`migrations/\` — always singular \`Controller/\`, \`Model/\`, and \`database/migrations/\`.
- **NEVER** hardcode external CDNs or hardcoded SPA base paths in themes — use \`theme.php\`, \`frontend.config.php\`, \`@pinooxhq/vite-plugin\`, local fonts/assets, and \`window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || '/'\`.

## Key MCP Tools (\`pinoox-mcp\`)

| Goal | Tool |
|------|------|
| Project mode, apps & versions | \`project_info\`, \`list_apps\`, \`read_app_manifest\` |
| "How to do X in Pinoox?" | \`pinoox_guide\`, \`search_docs\`, \`fetch_doc\` |
| Exact live Portal/helper signatures | \`inspect_pincore_api\` |
| Routes, models, schema, themes | \`list_routes\`, \`list_models\`, \`db_schema\`, \`frontend_info\` |
| Config, env, logs, Pinker, Doctor | \`list_config_keys\`, \`list_env_keys\`, \`read_log_entries\`, \`pinker_status\`, \`project_doctor\` |
| Idiomatic file templates & CLI | \`scaffold_blueprint\`, \`list_cli_commands\`, \`run_cli\` |
| Catch raw PHP / anti-patterns | \`audit_pinoox_code\` |
`;
}

function generateAlwaysOnRule(format: 'antigravity' | 'cursor'): string {
  const header =
    format === 'cursor'
      ? `---\ndescription: Enforce Pinoox-First development — use native Pinoox helpers, Portals, base classes, and pinoox-mcp before plain PHP\nalwaysApply: true\n---`
      : `---\ntrigger: always_on\ndescription: Enforce Pinoox-First development — use native Pinoox helpers, Portals, base classes, and pinoox-mcp before plain PHP\n---`;

  return `${header}

# Pinoox-First Mandatory Rule

Before writing any PHP, Twig, or theme code in this Pinoox 3.x repository:

1. **Query \`pinoox-mcp\` first**: \`project_info\` -> \`pinoox_guide\` / \`search_docs\` -> \`inspect_pincore_api\`.
2. **Follow the Pinoox preference ladder**:
   - Global helpers: \`config()\`, \`url()\`, \`file_url()\`, \`file_thumb()\`, \`path()\`, \`assets()\`, \`t()\`, \`auth()\`, \`can()\`, \`event()\`, \`date_display()\`, \`use_app()\`
   - Core Portals: \`File\`, \`Http\`, \`View\`, \`Route\`, \`Config\`, \`Url\`, \`Path\`, \`Storage\`, \`Validation\`, \`Date\`, \`Access\`, \`Auth\`, \`Event\`, \`SubApp\`, \`Transport\`, \`Database\\DB\`
   - Base classes: \`ApiController\`, \`Controller\`, \`Pinoox\\Component\\Database\\Model\`, \`MigrationBase\`, \`BootstrapFlow\`, \`ApiAuthFlow\`, \`AccessFlow\`
   - Plain PHP / Symfony — last resort only (state why explicitly).
3. **Hard Bans**:
   - Never modify \`vendor/pinoox/pincore/\`.
   - Never use \`Pinoox\\Portal\\Router::get/post/...\` (use \`Pinoox\\Router\\*\` functions or \`Pinoox\\Portal\\Route\`).
   - Never call \`request()\`, \`Url::get()\`, \`Url::app()\`, \`move_uploaded_file()\`, \`$file->move()\`, \`FileModel::create()\`, \`curl_init()\`, \`GuzzleHttp\\Client\`, \`new PDO()\`, \`$_GET/$_POST/$_FILES/$_SESSION\`, or \`require '*.config.php'\`.
   - Never extend \`Illuminate\\Database\\Eloquent\\Model\` directly — extend \`Pinoox\\Component\\Database\\Model\`.
   - Always use singular \`Controller/\`, \`Model/\`, and \`database/migrations/\`.
4. **Post-Edit Gate**: Run \`audit_pinoox_code\` (or \`npx -y @pinooxhq/mcp audit\`) after edits and fix all reported violations.
`;
}

function generateCursorThemeRule(): string {
  return `---
description: Pinoox 3.x theme, Twig, theme.php, theme-contexts, and @pinooxhq/vite-plugin standards
globs: theme/**
---

# Pinoox Themes & Frontend Standards

- Every theme folder MUST include \`theme.php\` (metadata + \`extends\`) — do not use deprecated \`app.php -> theme-extends\`.
- Vite themes MUST include \`frontend.config.php\` with a **unique \`dev.port\`** and use \`@pinooxhq/vite-plugin\` in \`vite.config.js\`.
- Only import \`@pinooxhq/vite-plugin/vue\` in Vue themes — never in React or Svelte themes.
- In Twig templates use \`{{ seo_tags()|raw }}\`, \`{{ pinoox_bootstrap(bootstrap|default({}))|raw }}\`, \`{{ vite_tags(...) |raw }}\`, \`{{ assets(...) }}\`, \`{{ url(...) }}\`, \`{{ t(...) }}\`.
- In multi-theme apps, NEVER call \`vite_tags()\` inside a Twig-only theme that has a sibling Vite theme.
- Zero external CDNs (no Google Fonts, cdnjs, unpkg, jsdelivr) — bundle fonts and assets locally.
- SPA routers MUST use \`window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || '/'\` — never hardcode \`/panel\`.
`;
}

function writeOrUpdateFile(
  filePath: string,
  content: string,
  options: { dryRun: boolean; force: boolean },
  actions: InitAction[],
): void {
  const exists = fs.existsSync(filePath);
  if (exists && !options.force) {
    actions.push({ path: filePath, action: 'skipped', reason: 'Already exists (pass --force to overwrite)' });
    return;
  }
  if (!options.dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
  }
  actions.push({ path: filePath, action: exists ? 'updated' : 'created' });
}

function mergeJsonConfig(
  filePath: string,
  updater: (current: Record<string, unknown>) => Record<string, unknown>,
  dryRun: boolean,
  actions: InitAction[],
): void {
  const exists = fs.existsSync(filePath);
  let current: Record<string, unknown> = {};
  if (exists) {
    try {
      current = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
    } catch {
      current = {};
    }
  }
  const updated = updater(current);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  }
  actions.push({ path: filePath, action: exists ? 'merged' : 'created' });
}

function copySkillsToDir(destSkillsDir: string, options: { dryRun: boolean; force: boolean }, actions: InitAction[]): void {
  const sourceSkillsDir = path.join(PACKAGE_ROOT, 'skills');
  if (!fs.existsSync(sourceSkillsDir)) return;

  for (const entry of fs.readdirSync(sourceSkillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const srcSkill = path.join(sourceSkillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(srcSkill)) continue;
    const destSkill = path.join(destSkillsDir, entry.name, 'SKILL.md');
    writeOrUpdateFile(destSkill, fs.readFileSync(srcSkill, 'utf8'), options, actions);
  }
}

export function initPinooxAgentSetup(opts: InitOptions): InitResult {
  const targetDir = path.resolve(opts.targetDir);
  const dryRun = Boolean(opts.dryRun);
  const force = Boolean(opts.force);
  const useLocal = Boolean(opts.useLocalBinary);
  const project = detectProject(targetDir);
  const launcher = getMcpLauncher(useLocal, targetDir);
  const actions: InitAction[] = [];
  const manualNotes: string[] = [];

  const agents = opts.agents.length > 0 ? opts.agents : ALL_AGENTS;
  const has = (a: AgentTarget) => agents.includes(a);

  // 1. Universal AGENTS.md + .agents/skills/ (Antigravity, Codex, OpenCode, Cursor)
  if (has('antigravity') || has('codex') || has('opencode') || has('cursor')) {
    writeOrUpdateFile(path.join(targetDir, 'AGENTS.md'), generateAgentsMd(project), { dryRun, force }, actions);
    copySkillsToDir(path.join(targetDir, '.agents', 'skills'), { dryRun, force }, actions);
  }

  // 2. Antigravity
  if (has('antigravity')) {
    writeOrUpdateFile(
      path.join(targetDir, '.agents', 'rules', 'pinoox-first.md'),
      generateAlwaysOnRule('antigravity'),
      { dryRun, force },
      actions,
    );
    mergeJsonConfig(
      path.join(targetDir, '.agents', 'mcp.pinoox.json'),
      (cur) => ({
        ...cur,
        mcpServers: {
          ...((cur['mcpServers'] as Record<string, unknown>) ?? {}),
          pinoox: launcher,
        },
      }),
      dryRun,
      actions,
    );
    manualNotes.push(
      'Antigravity: Add the `pinoox` entry from `.agents/mcp.pinoox.json` to your Antigravity MCP config (`mcp_config.json`) if not already configured globally.',
    );
  }

  // 3. Cursor
  if (has('cursor')) {
    mergeJsonConfig(
      path.join(targetDir, '.cursor', 'mcp.json'),
      (cur) => ({
        ...cur,
        mcpServers: {
          ...((cur['mcpServers'] as Record<string, unknown>) ?? {}),
          pinoox: launcher,
        },
      }),
      dryRun,
      actions,
    );
    writeOrUpdateFile(
      path.join(targetDir, '.cursor', 'rules', 'pinoox-first.mdc'),
      generateAlwaysOnRule('cursor'),
      { dryRun, force },
      actions,
    );
    writeOrUpdateFile(
      path.join(targetDir, '.cursor', 'rules', 'pinoox-themes.mdc'),
      generateCursorThemeRule(),
      { dryRun, force },
      actions,
    );
  }

  // 4. Claude Code
  if (has('claude')) {
    mergeJsonConfig(
      path.join(targetDir, '.mcp.json'),
      (cur) => ({
        ...cur,
        mcpServers: {
          ...((cur['mcpServers'] as Record<string, unknown>) ?? {}),
          pinoox: { type: 'stdio', ...launcher },
        },
      }),
      dryRun,
      actions,
    );
    writeOrUpdateFile(
      path.join(targetDir, 'CLAUDE.md'),
      `# Claude Code — Pinoox 3.x Instructions\n\nFollow all rules in [AGENTS.md](./AGENTS.md) and the Pinoox skills in \`.claude/skills/pinoox-*\`.\n\nUse the \`pinoox\` MCP server (\`project_info\`, \`pinoox_guide\`, \`inspect_pincore_api\`, \`scaffold_blueprint\`, \`audit_pinoox_code\`) on every task.\n`,
      { dryRun, force },
      actions,
    );
    copySkillsToDir(path.join(targetDir, '.claude', 'skills'), { dryRun, force }, actions);

    if (opts.installHooks) {
      const auditCmd = useLocal
        ? `node "${path.join(PACKAGE_ROOT, 'dist', 'cli.js').replace(/\\/g, '/')}" audit --severity warning`
        : 'npx -y @pinooxhq/mcp audit --severity warning';
      mergeJsonConfig(
        path.join(targetDir, '.claude', 'settings.json'),
        (cur) => {
          const hooks = (cur['hooks'] as Record<string, unknown>) ?? {};
          const postTool = Array.isArray(hooks['PostToolUse']) ? (hooks['PostToolUse'] as unknown[]) : [];
          const alreadyHas = JSON.stringify(postTool).includes('pinoox-mcp');
          const nextPostTool = alreadyHas
            ? postTool
            : [
                ...postTool,
                {
                  matcher: 'Write|Edit|MultiEdit',
                  hooks: [
                    {
                      type: 'command',
                      command: auditCmd,
                    },
                  ],
                },
              ];
          return {
            ...cur,
            hooks: {
              ...hooks,
              PostToolUse: nextPostTool,
            },
          };
        },
        dryRun,
        actions,
      );
    }
  }

  // 5. OpenAI Codex (.codex/config.toml)
  if (has('codex')) {
    const codexTomlPath = path.join(targetDir, '.codex', 'config.toml');
    const block = [
      '',
      '[mcp_servers.pinoox]',
      `command = "${launcher.command}"`,
      `args = [${launcher.args.map((a) => `"${a}"`).join(', ')}]`,
      '',
      '[mcp_servers.pinoox.env]',
      `PINOOX_ROOT = "${launcher.env['PINOOX_ROOT']}"`,
      '',
    ].join('\n');

    if (fs.existsSync(codexTomlPath)) {
      const existing = fs.readFileSync(codexTomlPath, 'utf8');
      if (existing.includes('[mcp_servers.pinoox]') && !force) {
        actions.push({ path: codexTomlPath, action: 'skipped', reason: '[mcp_servers.pinoox] already configured' });
      } else {
        const cleaned = existing.replace(/\r?\n?\[mcp_servers\.pinoox\][\s\S]*?(?=\r?\n\[[^m]|$)/, '');
        if (!dryRun) {
          fs.writeFileSync(codexTomlPath, cleaned.trimEnd() + '\n' + block.trimStart(), 'utf8');
        }
        actions.push({ path: codexTomlPath, action: 'merged' });
      }
    } else {
      if (!dryRun) {
        fs.mkdirSync(path.dirname(codexTomlPath), { recursive: true });
        fs.writeFileSync(codexTomlPath, block.trimStart(), 'utf8');
      }
      actions.push({ path: codexTomlPath, action: 'created' });
    }
  }

  // 6. OpenCode (opencode.json)
  if (has('opencode')) {
    mergeJsonConfig(
      path.join(targetDir, 'opencode.json'),
      (cur) => ({
        $schema: cur['$schema'] ?? 'https://opencode.ai/config.json',
        ...cur,
        mcp: {
          ...((cur['mcp'] as Record<string, unknown>) ?? {}),
          pinoox: {
            type: 'local',
            command: [launcher.command, ...launcher.args],
            environment: launcher.env,
            enabled: true,
          },
        },
      }),
      dryRun,
      actions,
    );
  }

  // 7. VS Code / GitHub Copilot
  if (has('vscode')) {
    mergeJsonConfig(
      path.join(targetDir, '.vscode', 'mcp.json'),
      (cur) => ({
        ...cur,
        servers: {
          ...((cur['servers'] as Record<string, unknown>) ?? {}),
          pinoox: {
            type: 'stdio',
            ...launcher,
          },
        },
      }),
      dryRun,
      actions,
    );
    writeOrUpdateFile(
      path.join(targetDir, '.github', 'copilot-instructions.md'),
      generateAgentsMd(project),
      { dryRun, force },
      actions,
    );
  }

  // 8. Windsurf
  if (has('windsurf')) {
    writeOrUpdateFile(
      path.join(targetDir, '.windsurfrules'),
      generateAlwaysOnRule('antigravity'),
      { dryRun, force },
      actions,
    );
  }

  return {
    projectKind: project.kind,
    targetDir,
    agents,
    dryRun,
    actions,
    manualNotes,
  };
}
