---
name: pinoox-ecosystem
description: Multi-app Pinoox 3.x architecture: Sub-Apps and App Mounting, Transport shared users/auth/storage/access, App dependencies (depends and use_app), Pinx Workspaces (pinx.workspace.json and pinx ws:*), external app linking, AppDevRegistry discovery, Pinion chunked uploads, Pinker caching, and Pinroll deployment.
---

# Pinoox Multi-App Ecosystem, Sub-Apps & Deployment Skill

Use this skill when connecting multiple Pinoox apps, mounting Sub-Apps (such as Payment or SMS apps), sharing authentication/storage via `Transport`, managing `pinx.workspace.json` workspaces, or packaging/deploying apps with Pinx & Pinroll.

## 1. Sub-Apps & App Mounting

Mount any independent Pinoox app under a host app subpath without rewriting guest routes:

```php
use Pinoox\Portal\Auth;
use Pinoox\Portal\Route;

Route::subApp('/pay', 'com_pinoox_pay')
    ->routes('routes/site/web.php')       // selective route file (or ->only('site') tag filter)
    ->config(['theme' => 'minimal'])      // safe in-memory LayeredConfig overlay
    ->context([
        'is_manager' => fn () => (bool) Auth::user()?->is_admin, // ALWAYS use lazy closures!
        'embed_mode' => true,
    ])
    ->name('shop.pay');
```

Or declare declaratively in host `app.php -> sub_apps`:
```php
'sub_apps' => [
    '/pay' => ['app' => 'com_pinoox_pay', 'routes' => 'routes/site/web.php', 'share_auth' => true],
],
```

### Guest Sub-App Rules
- Restrict standalone access in guest `app.php`: `'subapp_only' => true`, `'allowed_hosts' => ['com_host_app']`.
- Inspect state via `is_sub_app()`, `sub_app_parent()`, `sub_app_context('key')`, `sub_app_mount_path()`, Twig `{{ mount_path() }}`.
- Guest SPA routers MUST use `window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || '/'`.
- Avoid `theme_flow_aliases()` in guest `app.php` if targeting pincore < 3.15 so host `theme.*` aliases are never overwritten.

## 2. Transport (Sharing Users, Auth, Storage & Access)

Configure `transport` in `app.php`:
- **Scenarios**: `full`, `user` (`user_table`, `auth_config`, `auth_cookie`, `session_token`), `storage` (`file_storage`), `access` (`access_table`).
- **Valid Scopes**: `'local'`, `'platform'`, `'host'`, or explicit `'{package}'` (NEVER `'pincore'`).
- **Automatic `auth.client` inheritance**: When a consumer app sets `'transport' => ['user' => 'com_acme_account']`, `AuthConfig::forClient()` inherits `loginUrl`, `baseUrl`, and `endpoints` automatically with `strategy => 'remote'` — do not duplicate auth blocks!
- Never start `auth.client.endpoints` values with a leading `/` (`'auth/login'`, NOT `'/auth/login'`).

## 3. App Dependencies (`depends`) & Cross-App Resources (`use_app()`)

- Declare hard/soft requirements in `app.php`: `'depends' => ['com_acme_account' => '>=1', 'com_sms' => ['optional' => true]]`.
- Access sibling apps safely at runtime:
  - `use_app('com_acme_shop')->exists()` / `->config('key')` / `->lang('key')` / `->path('...')` / `->actionUrl('home')` / `->when(fn ($app) => ...)`
  - Cross-app URLs (with automatic `AppDevRegistry` discovery!): `url('@com_pinoox_pay/checkout')`, `Url::forApp('com_pinoox_pay')`.
- Validate dependency graph via `php pinoox app:deps --json` or `pinx ws:deps --json`.

## 4. Local Multi-App Development & Workspaces

Three official local multi-app workflows:
1. **Multi-App Workspace (`pinx.workspace.json`)**:
   - `{"name": "ecosystem", "root": "com_acme_hub"}`
   - Run `pinx ws:ls`, `pinx ws:deps`, `pinx ws:sync`, `pinx ws:dev` (**gateway mode** serves all apps under one origin `http://127.0.0.1:8000` so shared cookies/auth work with zero CORS issues!).
2. **External App Linking (single-app + sibling)**:
   - `pinx app:link ../com_pinoox_sms --route=/sms` (creates symlink, registers autoloading & router; add `apps/{pkg}/.env` for dual-database isolation).
3. **Independent Dev Servers (`AppDevRegistry`)**:
   - Start each app with `pinx dev --port=8001`, `pinx dev --port=8002` — Pinoox auto-registers live origins in `~/.pinoox/dev_apps.json` and resolves `url('@com_pkg/...')` automatically.

## 5. Pinker, Pinion, Packaging & Pinroll Deploy

- **Pinker** (config/route/boot bake cache): `pinx pinker:st` / `pinx pinker:rb` / `pinx pinker:df`.
- **Pinion** (resumable chunked uploads): `pinx pinion:list --json`, `pinx pinion:clean`.
- **Build & Release**: `pinx doctor --json` -> `pinx test` -> `pinx fe:b` -> `pinx build` or `pinx release --bump=patch`.
- **Pinroll Deploy**: `pinx pinroll:check {host}` -> `pinx deploy {host}` (ships ONLY the app `.pinx` — never use `--full` for routine updates).
