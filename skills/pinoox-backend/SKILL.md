---
name: pinoox-backend
description: Idiomatic Pinoox 3.x backend architecture: HMVC routing, Controllers and ApiController, Flows (middleware), Validation and FormRequest, Eloquent Models, Migrations and Patches, File uploads, Http client, Date/Jalali, Events/Listeners, Portals/Components, Access RBAC, boot.php, lifecycle.php, and schedules.
---

# Pinoox Backend Development Skill

Use this skill whenever building or modifying Pinoox PHP backend code (routes, controllers, APIs, flows, models, migrations, services, events, uploads, HTTP integrations, or schedules).

## 1. Routing (`routes/`)

Register route files in `app.php -> router.routes`. Import functional helpers from `Pinoox\Router` or use `Pinoox\Portal\Route`:

```php
use function Pinoox\Router\{get, post, put, patch, delete, query, any, group, collection, action, fallback, subApp};
```

- **Named actions**: `routes/actions.php` (`action('home', [MainController::class, 'index'])`) referenced via `'@home'`.
- **Expressive params**: `get('/users/{id?:int}', ...)`, `get('/docs/{path*}', ...)`, `get('/orders/{status:pending|paid}', ...)`.
- **API manifests (`routes/api.php`)**: wrap routes in `return routes(['version' => 'v1', 'prefix' => '', 'routes' => collect(function () { ... })]);`.
- **Route protection**: `->flows(['api.auth', 'throttle:api'])->permission('shop.orders.view')`.
- **Fallbacks**: `fallback(fn () => View::render('pages/404'))` or scoped API fallback inside `group(['prefix' => '/api'], ...)`.
- **Never** use `Pinoox\Portal\Router::get(...)`.

## 2. Controllers & JSON APIs (`Controller/` — Singular!)

- **HTML pages**: extend `Pinoox\Component\Kernel\Controller\Controller` and return `View::render('pages/home', $data)`.
- **JSON APIs**: extend `Pinoox\Component\Kernel\Controller\ApiController`:
  - `$this->ok($data, $message, $meta, $status)`
  - `$this->fail('CODE', 'message', $details, $status)`
  - `$this->resource(MyResource::make($model))`
  - `$this->paginator($paginator, MyResource::class)`
  - `$this->collection($items, MyResource::class)`
  - `$this->validate($rules)` (or inject a `FormRequest` / `Request $request`).
- **Request injection**: Always type-hint `Pinoox\Component\Http\Request $request` (`$request->get()`, `$request->queryOne()`, `$request->requestOne()`, `$request->file()`, `$request->validate()`). There is NO global `request()` helper.

## 3. Flows (Middleware) (`Flow/`)

Prefer built-in core Flows before writing custom ones:
- `Pinoox\Flow\BootstrapFlow` (`bootstrap`) — resets/boots Auth and sets `bootstrap` payload for `window.__PINOOX__`. Extend and override `bootstrapProps(Request $request)` for extra client props.
- `Pinoox\Flow\ApiAuthFlow` (`api.auth`) — JSON API auth guard (`401`/`403` `ApiResponse`).
- `Pinoox\Flow\AccessFlow` — extend and implement `authorize(Request $request, ?Route $route): bool` for clean 401 vs 403 separation.
- `Pinoox\Flow\AuthFlow` — extend and implement `exit(Request $request, Route $route)` for web login redirects.
- Built-in route aliases: `throttle:{limiter}`, `cors:{policy}`, `resolve`, and auto-registered `theme.{context}`.

Register app-wide flows in `app.php -> flow` and short aliases in `app.php -> alias`.

## 4. Database, Models, Migrations & Patches

- **Models (`Model/`)**: extend `Pinoox\Component\Database\Model` (auto app connection & table prefix). Keep logical table constants in `Model/Table.php`. Pin cross-app models via `protected ?string $package = 'com_other_app';`.
- **Migrations (`database/migrations/`)**: return an anonymous class extending `Pinoox\Component\Migration\MigrationBase`. Use logical table names on `$this->schema->create('posts', ...)` — prefix is automatic. Always implement `down(): void`. Point foreign keys to platform tables using `->on([\Pinoox\Model\Table::USER, 'platform'])`.
- **Seeders vs Patches**: Migrations = schema DDL; Patches (`patches/`, `PatchBase`) = one-time versioned data updates (run automatically on `.pinx` install); Seeders (`database/seed/`) = initial/demo rows (call `$this->seed('...')` inside migration `up()` if required on install).

## 5. File Uploads, Outbound HTTP & Dates

- **Uploads**: `File::upload($request->file('photo'))->to('products')->public()|private()|disk('s3')->group('product')->thumb(500, 500)->maxSize('5MB')->extensions('jpg,png,webp')->attach($model, 'image_id')->save()`. Generate links with `file_url($id)`, `file_thumb($id)`, `file_temporary_url($id, 1800)`. Large resumable uploads -> `Pinion`.
- **Outbound HTTP**: `Pinoox\Portal\Http::get/post/put/patch/delete/query/withOptions(...)`. Always check `$response === null` (network/transport failure). Never use cURL or Guzzle.
- **Dates & Jalali**: Configure `'date' => ['calendar' => 'jalali', 'timezone' => 'Asia/Tehran']` in `app.php`. Store Gregorian timestamps in DB/APIs; format with `Date::display()`, `date_display()`, `jformat()`, `date_ago()`. Never install `morilog/jalali` or `nesbot/carbon` separately.

## 6. Events, Portals, Services, `boot.php`, `lifecycle.php`, `schedule.php`

- **Domain Events**: Place `Event/` classes extending `Pinoox\Component\Event\Event` and `Listener/` classes with `handle(EventClass $event)` or `#[ListensTo(...)]` — Pinoox auto-discovers them at boot. Dispatch with `OrderPlaced::dispatch(...)` or named `event('order.register', [...])`.
- **Custom Portals**: Keep business logic in `Component/` (or `Service/`), expose a facade via `Portal/` (`pinx make portal Name` / `php pinoox portal:create Name -p pkg`), refresh IDE docblocks with `portal:update`.
- **DI Container**: Enable `container.enabled => true` in `app.php` and map interfaces in `bindings.php`.
- **`boot.php`**: Per-request programmatic hooks (`$register->onRoute`, `onApi`, `onModel`, `onTheme`, `when('com_host', ...)`).
- **`lifecycle.php`**: One-shot install/update/uninstall/reset hooks (`$life->onInstall`, `onUpdate`, `onUninstall`, `onReset`).
- **`schedule.php`**: Cron tasks returning `fn (Schedule $schedule): void => ...`.
