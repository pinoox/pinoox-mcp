---
name: pinoox-themes
description: Pinoox 3.x theme and frontend development guide: theme.php manifests and inheritance, theme-contexts (multi-theme site + panel), Twig templates and helpers, frontend profiles (twig, hybrid, spa, ssg), @pinooxhq/vite-plugin (Vue, React, Svelte, Inertia, Vanilla), local zero-CDN asset bundling, and Sub-App SPA routing.
---

# Pinoox Themes & Frontend Development Skill

Use this skill whenever creating, customizing, or debugging Pinoox themes (`theme/{name}/`), Twig templates, Vite builds, Vue/React/Svelte SPAs, or multi-context (`site` + `panel`) UI architectures.

## 1. Choose the Right Frontend Profile

| Profile | Best For | Rendering | SEO |
|---------|----------|-----------|-----|
| `twig` | Landings, content sites, simple forms | Pure Twig HTML | Excellent |
| `hybrid` | Storefronts, catalogs, blogs with interactive widgets | Twig HTML + Vite islands | Excellent |
| `spa` | Admin panels, dashboards behind auth | Twig shell (`main.twig`) + Vue/React/Svelte router | Not needed |
| `ssg` | Static marketing sites | Build-time pre-render | Excellent |

## 2. Required Theme Files (`theme/{themeName}/`)

1. **`theme.php`** (REQUIRED for Manager listing, inheritance, and `.pinx` theme packages):
   ```php
   return [
       'name' => 'default',
       'package' => 'com_acme_shop',
       'extends' => [], // parent themes (or '@com_base/default') — NEVER put in app.php theme-extends
       'cover' => 'cover.png',
       'version-name' => '1.0.0',
       'version-code' => 1,
       'title' => ['en' => 'Default', 'fa' => 'پیش‌فرض'],
   ];
   ```
2. **`frontend.config.php`** (PHP source of truth for Vite & CLI):
   ```php
   return [
       'profile' => 'spa',   // twig | hybrid | spa | ssg
       'stack'   => 'vue',   // twig | vite | vue | react | svelte | inertia
       'entry'   => 'src/main.js',
       'manifest' => 'dist/.vite/manifest.json',
       'mount'   => '#app',
       'dev'     => ['port' => 5173], // MUST be unique per theme in the same app/platform!
   ];
   ```
3. **`vite.config.js`** (for Vite themes — uses `@pinooxhq/vite-plugin`):
   - **Vue**: `pinoox(['src/main.js'])` + `vue(pinooxVueTemplateOptions())` from `@pinooxhq/vite-plugin/vue`.
   - **React / Svelte / Vanilla**: `pinoox(['src/main.jsx'])` + framework plugin. **NEVER** import `@pinooxhq/vite-plugin/vue` in React/Svelte themes!

## 3. Pinoox Twig Helpers

Always use native Twig helpers instead of hardcoded paths or script tags:
- `{{ seo_tags()|raw }}` (fed by `View::shareSeo([...])` in controllers)
- `{{ pinoox_bootstrap(bootstrap|default({}))|raw }}` (injects `window.__PINOOX__`)
- `{{ vite_tags('src/main.js')|raw }}` (auto HMR in dev, hashed manifest assets in prod)
- `{{ vite_css_tags(...) |raw }}`, `{{ vite_js_tags(...) |raw }}`, `{{ vite_asset('src/logo.png') }}`
- `{{ url('products') }}`, `{{ url().app }}`, `{{ url().file(id) }}`, `{{ file_thumb(id) }}`
- `{{ assets('dist/app.css') }}` (theme assets), `{{ t('key') }}` (translations)
- `{{ mount_path() }}`, `{{ is_sub_app() }}`, `{{ sub_app_context('key') }}`

## 4. Multi-Context Themes (Site + Panel in One App)

When one app has both a public site and an admin panel:
- Define `theme-context` (default) and `theme-contexts` (`site`, `panel`, ...) in `app.php` with per-context `path`, `theme`, `auth.client.loginUrl`, and `frontend`.
- Attach contexts in `routes/web.php` using `collection(context: 'site', ...)` and `collection(context: 'panel', flows: ['auth'], ...)`.
- **Never** attach `theme.*` flows to pure JSON API routes.
- **Port Isolation Rule**: Assign a unique `dev.port` (`5173`, `5174`, `5175`) to each Vite theme. Never call `{{ vite_tags(...) }}` in a Twig-only `site` theme when `panel` runs Vite on `:5173` — load built assets via `{{ assets('dist/main.css') }}` or configure a dedicated `frontend.config.php` + port.

## 5. SPA Base Path, Sub-Apps & Local-First Assets

- **Dynamic Router Base (Mandatory)**: Never hardcode `createWebHistory('/panel')`. Always read:
  ```js
  const base = window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || '/';
  ```
- **Zero External CDNs**: Bundle fonts (e.g. Vazirmatn/Vazir `.woff2`) and assets locally inside the theme. Never load `fonts.googleapis.com`, `cdnjs`, `unpkg`, or `jsdelivr`.
- **Dev Workflow**: Always run `pinx dev` (single-app) or `php pinoox fe {pkg} dev --theme=all` (platform) and open the **PHP URL** (`http://127.0.0.1:8000/...`), NEVER the raw Vite port. Build production assets with `pinx fe:b` / `php pinoox fe {pkg} build`.
