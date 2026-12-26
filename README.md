# `@pinooxhq/mcp`

[![npm version](https://img.shields.io/npm/v/@pinooxhq/mcp.svg)](https://www.npmjs.com/package/@pinooxhq/mcp)
[![CI](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**AI-native MCP server, Pinoox-First code auditor, Agent Skills, and multi-agent DX toolkit for Pinoox 3.x.**

Supports all **3 Pinoox project modes** (**Single-App `pinx`**, **Multi-App Platform `php pinoox`**, and **Multi-App Workspace `pinx ws:*`**) and all major AI coding agents:

- **Google Antigravity** (`.agents/rules/`, `.agents/skills/`, MCP)
- **Cursor** (`.cursor/mcp.json`, `.cursor/rules/*.mdc`, Skills)
- **Claude Code** (`.mcp.json`, `CLAUDE.md`, `.claude/skills/`, `PostToolUse` audit hook)
- **OpenAI Codex** (`AGENTS.md`, `.agents/skills/`, `.codex/config.toml`)
- **OpenCode** (`opencode.json`, `AGENTS.md`, `.agents/skills/`)
- **VS Code / GitHub Copilot** (`.vscode/mcp.json`, `.github/copilot-instructions.md`)
- **Windsurf** (`.windsurfrules`, `.agents/skills/`, MCP)

**Contents:** [Installation (npm)](#1-installation-npm) · [Usage & Agent Setup](#2-usage--agent-setup) · [MCP Capabilities](#3-mcp-capabilities) · [Development & Contributing](#4-development--contributing) · [راهنمای فارسی](#راهنمای-فارسی)

---

## 1. Installation (npm)

**Requirement:** Node.js `>= 18.18` (`node -v`)

Choose whichever npm installation method fits your workflow:

### Option A — Global Install via npm (Recommended for Daily Use)

Installs the `pinoox-mcp` command globally so you can use it in any Pinoox project:

```bash
npm install -g @pinooxhq/mcp
```

Verify installation:

```bash
pinoox-mcp --version
```

Update to the latest version anytime:

```bash
npm update -g @pinooxhq/mcp
```

### Option B — Zero-Install via `npx`

Run directly from npm without installing globally (also used automatically inside MCP client configs):

```bash
npx -y @pinooxhq/mcp --version
```

### Option C — Per-Project Dev Dependency

Pin a specific version inside a repository (great for teams and CI):

```bash
npm install -D @pinooxhq/mcp
```

Then run via `npx pinoox-mcp ...` or add an npm script such as `"pinoox:audit": "pinoox-mcp audit . --fail-on error"`.

---

## 2. Usage & Agent Setup

### Step 1 — Initialize Your Pinoox Project

Open a terminal inside your Pinoox project root (Single-App, Platform, or Workspace) and run:

```bash
# If installed globally:
pinoox-mcp init . --agents all --hooks

# Or via npx (no global install):
npx -y @pinooxhq/mcp init . --agents all --hooks
```

To configure only specific AI agents:

```bash
pinoox-mcp init . --agents cursor,claude --hooks
pinoox-mcp init . --agents antigravity
pinoox-mcp init . --agents codex,opencode
```

Useful `init` flags:
- `--dry-run` — preview changes without writing files
- `--hooks` — adds a Claude Code `PostToolUse` hook to auto-audit edits
- `--force` — overwrite existing instruction/skill files

Existing MCP configs are safely merged — your other MCP servers are never deleted.

### Step 2 — Activate in Your AI Agent

| AI Agent | Files Created by `init` | Final Step |
|----------|-------------------------|------------|
| **Cursor** | `.cursor/mcp.json`, `.cursor/rules/pinoox-first.mdc`, `.cursor/rules/pinoox-themes.mdc`, `.agents/skills/` | Reload Cursor and enable `pinoox` in **Settings → MCP** |
| **Claude Code** | `.mcp.json`, `CLAUDE.md`, `.claude/skills/`, `.claude/settings.json` (with `--hooks`) | Open project and approve the `pinoox` MCP server |
| **Google Antigravity** | `.agents/rules/pinoox-first.md`, `.agents/skills/`, `AGENTS.md`, `.agents/mcp.pinoox.json` | Copy the `pinoox` block from `.agents/mcp.pinoox.json` into Antigravity's `mcp_config.json` |
| **OpenAI Codex** | `.codex/config.toml`, `AGENTS.md`, `.agents/skills/` | Ready out of the box |
| **OpenCode** | `opencode.json`, `AGENTS.md`, `.agents/skills/` | Ready out of the box |
| **VS Code / Copilot** | `.vscode/mcp.json`, `.github/copilot-instructions.md` | Reload VS Code and trust the MCP server |
| **Windsurf** | `.windsurfrules`, `.agents/skills/` | Add the `pinoox` MCP block from [`examples/cursor.mcp.json`](./examples/cursor.mcp.json) in Windsurf MCP settings |

<details>
<summary><strong>Manual MCP Config Snippets (without running <code>init</code>)</strong></summary>

**Cursor / Antigravity / Windsurf (`mcp.json`):**
```json
{
  "mcpServers": {
    "pinoox": {
      "command": "npx",
      "args": ["-y", "@pinooxhq/mcp"],
      "env": {
        "PINOOX_ROOT": "/absolute/path/to/your-pinoox-project"
      }
    }
  }
}
```

**Claude Code (`.mcp.json`):**
```json
{
  "mcpServers": {
    "pinoox": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@pinooxhq/mcp"],
      "env": {
        "PINOOX_ROOT": "."
      }
    }
  }
}
```

**OpenAI Codex (`.codex/config.toml`):**
```toml
[mcp_servers.pinoox]
command = "npx"
args = ["-y", "@pinooxhq/mcp"]

[mcp_servers.pinoox.env]
PINOOX_ROOT = "."
```

**OpenCode (`opencode.json`):**
```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "pinoox": {
      "type": "local",
      "command": ["npx", "-y", "@pinooxhq/mcp"],
      "environment": {
        "PINOOX_ROOT": "."
      },
      "enabled": true
    }
  }
}
```

**VS Code (`.vscode/mcp.json`):**
```json
{
  "servers": {
    "pinoox": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@pinooxhq/mcp"],
      "env": {
        "PINOOX_ROOT": "${workspaceFolder}"
      }
    }
  }
}
```

</details>

### Step 3 — Everyday CLI & AI Workflows

```bash
# Inspect detected project kind (single-app, platform, workspace), apps, and themes
pinoox-mcp inspect .

# Audit code for Pinoox-First compliance (28 rules — great for pre-commit & CI)
pinoox-mcp audit .
pinoox-mcp audit . --fail-on error

# Ask how to implement any feature the Pinoox way (English or Persian)
pinoox-mcp guide "upload avatar image with thumbnail"
pinoox-mcp guide "two themes site and admin panel"

# Start MCP stdio server manually
pinoox-mcp serve --root /path/to/your-pinoox-project
```

In your AI chat, test the connection with:
> *"Use `project_info` and `frontend_info` to summarize this Pinoox project, then audit our controllers with `audit_pinoox_code`."*

---

## 3. MCP Capabilities

### 22 MCP Tools

| Category | Tools |
|----------|-------|
| **Project & Apps** | `project_info`, `list_apps`, `read_app_manifest`, `project_doctor`, `list_cli_commands`, `run_cli`, `read_project_file` |
| **Backend Introspection** | `list_routes`, `list_models`, `db_schema`, `migration_status`, `list_config_keys`, `list_env_keys`, `pinker_status`, `read_log_entries` |
| **Themes & Frontend** | `frontend_info` (`theme.php`, `frontend.config.php`, `@pinooxhq/vite-plugin`, `theme-contexts`, HMR `dev.json`, Vite port collisions) |
| **Pinoox-First Intelligence** | `pinoox_guide`, `search_docs` (`en` + `fa`), `fetch_doc`, `inspect_pincore_api` (live Portal/Helper/Flow reflection), `scaffold_blueprint` (15 blueprints), `audit_pinoox_code` (28 static rules) |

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

### 5 Bundled Agent Skills (`skills/`)

- `pinoox-first` — Core Pinoox-First discipline & preference ladder
- `pinoox-backend` — HMVC routes, `ApiController`, Flows, Eloquent/Migrations/Patches, `File`, `Http`, `Date`, Events, Portals
- `pinoox-themes` — `theme.php`, `theme-contexts`, Twig helpers, profiles (`twig`/`hybrid`/`spa`/`ssg`), `@pinooxhq/vite-plugin`, local zero-CDN assets
- `pinoox-ecosystem` — Sub-Apps, `Transport`, `depends` & `use_app()`, Pinx Workspaces (`pinx ws:*`), `Pinion`, `Pinker`, `Pinroll`
- `pinoox-testing` — Pest tests, DevDB, `event_fake()`, `pinx doctor`, Pinx Inspector

---

## 4. Development & Contributing

This section is for contributors modifying or releasing `@pinooxhq/mcp` itself.

### Clone & Setup

```bash
git clone https://github.com/pinoox/pinoox-mcp.git
cd pinoox-mcp
npm install
```

### Build, Typecheck & Test

```bash
npm run typecheck     # TypeScript strict type check
npm run build         # Compile src/ -> dist/
npm test              # Run unit, integration & stdio MCP E2E tests (Vitest)
npm run pack:check    # Verify files included in the npm tarball
```

### Run & Test Locally Against a Pinoox Project

```bash
# Run CLI directly via tsx without building
npm run dev -- inspect /path/to/pinoox-app
npm run dev -- audit /path/to/pinoox-app

# Configure an AI agent to point at your local build (--local)
npm run build
node dist/cli.js init /path/to/pinoox-app --local --agents cursor,antigravity
```

### Sync Bundled Offline Docs & Pincore API Snapshot

When Pinoox docs (`packages/docs`) or `pincore` release new Portals/helpers/docs:

```bash
npx tsx src/core/sync-knowledge.ts --docs /path/to/pinoox/packages/docs --core /path/to/pinoox/pincore
```

This regenerates `data/docs-index.json` and `data/pincore-api.json`.

### Release to npm (Automated Trusted Publishing)

Releases publish automatically to `@pinooxhq/mcp` via [`.github/workflows/publish.yml`](./.github/workflows/publish.yml) when a matching `v*` tag is pushed:

```bash
npm version patch   # or minor / major
git push origin main --follow-tags
```

---

## راهنمای فارسی

### ۱. نصب از طریق npm

**پیش‌نیاز:** Node.js نسخه `18.18` یا بالاتر (`node -v`)

#### روش اول — نصب گلوبال با npm (پیشنهادی برای استفاده روزمره)
با نصب گلوبال، دستور `pinoox-mcp` در همه پوشه‌ها در دسترس قرار می‌گیرد:

```bash
npm install -g @pinooxhq/mcp
pinoox-mcp --version
```

برای آپدیت به آخرین نسخه:

```bash
npm update -g @pinooxhq/mcp
```

#### روش دوم — اجرای مستقیم با `npx` (بدون نیاز به نصب)

```bash
npx -y @pinooxhq/mcp --version
```

#### روش سوم — نصب داخل پروژه (برای تیم و CI)

```bash
npm install -D @pinooxhq/mcp
```

---

### ۲. نحوه استفاده و راه‌اندازی روی پروژه پینوکس

#### مرحله ۱ — راه‌اندازی خودکار قوانین، Skills و MCP
ترمینال را داخل ریشه پروژه پینوکس (تک‌اپ، پلتفرم یا ورک‌اسپیس) باز کرده و اجرا کنید:

```bash
# در صورت نصب گلوبال:
pinoox-mcp init . --agents all --hooks

# یا بدون نصب با npx:
npx -y @pinooxhq/mcp init . --agents all --hooks
```

برای انتخاب فقط ایجنت‌های دلخواه:

```bash
pinoox-mcp init . --agents antigravity,cursor
pinoox-mcp init . --agents claude,codex,opencode --hooks
```

#### مرحله ۲ — فعال‌سازی در ایجنت
- **Cursor**: ادیتور را Reload کرده و در `Settings → MCP` سرور `pinoox` را روشن کنید.
- **Claude Code**: پروژه را باز کرده و تایید اتصال سرور `pinoox` را بزنید.
- **Google Antigravity**: بلوک `pinoox` را از `.agents/mcp.pinoox.json` به فایل `mcp_config.json` اضافه کنید (قوانین `.agents/rules/` و اسکیل‌های `.agents/skills/` خودکار شناسایی می‌شوند).
- **Codex / OpenCode / VS Code**: فایل‌های `.codex/config.toml`، `opencode.json` و `.vscode/mcp.json` خودکار ساخته می‌شوند؛ فقط ابزار را باز/ریلود کنید.

#### مرحله ۳ — دستورات کاربردی روزمره

```bash
# نمایش ساختار تشخیص‌داده‌شده پروژه (تک‌اپ / پلتفرم / ورک‌اسپیس)
pinoox-mcp inspect .

# ممیزی ۲۸ قانونی کد برای پیدا کردن موارد غیرپینوکسی (مناسب برای CI و قبل از کامیت)
pinoox-mcp audit .
pinoox-mcp audit . --fail-on error

# دریافت راهنمای روش بومی پینوکس برای هر قابلیت
pinoox-mcp guide "آپلود تصویر با بندانگشتی"
pinoox-mcp guide "two themes site and admin panel"
```

---

### ۳. توسعه و مشارکت در خود پکیج `@pinooxhq/mcp`

اگر قصد ویرایش سورس یا مشارکت در توسعه خود این ابزار را دارید:

```bash
# ۱. کلون و نصب وابستگی‌ها
git clone https://github.com/pinoox/pinoox-mcp.git
cd pinoox-mcp
npm install

# ۲. بررسی تایپ، بیلد و اجرای تست‌ها
npm run typecheck
npm run build
npm test
npm run pack:check

# ۳. تست محلی روی یک پروژه پینوکس با بیلد لوکال (--local)
node dist/cli.js init /path/to/pinoox-app --local --agents cursor,antigravity

# ۴. همگام‌سازی مجدد مستندات و اسنپ‌شات پورتال‌ها از pincore
npx tsx src/core/sync-knowledge.ts --docs /path/to/pinoox/packages/docs --core /path/to/pinoox/pincore

# ۵. انتشار نسخه جدید روی npm (خودکار از طریق GitHub Actions)
npm version patch
git push origin main --follow-tags
```
