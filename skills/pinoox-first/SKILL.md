---
name: pinoox-first
description: Core Pinoox 3.x development discipline for single-app, multi-app platform, and workspace projects. Always activate before writing PHP, Twig, routes, models, uploads, HTTP calls, or config in any Pinoox project to ensure native platform APIs are used instead of plain PHP or Laravel habits.
---

# Pinoox-First Core Workflow

Use this skill on **every** Pinoox 3.x task so you always solve problems using Pinoox's built-in helpers, Portals, base classes, and CLI tools instead of hand-rolling raw PHP or assuming Laravel APIs.

## 1. Detect Project Mode First

Before creating or editing files, identify which Pinoox mode the repository uses (call `project_info` if `pinoox-mcp` is connected):

| Project Mode | Marker Files | App Code Root | CLI |
|--------------|--------------|---------------|-----|
| **Single-App** | Root `app.php` + `bin/pinx` | Root `Controller/`, `Model/`, `routes/`, `theme/` | `pinx` / `php bin/pinx` |
| **Platform** | Root `pinoox` + `apps/` | `apps/{package}/Controller/`, `Model/`, `routes/`, `theme/` | `php pinoox` |
| **Workspace** | `pinx.workspace.json` + sibling app dirs | `{package}/Controller/`, `Model/`, `routes/`, `theme/` | `pinx ws:*` |

Namespace always includes the package name from `app.php`: `App\{package}\Controller`, `App\{package}\Model`, `App\{package}\Flow`, `App\{package}\Event`, `App\{package}\Listener`, `App\{package}\Portal`, `App\{package}\Component`.

## 2. Mandatory Investigation Order

Never guess Pinoox APIs from memory. Follow this exact order:

1. **Pinoox Guide & Docs**: Call `pinoox_guide` / `search_docs` / `fetch_doc` (or inspect `packages/docs/en/`).
2. **Live Pincore API Verification**: Call `inspect_pincore_api` (or read `vendor/pinoox/pincore/Portal/` and `functions/` — read-only, **NEVER modify**).
3. **Project Precedent & Blueprints**: Call `read_app_manifest`, `list_routes`, `list_models`, `frontend_info`, or `scaffold_blueprint`.
4. **Plain PHP / Symfony — Last Resort Only**: Only drop down when Pinoox genuinely has no API, and explicitly note why.

## 3. Strict Preference Ladder (Highest -> Lowest)

1. **Global Helpers (`pincore/functions/*.php`)**:
   - Config & Env: `config()`, `_env()`, `env()`
   - URLs & Paths: `url()`, `file_url()`, `file_thumb()`, `file_temporary_url()`, `assets()`, `asset()`, `path()`, `route()`
   - Auth & Access: `auth()`, `user()`, `isLogin()`, `can()`, `cannot()`
   - Views & Responses: `redirect()`, `response()`, `render()`, `seo_tags()`, `vite_tags()`, `pinoox_bootstrap()`
   - Dates & i18n: `now()`, `today()`, `jalali()`, `date_display()`, `jformat()`, `date_ago()`, `t()`, `lang()`
   - Events & Cross-App: `event()`, `event_listen()`, `event_fake()`, `use_app()`, `is_sub_app()`, `sub_app_context()`, `transaction()`
2. **Core Portals (`Pinoox\Portal\*`)**:
   `File`, `Http`, `View`, `Route`, `Config`, `Url`, `Path`, `Storage`, `Validation`, `Date`, `Auth`, `Access`, `Event`, `SubApp`, `Transport`, `RateLimiter`, `Cors`, `Pinion`, `Pinker`, `Database\DB`, `Database\Schema`.
3. **Pinoox Base Classes & Builders**:
   `ApiController`, `Controller`, `Pinoox\Component\Database\Model`, `MigrationBase`, `PatchBase`, `FormRequest`, `ApiResource`, `BootstrapFlow`, `ApiAuthFlow`, `AccessFlow`, `AuthFlow`, `File::upload()->save()`.
4. **Official CLI Scaffolding**:
   `pinx make controller|model|migration|patch|portal|form-request|seeder|test` or `php pinoox ...:create`.

## 4. Non-Negotiable Anti-Pattern Bans

- **NEVER** modify `vendor/pinoox/pincore/`.
- **NEVER** use `Pinoox\Portal\Router::get/post/...` (use `use function Pinoox\Router\{get, post, group, collection, fallback, subApp}` or `Pinoox\Portal\Route`).
- **NEVER** call global `request()` (does not exist — inject `Pinoox\Component\Http\Request $request` or call `runtime()->getRequest()`).
- **NEVER** call `Url::get()` or `Url::app()` (use `url()`, `Url::link()`, `Url::forApp()`).
- **NEVER** upload files with `move_uploaded_file()`, `$file->move()`, `file_put_contents()`, or manual `FileModel::create()` (use `File::upload(...)->save()`).
- **NEVER** use raw cURL, Guzzle, or `file_get_contents('https://...')` (use `Pinoox\Portal\Http`).
- **NEVER** extend `Illuminate\Database\Eloquent\Model` directly (extend `Pinoox\Component\Database\Model`).
- **NEVER** use raw `$_GET`, `$_POST`, `$_FILES`, `$_SESSION`, `$_COOKIE`, `new PDO`, `header('Location: ...')`, or `require '*.config.php'`.
- **NEVER** name folders `Controllers/`, `Models/`, or `migrations/` — always `Controller/`, `Model/`, `database/migrations/`.

## 5. Mandatory Verification Gate

After writing or editing code, ALWAYS run `audit_pinoox_code` (or `npx -y @pinooxhq/mcp audit`) and resolve every error and warning before finishing.
