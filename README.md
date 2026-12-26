# `@pinooxhq/mcp` — AI-Native Development Kit for Pinoox 3.x

**`@pinooxhq/mcp`** (`pinoox-mcp` CLI) makes **Pinoox 3.x** (Single-App, Multi-App Platform, and Multi-App Workspace) **AI-native** across every modern AI coding agent:

- **Google Antigravity** (`.agents/rules/`, `.agents/skills/`, MCP)
- **Cursor** (`.cursor/mcp.json`, `.cursor/rules/*.mdc`, Skills)
- **Claude Code** (`.mcp.json`, `CLAUDE.md`, `.claude/skills/`, optional `PostToolUse` audit hook)
- **OpenAI Codex** (`AGENTS.md`, `.agents/skills/`, `.codex/config.toml`)
- **OpenCode** (`opencode.json`, `AGENTS.md`, `.agents/skills/`)
- **VS Code / GitHub Copilot** (`.vscode/mcp.json`, `.github/copilot-instructions.md`)
- **Windsurf** (`.windsurfrules`, `.agents/skills/`, MCP)

---

## Why 3 Layers? (Solving the "Raw PHP Instead of Pinoox" Problem)

AI agents write raw PHP / Laravel habits (`request()`, `curl_init()`, `move_uploaded_file()`, `Pinoox\Portal\Router::get()`, raw PDO, hardcoded `/storage/...`, external CDNs) because they lack live Pinoox 3.x grounding. **`pinoox-mcp`** solves this at **every stage**:

1. **Before coding (Guardrails + Skills)**: Always-on rules (`AGENTS.md`, `.agents/rules/pinoox-first.md`, `.cursor/rules/*.mdc`) + 5 modular Agent Skills (`pinoox-first`, `pinoox-backend`, `pinoox-themes`, `pinoox-ecosystem`, `pinoox-testing`) + `pinoox_guide` tool enforce the Pinoox-First preference ladder.
2. **During coding (Live MCP Intelligence)**: 22 MCP tools + 6 MCP resources + 6 MCP prompts give agents real-time access to project structure, routes, Eloquent models, migrations, themes/Vite/contexts, **live `vendor/pinoox/pincore` Portal & helper signatures** (`inspect_pincore_api`), **offline English + Persian Pinoox docs** (`search_docs`, `fetch_doc`), and **project-aware idiomatic blueprints** (`scaffold_blueprint`).
3. **After coding (Automated Compliance Gate)**: `audit_pinoox_code` (and `pinoox-mcp audit` CLI / Claude `PostToolUse` hook) checks 28 high-precision rules and flags every raw PHP / anti-pattern violation with the exact Pinoox replacement.

---

## Quick Start

### 1. Build locally (or run via `npx`)

```bash
npm install
npm run build
```

### 2. One-Command Setup for Any Pinoox Project (Single-App, Platform, or Workspace)

```bash
# Configure all AI agents (Antigravity, Cursor, Claude Code, Codex, OpenCode, VS Code, Windsurf)
npx -y @pinooxhq/mcp init /path/to/your-pinoox-app --agents all --hooks

# Or from a local build before publishing:
node /path/to/pinoox-mcp/dist/cli.js init /path/to/your-pinoox-app --local --hooks
```

Flags:
- `--agents all` or comma-separated subset: `antigravity,cursor,claude,codex,opencode,vscode,windsurf`
- `--local` — points MCP configs directly to your local `dist/cli.js` (no npm publish needed)
- `--hooks` — installs a Claude Code `PostToolUse` hook to auto-audit PHP/Twig edits
- `--dry-run` — preview changes without writing files
- `--force` — overwrite existing instruction/skill files

### 3. CLI Subcommands

