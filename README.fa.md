<div dir="rtl">

# `@pinooxhq/mcp`

[![npm version](https://img.shields.io/npm/v/@pinooxhq/mcp.svg)](https://www.npmjs.com/package/@pinooxhq/mcp)
[![CI](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/pinoox/pinoox-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**زبان‌ها:** [English](./README.md) · **فارسی**

**سرور MCP، ممیز کد Pinoox-First، مجموعه Agent Skills و ابزار توسعه چند-ایجنت برای پینوکس ۳.**

سازگار با هر **۳ حالت پروژه پینوکس** (**تک‌اپ `pinx`**، **پلتفرم چنداپ `php pinoox`** و **ورک‌اسپیس چنداپ `pinx ws:*`**) و تمام ابزارهای برنامه‌نویسی هوش مصنوعی:

- **Google Antigravity** (`.agents/rules/`، `.agents/skills/`، MCP)
- **Cursor** (`.cursor/mcp.json`، `.cursor/rules/*.mdc`، Skills)
- **Claude Code** (`.mcp.json`، `CLAUDE.md`، `.claude/skills/`، هوک `PostToolUse`)
- **OpenAI Codex** (`AGENTS.md`، `.agents/skills/`، `.codex/config.toml`)
- **OpenCode** (`opencode.json`، `AGENTS.md`، `.agents/skills/`)
- **VS Code / GitHub Copilot** (`.vscode/mcp.json`، `.github/copilot-instructions.md`)
- **Windsurf** (`.windsurfrules`، `.agents/skills/`، MCP)

**فهرست:** [۱. نصب از طریق npm](#۱-نصب-از-طریق-npm) · [۲. نحوه استفاده و راه‌اندازی](#۲-نحوه-استفاده-و-راهاندازی) · [۳. قابلیت‌های MCP](#۳-قابلیتهای-mcp) · [۴. توسعه و مشارکت](#۴-توسعه-و-مشارکت)

---

## ۱. نصب از طریق npm

**پیش‌نیاز:** Node.js نسخه `18.18` یا بالاتر (`node -v`)

### روش اول — نصب گلوبال با npm (پیشنهادی برای استفاده روزمره)

با نصب گلوبال، دستور `pinoox-mcp` در تمام پوشه‌ها در دسترس خواهد بود:

```bash
npm install -g @pinooxhq/mcp
pinoox-mcp --version
```

> **اگر قبلاً نسخه قدیمی `pinoox-mcp` را گلوبال نصب کرده‌اید:** ابتدا `npm uninstall -g pinoox-mcp` را اجرا کنید تا باینری قدیمی در `PATH` جایگزین `@pinooxhq/mcp` نشود.

برای به‌روزرسانی به آخرین نسخه:

```bash
npm update -g @pinooxhq/mcp
```

### روش دوم — اجرای مستقیم با `npx` (بدون نصب)

```bash
npx -y @pinooxhq/mcp --version
```

### روش سوم — نصب داخل پروژه (برای تیم و CI)

```bash
npm install -D @pinooxhq/mcp
```

سپس با `npx pinoox-mcp ...` اجرا کنید یا در `scripts` پروژه قرار دهید.

---

## ۲. نحوه استفاده و راه‌اندازی

### مرحله ۱ — راه‌اندازی پروژه پینوکس

ترمینال را داخل ریشه پروژه پینوکس (تک‌اپ، پلتفرم یا ورک‌اسپیس) باز کنید و اجرا کنید:

```bash
# در صورت نصب گلوبال:
pinoox-mcp init . --agents all --hooks

# یا بدون نصب با npx:
npx -y @pinooxhq/mcp init . --agents all --hooks
```

برای انتخاب فقط ایجنت‌های دلخواه خود:

```bash
pinoox-mcp init . --agents antigravity,cursor
pinoox-mcp init . --agents claude,codex,opencode --hooks
```

فلگ‌های کاربردی `init`:
- `--dry-run` — پیش‌نمایش فایل‌ها بدون ایجاد تغییر روی دیسک
- `--hooks` — نصب هوک `PostToolUse` برای Claude Code جهت ممیزی خودکار کدها پس از ویرایش
- `--force` — بازنویسی فایل‌های قوانین/اسکیل موجود

> تنظیمات MCP قبلی شما به‌صورت امن Merge می‌شوند و هیچ سرور دیگری حذف نمی‌شود.

### مرحله ۲ — فعال‌سازی در ایجنت موردنظر

| ابزار | فایل‌های ایجادشده توسط `init` | اقدام نهایی |
|-------|-------------------------------|-------------|
| **Cursor** | `.cursor/mcp.json`، `.cursor/rules/pinoox-first.mdc`، `.cursor/rules/pinoox-themes.mdc`، `.agents/skills/` | ادیتور را Reload کرده و در **Settings → MCP** سرور `pinoox` را روشن کنید |
| **Claude Code** | `.mcp.json`، `CLAUDE.md`، `.claude/skills/`، `.claude/settings.json` | پروژه را باز کرده و اتصال سرور `pinoox` را تایید کنید |
| **Google Antigravity** | `.agents/rules/pinoox-first.md`، `.agents/skills/`، `AGENTS.md`، `.agents/mcp.pinoox.json` | بلوک `pinoox` را از `.agents/mcp.pinoox.json` به `mcp_config.json` اضافه کنید |
| **OpenAI Codex** | `.codex/config.toml`، `AGENTS.md`، `.agents/skills/` | بلافاصله آماده استفاده است |
| **OpenCode** | `opencode.json`، `AGENTS.md`، `.agents/skills/` | بلافاصله آماده استفاده است |
| **VS Code / Copilot** | `.vscode/mcp.json`، `.github/copilot-instructions.md` | VS Code را Reload کرده و سرور MCP را تایید کنید |
| **Windsurf** | `.windsurfrules`، `.agents/skills/` | تنظیمات سرور `pinoox` را از [`examples/cursor.mcp.json`](./examples/cursor.mcp.json) در بخش MCP اضافه کنید |

<details>
<summary><strong>تنظیم دستی MCP (در صورت عدم استفاده از دستور <code>init</code>)</strong></summary>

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

### مرحله ۳ — دستورات کاربردی روزمره و CI

```bash
# نمایش نوع پروژه (تک‌اپ / پلتفرم / ورک‌اسپیس)، اپ‌ها و قالب‌ها
pinoox-mcp inspect .

# ممیزی ۲۸ قانونی کد برای انطباق با استانداردهای بومی پینوکس
pinoox-mcp audit .
pinoox-mcp audit . --fail-on error

# پرسش روش استاندارد پینوکس برای هر قابلیت (فارسی و انگلیسی)
pinoox-mcp guide "آپلود تصویر با بندانگشتی"
pinoox-mcp guide "two themes site and admin panel"

# اجرای دستی سرور MCP روی stdio
pinoox-mcp serve --root /path/to/your-pinoox-project
```

برای تست اتصال داخل چت ایجنت می‌توانید بنویسید:
> «با `project_info` و `frontend_info` ساختار این پروژه پینوکس را بررسی کن و با `audit_pinoox_code` کنترلرها را چک کن.»

---

## ۳. قابلیت‌های MCP

### ۲۲ ابزار MCP

| دسته | ابزارها |
|------|---------|
| **پروژه و اپ‌ها** | `project_info`، `list_apps`، `read_app_manifest`، `project_doctor`، `list_cli_commands`، `run_cli`، `read_project_file` |
| **بازرسی بک‌اند** | `list_routes`، `list_models`، `db_schema`، `migration_status`، `list_config_keys`، `list_env_keys`، `pinker_status`، `read_log_entries` |
| **قالب‌ها و فرانت‌اند** | `frontend_info` (بررسی `theme.php`، `frontend.config.php`، `@pinooxhq/vite-plugin`، `theme-contexts`، وضعیت HMR و تداخل پورت Vite) |
| **هوش پینوکس-محور** | `pinoox_guide`، `search_docs` (انگلیسی و فارسی)، `fetch_doc`، `inspect_pincore_api` (بازتاب زنده از `pincore`)، `scaffold_blueprint` (۱۵ الگو)، `audit_pinoox_code` (۲۸ قانون ممیزی) |

### ۶ Resource و ۶ Prompt

- **Resources**: `pinoox://rules/pinoox-first`، `pinoox://reference/helpers`، `pinoox://reference/portals`، `pinoox://reference/anti-patterns`، `pinoox://project/summary`، `pinoox://docs/{lang}/{+slug}`
- **Prompts**: `pinoox-develop-feature`، `pinoox-create-theme`، `pinoox-build-api`، `pinoox-integrate-subapp`، `pinoox-audit-codebase`، `pinoox-upgrade-to-pinoox-way`

### ۵ Agent Skill همراه پکیج (`skills/`)

- `pinoox-first` — قوانین پایه Pinoox-First و نردبان اولویت
- `pinoox-backend` — Routing، `ApiController`، Flows، Eloquent/Migrations/Patches، `File`، `Http`، `Date`، Events، Portals
- `pinoox-themes` — `theme.php`، `theme-contexts`، Twig helpers، پروفایل‌های `twig/hybrid/spa/ssg`، `@pinooxhq/vite-plugin`، حذف CDN
- `pinoox-ecosystem` — Sub-Apps، `Transport`، `depends` و `use_app()`، ورک‌اسپیس `pinx ws:*`، `Pinion`، `Pinker`، `Pinroll`
- `pinoox-testing` — تست‌های Pest، DevDB، `event_fake()`، `pinx doctor` و Pinx Inspector

---

## ۴. توسعه و مشارکت

این بخش مخصوص توسعه‌دهندگانی است که می‌خواهند سورس خود `@pinooxhq/mcp` را ویرایش یا منتشر کنند.

```bash
# ۱. کلون و نصب وابستگی‌ها
git clone https://github.com/pinoox/pinoox-mcp.git
cd pinoox-mcp
npm install

# ۲. بررسی تایپ، بیلد، تست‌ها و بررسی پکیج
npm run typecheck
npm run build
npm test
npm run pack:check

# ۳. تست محلی روی یک پروژه پینوکس با بیلد لوکال (--local)
node dist/cli.js init /path/to/pinoox-app --local --agents cursor,antigravity

# ۴. همگام‌سازی مجدد مستندات و اسنپ‌شات پورتال‌ها از pincore
npx tsx src/core/sync-knowledge.ts --docs /path/to/pinoox/packages/docs --core /path/to/pinoox/pincore

# ۵. انتشار خودکار نسخه جدید روی npm از طریق GitHub Actions (Trusted Publishing)
npm version patch   # یا minor / major
git push origin main --follow-tags
```

</div>
