# `@pinooxhq/mcp`

[![npm version](https://img.shields.io/npm/v/@pinooxhq/mcp.svg)](https://www.npmjs.com/package/@pinooxhq/mcp)
[![CI](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**AI-native MCP server, Pinoox-First code auditor, Agent Skills, and multi-agent DX toolkit for Pinoox 3.x.**

Works across all **3 Pinoox project modes** (**Single-App `pinx`**, **Multi-App Platform `php pinoox`**, and **Multi-App Workspace `pinx ws:*`**) and all major AI coding tools:

- **Google Antigravity** (`.agents/rules/`, `.agents/skills/`, MCP)
- **Cursor** (`.cursor/mcp.json`, `.cursor/rules/*.mdc`, Skills)
- **Claude Code** (`.mcp.json`, `CLAUDE.md`, `.claude/skills/`, `PostToolUse` audit hook)
- **OpenAI Codex** (`AGENTS.md`, `.agents/skills/`, `.codex/config.toml`)
- **OpenCode** (`opencode.json`, `AGENTS.md`, `.agents/skills/`)
- **VS Code / GitHub Copilot** (`.vscode/mcp.json`, `.github/copilot-instructions.md`)
- **Windsurf** (`.windsurfrules`, `.agents/skills/`, MCP)

> **فارسی:** برای راهنمای گام‌به‌گام فارسی به بخش [راهنمای نصب و راه‌اندازی مرحله‌به‌مرحله (فارسی)](#راهنمای-نصب-و-راهاندازی-مرحلهبهمرحله-فارسی) در پایین صفحه بروید.

---

## Why `@pinooxhq/mcp`?

Without live framework grounding, AI coding agents fall back to raw PHP or Laravel habits (`request()`, `curl_init()`, `move_uploaded_file()`, `Pinoox\Portal\Router::get()`, `new PDO()`, `Illuminate\Database\Eloquent\Model`, hardcoded `/storage/...`, external CDNs).

`@pinooxhq/mcp` prevents this at **3 layers**:

1. **Before coding**: Always-on rules + 5 modular Agent Skills + `pinoox_guide` enforce the Pinoox-First preference order (Helpers → Portals → Base Classes → CLI).
2. **During coding**: 22 MCP tools give real-time project introspection, **180 offline EN/FA docs**, **live reflection of installed `vendor/pinoox/pincore` Portals & helpers**, and **15 project-aware blueprints** for backend & themes.
3. **After coding**: A 28-rule static compliance auditor (`audit_pinoox_code` / `npx @pinooxhq/mcp audit` / optional Claude `PostToolUse` hook) catches any non-Pinoox code and shows the exact native replacement.

---

## Step-by-Step Installation & Setup

### Step 1 — Prerequisites

- **Node.js `>= 18.18`** (check with `node -v`)
- Any Pinoox 3.x project (Single-App, Multi-App Platform, or Pinx Workspace)

No global install is required — `npx -y @pinooxhq/mcp` runs directly from npm.

### Step 2 — Run One-Command Project Setup

Open a terminal inside your Pinoox project root and run:

```bash
# Configure all supported AI agents at once (safe merge — preserves existing MCP configs)
npx -y @pinooxhq/mcp init . --agents all --hooks
```

Or pick only the agent(s) you use:

```bash
npx -y @pinooxhq/mcp init . --agents cursor,claude --hooks
npx -y @pinooxhq/mcp init . --agents antigravity
npx -y @pinooxhq/mcp init . --agents codex,opencode
```

Useful flags:
- `--dry-run` — preview files without writing anything
- `--hooks` — adds a Claude Code `PostToolUse` hook to auto-audit edits
- `--force` — overwrite existing instruction/skill files

### Step 3 — Connect Your AI Tool

Most editors pick up the generated files automatically after a reload/restart:

| AI Tool | Files Created by `init` | Extra Step |
|---------|-------------------------|------------|
| **Cursor** | `.cursor/mcp.json`, `.cursor/rules/pinoox-first.mdc`, `.cursor/rules/pinoox-themes.mdc`, `.agents/skills/` | Restart/reload Cursor and enable `pinoox` in **Settings → MCP** |
| **Claude Code** | `.mcp.json`, `CLAUDE.md`, `.claude/skills/`, `.claude/settings.json` (with `--hooks`) | Open project in Claude Code and approve the `.mcp.json` `pinoox` server |
| **Google Antigravity** | `.agents/rules/pinoox-first.md`, `.agents/skills/`, `AGENTS.md`, `.agents/mcp.pinoox.json` | Copy the `pinoox` block from `.agents/mcp.pinoox.json` into Antigravity's MCP config (`mcp_config.json`) |
| **OpenAI Codex** | `.codex/config.toml`, `AGENTS.md`, `.agents/skills/` | Ready out of the box |
| **OpenCode** | `opencode.json`, `AGENTS.md`, `.agents/skills/` | Ready out of the box |
| **VS Code / Copilot** | `.vscode/mcp.json`, `.github/copilot-instructions.md` | Reload VS Code and trust the MCP server when prompted |
| **Windsurf** | `.windsurfrules`, `.agents/skills/` | Add the `pinoox` MCP snippet from [`examples/cursor.mcp.json`](./examples/cursor.mcp.json) in Windsurf MCP settings |

<details>
<summary><strong>Manual MCP Config Snippets (if you prefer configuring MCP without running <code>init</code>)</strong></summary>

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

### Step 4 — Verify Everything Works

Run these two quick checks in your project terminal:

```bash
# 1. Confirm project detection (single-app, platform, or workspace)
npx -y @pinooxhq/mcp inspect .

# 2. Run the 28-rule Pinoox-First compliance audit
npx -y @pinooxhq/mcp audit .
```

Then ask your AI agent:
> *"Use `project_info` and `frontend_info` to summarize this Pinoox project, then audit our controllers with `audit_pinoox_code`."*

---

## CLI Quick Reference

```bash
# Start MCP stdio server (default)
npx -y @pinooxhq/mcp serve --root /path/to/project

# Setup rules, 5 Agent Skills, and MCP configs for AI tools
npx -y @pinooxhq/mcp init . --agents all --hooks

# Audit any file, app, theme, or workspace (great for CI / pre-commit)
npx -y @pinooxhq/mcp audit . --fail-on error

# Ask "How to do X the Pinoox way?" (supports English & Persian)
npx -y @pinooxhq/mcp guide "upload avatar image with thumbnail"
npx -y @pinooxhq/mcp guide "two themes site and admin panel"

# Inspect detected project mode, apps, themes, and packages
npx -y @pinooxhq/mcp inspect .

# Optional global install (gives `pinoox-mcp` command everywhere)
npm install -g @pinooxhq/mcp
```

---

## MCP Capabilities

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

## Maintainers: Sync Docs & Release

```bash
# Refresh offline docs & pincore API snapshot from a local Pinoox checkout
npx tsx src/core/sync-knowledge.ts --docs /path/to/pinoox/packages/docs --core /path/to/pinoox/pincore

# Bump version and trigger automated GitHub Actions Trusted Publishing to npm
npm version patch   # or minor / major
git push origin main --follow-tags
```

---

## راهنمای نصب و راه‌اندازی مرحله‌به‌مرحله (فارسی)

**`@pinooxhq/mcp`** کیت رسمی هوش مصنوعی برای **پینوکس ۳** است که باعث می‌شود تمام ایجنت‌های برنامه‌نویسی (Antigravity، Cursor، Claude Code، Codex، OpenCode، VS Code و Windsurf) اپ‌ها و قالب‌ها را **دقیقاً با امکانات بومی پینوکس** (هلپرها، پورتال‌ها، Flowها، مدل‌ها، قالب‌های Twig/Vite و Sub-App) توسعه دهند و کد خام PHP نزنند.

### پیش‌نیاز
- نصب بودن **Node.js نسخه ۱۸.۱۸ یا بالاتر** (`node -v`)
- یک پروژه پینوکس ۳ (تک‌اپ `pinx`، پلتفرم چنداپ `php pinoox` یا ورک‌اسپیس `pinx ws:*`)

### مرحله ۱ — راه‌اندازی خودکار با یک دستور
ترمینال را داخل پوشه اصلی پروژه پینوکس خود باز کنید و اجرا کنید:

```bash
npx -y @pinooxhq/mcp init . --agents all --hooks
```

این دستور به‌صورت هوشمند نوع پروژه شما را تشخیص می‌دهد و **بدون خراب کردن تنظیمات قبلی**، قوانین Always-On، هر ۵ اسکیل پینوکس و فایل تنظیمات MCP را برای همه ایجنت‌ها ایجاد می‌کند.

> اگر فقط از یک یا دو ابزار استفاده می‌کنید، نام همان‌ها را بدهید:
> ```bash
> npx -y @pinooxhq/mcp init . --agents antigravity,cursor
> ```

### مرحله ۲ — فعال‌سازی در ایجنت موردنظر
- **Cursor**: ادیتور را Reload کنید و در `Settings → MCP` سرور `pinoox` را روشن کنید.
- **Claude Code**: پروژه را باز کنید و پیغام تایید سرور `pinoox` از `.mcp.json` را قبول کنید.
- **Google Antigravity**: بخش `pinoox` را از فایل ساخته‌شده `.agents/mcp.pinoox.json` داخل `mcp_config.json` خود کپی کنید (قوانین `.agents/rules/` و اسکیل‌های `.agents/skills/` خودکار شناسایی می‌شوند).
- **Codex / OpenCode / VS Code**: فایل‌های `.codex/config.toml`، `opencode.json` و `.vscode/mcp.json` آماده هستند؛ کافیست ابزار را باز/ریلود کنید.

### مرحله ۳ — تست و اطمینان از کارکرد
در ترمینال پروژه این دو دستور را بزنید:

```bash
# نمایش اطلاعات تشخیص‌داده‌شده از پروژه (تک‌اپ / پلتفرم / ورک‌اسپیس)
npx -y @pinooxhq/mcp inspect .

# ممیزی ۲۸ قانونی کد برای پیدا کردن موارد غیرپینوکسی (cURL خام، آپلود دستی، CDN خارجی و...)
npx -y @pinooxhq/mcp audit .

# دریافت راهنمای روش استاندارد پینوکس برای هر قابلیت
npx -y @pinooxhq/mcp guide "آپلود تصویر با بندانگشتی"
```

در چت ایجنت هم می‌توانید برای تست بنویسید:
> «با `project_info` و `frontend_info` ساختار این پروژه پینوکس را بررسی کن و با `audit_pinoox_code` کنترلرها را چک کن.»