```bash
# Start MCP stdio server (default)
pinoox-mcp serve --root /path/to/your-pinoox-project

# Audit any Pinoox app, theme, or file for Pinoox-First compliance
pinoox-mcp audit /path/to/your-app --fail-on error

# Ask "How to do X the Pinoox way?"
pinoox-mcp guide "upload avatar image with thumbnail"
pinoox-mcp guide "two themes site and admin panel"

# Inspect detected project kind, apps, themes, and packages
pinoox-mcp inspect /path/to/your-app

# Refresh bundled offline docs & pincore API snapshot from local Pinoox checkout
pinoox-mcp sync-docs --docs /path/to/pinoox/packages/docs --core /path/to/pinoox/pincore
```

---

## MCP Capabilities

### 22 MCP Tools

| Category | Tools |
|----------|-------|
| **Project & Apps** | `project_info`, `list_apps`, `read_app_manifest`, `project_doctor`, `list_cli_commands`, `run_cli`, `read_project_file` |
| **Backend Introspection** | `list_routes`, `list_models`, `db_schema`, `migration_status`, `list_config_keys`, `list_env_keys`, `pinker_status`, `read_log_entries` |
| **Themes & Frontend** | `frontend_info` (inspects `theme.php`, `frontend.config.php`, `@pinooxhq/vite-plugin`, `theme-contexts`, HMR state, port collisions) |
| **Pinoox-First Intelligence** | `pinoox_guide`, `search_docs` (en + fa), `fetch_doc`, `inspect_pincore_api` (live Portal/Helper/Flow reflection), `scaffold_blueprint` (15 idiomatic blueprints), `audit_pinoox_code` (28 static compliance rules) |

### 6 MCP Resources

- `pinoox://rules/pinoox-first`
- `pinoox://reference/helpers`
- `pinoox://reference/portals`
- `pinoox://reference/anti-patterns`
- `pinoox://project/summary`
- `pinoox://docs/{lang}/{+slug}`

### 6 MCP Prompts

- `pinoox-develop-feature`
- `pinoox-create-theme`
- `pinoox-build-api`
- `pinoox-integrate-subapp`
- `pinoox-audit-codebase`
- `pinoox-upgrade-to-pinoox-way`

---

## Agent MCP Configuration Examples

See the [`examples/`](./examples/) directory for ready-to-paste configs:
- [`examples/antigravity.mcp.json`](./examples/antigravity.mcp.json)
- [`examples/cursor.mcp.json`](./examples/cursor.mcp.json)
- [`examples/claude.mcp.json`](./examples/claude.mcp.json)
- [`examples/codex.config.toml`](./examples/codex.config.toml)
- [`examples/opencode.json`](./examples/opencode.json)
- [`examples/vscode.mcp.json`](./examples/vscode.mcp.json)

---

## راهنمای سریع فارسی

**`pinoox-mcp`** یک کیت یکپارچه (MCP Server + ۵ Skill استاندارد + قوانین Always-On + ممیز خودکار کد Pinoox-First + نصب‌کننده چند-ایجنت) برای توسعه هوشمند اپ‌ها و قالب‌های **پینوکس ۳** است:

- سازگار با **سه حالت پروژه پینوکس**: تک‌اپ (`pinx`)، پلتفرم چنداپ (`php pinoox`) و ورک‌اسپیس (`pinx ws:*`).
- سازگار با **همه ابزارهای هوش مصنوعی**: Antigravity، Cursor، Claude Code، Codex، OpenCode، VS Code Copilot و Windsurf.
- دارای **۱۸۰ صفحه مستندات آفلاین (انگلیسی و فارسی)** + **بازتاب زنده از ۶۳ پورتال و ۱۳۵ هلپر `pincore`** + **۲۸ قانون ممیزی خودکار** برای جلوگیری از نوشتن کد خام PHP یا الگوهای غیراستاندارد.

```bash
# نصب قوانین، اسکیل‌ها و تنظیمات MCP روی هر پروژه پینوکس فقط با یک دستور:
npx -y @pinooxhq/mcp init /path/to/your-app --hooks

# ممیزی استاندارد پینوکس روی پروژه:
npx -y @pinooxhq/mcp audit /path/to/your-app
```
