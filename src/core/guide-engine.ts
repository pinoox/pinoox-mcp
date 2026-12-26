import type { GuideTopic, ProjectContext } from '../types.js';

export const PINOOX_GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'file-upload',
    title: 'File Uploads, Storage, Thumbnails & Private Downloads',
    keywords: ['file', 'upload', 'image', 'avatar', 'storage', 'disk', 's3', 'thumbnail', 'thumb', 'download', 'private', 'public', 'pinion', 'chunk', 'آپلود', 'فایل', 'تصویر'],
    summary: 'Always use Pinoox\\Portal\\File (`File::upload(...)->save()`) for user uploads and `file_url()` / `file_thumb()` / `file_temporary_url()` for links. For large resumable uploads, use Pinion.',
    preferenceOrder: [
      '1. URL helpers: `file_url($id)`, `file_thumb($id)`, `file_temporary_url($id, 1800)`, Twig `{{ url().file(id) }}`',
      '2. Upload builder: `File::upload($source)->to("dir")->public()|private()|disk("s3")->group("avatar")->thumb(256, 256)->maxSize("2MB")->extensions("jpg,png,webp")->save()`',
      '3. Model binding: `->attach($model, "cover_id")` or `->replaceOn($user, "avatar_id")`',
      '4. Raw disk I/O (no DB row): `Storage::disk("local")` / `Storage::app($pkg, "local")` or `File::upload(...)->diskOnly()->save()`',
      '5. Large chunked uploads: `Pinoox\\Portal\\Pinion` + `@pinooxhq/pinion-client`',
    ],
    avoid: [
      'NEVER use `move_uploaded_file()`, `$file->move()`, `file_put_contents()` into storage, or manual `FileModel::create()`.',
      'NEVER hardcode `/storage/public/...` URLs or `dirname(__DIR__) . "/storage/..."` paths.',
      'NEVER use `Storage::` alone when you need DB metadata, `hash_id`, policies, or thumbnails.',
    ],
    docs: ['advanced/file-management', 'advanced/pinion', 'examples/gallery-app'],
    pincoreSymbols: ['File', 'Storage', 'Pinion', 'UploadBuilder', 'UploadResult', 'file_url', 'file_thumb', 'file_temporary_url'],
    cliCommands: {
      singleApp: ['pinx storage:setup', 'pinx file:list', 'pinx pinion:list'],
      platform: ['php pinoox storage:setup', 'php pinoox file:list {pkg}', 'php pinoox pinion:list'],
    },
    codeExample: `use Pinoox\\Portal\\File;

$result = File::upload($request->file('avatar'))
    ->to('avatars')
    ->public()
    ->group('avatar')
    ->thumb(256, 256)
    ->maxSize('2MB')
    ->extensions('jpg,jpeg,png,webp')
    ->replaceOn(auth(), 'avatar_id')
    ->save();

if (!$result->success) {
    return $this->fail('UPLOAD_FAILED', $result->error, status: 422);
}

return $this->ok([
    'file_id' => $result->id,
    'url'     => $result->url,   // or file_url($result->id)
    'thumb'   => $result->thumb, // or file_thumb($result->id)
]);`,
  },
  {
    id: 'routing',
    title: 'Routing, Named Actions, Collections, Groups & Fallback',
    keywords: ['route', 'router', 'routes', 'url', 'endpoint', 'api', 'action', 'group', 'collection', 'fallback', '404', 'param', 'query', 'مسیر', 'روت'],
    summary: 'Define routes in `routes/` registered via `app.php -> router.routes` using `use function Pinoox\\Router\\{get, post, put, patch, delete, query, any, group, collection, action, fallback, subApp}` or `Pinoox\\Portal\\Route`.',
    preferenceOrder: [
      '1. Functional helpers: `use function Pinoox\\Router\\{get, post, put, patch, delete, query, group, collection, action, fallback, route};`',
      '2. Laravel-style facade: `Pinoox\\Portal\\Route::get(...)`, `Route::group(...)`, `Route::resolve(...)`',
      '3. Multi-area separation: `collection(context: "panel", routes: __DIR__ . "/panel/web.php", flows: ["auth"])`',
      '4. API route manifests: `return routes(["version" => "v1", "routes" => collect(fn () => ...)])`',
      '5. Catch-all / SPA fallback: `fallback(fn () => View::render("main"))`',
    ],
    avoid: [
      'NEVER call `Pinoox\\Portal\\Router::get(...)` — `Router` is the internal runtime engine, NOT the route definition API.',
      'NEVER inspect `$_SERVER["REQUEST_URI"]` manually to dispatch routes.',
    ],
    docs: ['basic/routers', 'advanced/route-parameters', 'advanced/route-resolver', 'advanced/fallback-routes'],
    pincoreSymbols: ['Route', 'RouteResolver', 'get', 'post', 'collection', 'group', 'action', 'fallback', 'route'],
    cliCommands: {
      singleApp: ['pinx routes --json', 'pinx routes --validate'],
      platform: ['php pinoox route:actions {pkg} --json', 'php pinoox app:router'],
    },
    codeExample: `<?php
use App\\{PACKAGE}\\Controller\\ProductApiController;
use function Pinoox\\Router\\{collection, get, post, group, fallback};
use Pinoox\\Portal\\View;

collection(
    path: '/api/v1',
    routes: __DIR__ . '/api.php',
    prefixName: 'api.',
    flows: ['cors:api'],
);

group(['prefix' => 'admin', 'flows' => ['auth']], function () {
    get('products/{id:int}', [ProductApiController::class, 'show'])
        ->permission('shop.products.view')
        ->name('admin.products.show');
});

fallback(fn () => View::render('pages/404'))->name('fallback');`,
  },
  {
    id: 'controllers-api',
    title: 'Controllers, JSON APIs, ApiController & ApiResource',
    keywords: ['controller', 'api', 'json', 'response', 'ok', 'fail', 'resource', 'paginator', 'rest', 'endpoint', 'کنترلر', 'ای پی آی'],
    summary: 'Controllers live in `Controller/` (singular!). Extend `ApiController` for JSON APIs (`ok()`, `fail()`, `resource()`, `paginator()`, `validate()`) and `Controller` + `View::render()` for HTML pages.',
    preferenceOrder: [
      '1. JSON endpoints: extend `Pinoox\\Component\\Kernel\\Controller\\ApiController` (`$this->ok()`, `$this->fail()`, `$this->resource()`, `$this->paginator()`, `$this->collection()`)',
      '2. HTML endpoints: extend `Pinoox\\Component\\Kernel\\Controller\\Controller` and return `View::render("pages/...", $data)`',
      '3. Request access: inject `Pinoox\\Component\\Http\\Request $request` into controller methods (or `$this->getRequest()` / `runtime()->getRequest()`)',
      '4. Serialization: use `Pinoox\\Component\\Http\\Api\\ApiResource` for consistent API payloads',
    ],
    avoid: [
      'NEVER name the folder `Controllers/` (plural) — Pinoox uses `Controller/` (singular).',
      'NEVER call `request()` — there is NO global `request()` helper in Pinoox!',
      'NEVER echo `json_encode()` or call `header("Content-Type: application/json")`.',
    ],
    docs: ['basic/controllers', 'basic/requests', 'basic/responses', 'eloquent-orm/api-resources'],
    pincoreSymbols: ['ApiController', 'Controller', 'Request', 'ApiResponse', 'ApiResource', 'View', 'response', 'redirect'],
    cliCommands: {
      singleApp: ['pinx make controller ProductApiController', 'pinx make form-request StoreProductRequest'],
      platform: ['php pinoox controller:create ProductApiController {pkg}'],
    },
    codeExample: `<?php
namespace App\\{PACKAGE}\\Controller;

use App\\{PACKAGE}\\Model\\ProductModel;
use App\\{PACKAGE}\\Resource\\ProductResource;
use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Kernel\\Controller\\ApiController;

class ProductApiController extends ApiController
{
    public function index(Request $request)
    {
        $perPage = (int) $request->queryOne('per_page', 15);
        $items = ProductModel::query()->latest()->paginate($perPage);
        return $this->paginator($items, ProductResource::class);
    }

    public function store(Request $request)
    {
        $data = $this->validate([
            'title' => 'required|string|max:200',
            'price' => 'required|numeric|min:0',
        ]);

        $product = ProductModel::create($data);
        return $this->ok(ProductResource::make($product), 'Created.', status: 201);
    }
}`,
  },
  {
    id: 'validation',
    title: 'Validation & FormRequest',
    keywords: ['validate', 'validation', 'validator', 'formrequest', 'rules', 'input', 'form', 'اعتبارسنجی'],
    summary: 'Pinoox ships Illuminate Validation integrated with `Controller::$this->validate()`, `Request::$request->validate()`, `FormRequest`, and `Pinoox\\Portal\\Validation`.',
    preferenceOrder: [
      '1. Reusable request validation: `FormRequest` subclass (`pinx make form-request ...`)',
      '2. Controller inline validation: `$data = $this->validate([...])` or `$request->validate([...])`',
      '3. Manual / form re-render: `$validator = Validation::make($request->all(), $rules, $messages)`',
      '4. Localized messages: `lang/{locale}/validation.lang.php`',
    ],
    avoid: [
      'NEVER validate raw `$_POST` / `$_GET` manually with ad-hoc `if (empty($_POST[...]))` blocks.',
      'NEVER call non-existent `request()->validate(...)`.',
    ],
    docs: ['basic/validation', 'basic/requests'],
    pincoreSymbols: ['Validation', 'FormRequest', 'Request'],
    cliCommands: {
      singleApp: ['pinx make form-request StoreOrderRequest'],
      platform: ['php pinoox form-request:create StoreOrderRequest {pkg}'],
    },
    codeExample: `use Pinoox\\Component\\Http\\Request;
use Pinoox\\Portal\\Validation;

// In Controller / ApiController:
$validated = $this->validate([
    'email'  => 'required|email',
    'mobile' => 'required|regex:/^09[0-9]{9}$/',
]);

// Custom validation rule:
Validation::extend('national_code', fn ($attr, $val) => preg_match('/^\\d{10}$/', (string) $val) === 1);`,
  },
  {
    id: 'flows-middleware',
    title: 'Flows (Middleware), Built-in Flows, Auth, Rate Limiter & CORS',
    keywords: ['flow', 'middleware', 'auth', 'guard', 'throttle', 'rate', 'limit', 'cors', 'bootstrap', 'access', 'میان‌افزار', 'احراز هویت'],
    summary: 'Flows run before controllers. Reuse built-in core Flows (`BootstrapFlow`, `ApiAuthFlow`, `AccessFlow`, `ThrottleFlow`, `CorsFlow`, `ResolveFlow`, `ThemeContextFlow`) before writing custom ones.',
    preferenceOrder: [
      '1. Built-in flows: `Pinoox\\Flow\\BootstrapFlow` (`bootstrap`), `Pinoox\\Flow\\ApiAuthFlow` (`api.auth`), `throttle:{limiter}`, `cors:{policy}`, `resolve`',
      '2. Authorization guard (401 vs 403): extend `Pinoox\\Flow\\AccessFlow` and implement `authorize(Request $request, ?Route $route): bool`',
      '3. Login redirect guard: extend `Pinoox\\Flow\\AuthFlow` and implement `exit(Request $request, Route $route)`',
      '4. App-wide setup: extend `Pinoox\\Component\\Flow\\Flow` with `before(Request $request)` and list in `app.php -> flow`',
    ],
    avoid: [
      'NEVER duplicate auth/CORS/rate-limit checks manually at the top of every controller method.',
      'NEVER use `theme_flow_aliases()` inside a guest sub-app that could be mounted on a host app — use `theme-contexts` auto-registration (pincore >= 3.15) or a non-colliding alias.',
    ],
    docs: ['basic/flows', 'advanced/rate-limiter', 'advanced/cors', 'advanced/route-resolver'],
    pincoreSymbols: ['FlowManager', 'BootstrapFlow', 'ApiAuthFlow', 'AccessFlow', 'AuthFlow', 'ThrottleFlow', 'CorsFlow', 'RateLimiter', 'Cors'],
    cliCommands: {},
    codeExample: `<?php
namespace App\\{PACKAGE}\\Flow;

use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Router\\Route;
use Pinoox\\Flow\\AccessFlow;
use Pinoox\\Portal\\Auth;

class PanelAccessFlow extends AccessFlow
{
    protected function authorize(Request $request, ?Route $route): bool
    {
        return (bool) Auth::user()?->hasPermission('panel.access');
    }
}`,
  },
  {
    id: 'database-orm',
    title: 'Database, Eloquent Models, Migrations, Seeders & Patches',
    keywords: ['database', 'db', 'eloquent', 'model', 'migration', 'schema', 'table', 'seeder', 'factory', 'patch', 'query', 'pagination', 'دیتابیس', 'مدل', 'مایگریشن'],
    summary: 'Extend `Pinoox\\Component\\Database\\Model` (automatic app connection & prefix!), place migrations in `database/migrations/` extending `MigrationBase`, and use Patches for one-time data fixes.',
    preferenceOrder: [
      '1. Models: extend `Pinoox\\Component\\Database\\Model` inside `Model/` (singular) + define `Model/Table.php` constants',
      '2. Schema changes: `database/migrations/*.php` returning anonymous `class extends MigrationBase` using `$this->schema->create("posts", ...)` (logical names — prefix is automatic!)',
      '3. Core FKs: `->on([\\Pinoox\\Model\\Table::USER, "platform"])`',
      '4. Query Builder / Transactions: `Pinoox\\Portal\\Database\\DB`, `transaction(fn () => ...)`',
      '5. One-time data migrations: `patches/` (`pinx patch:create` / `php pinoox patch:create`), NOT schema migrations',
    ],
    avoid: [
      'NEVER use raw `new \\PDO(...)`, `mysqli_*`, or manual SQL connections.',
      'NEVER extend `Illuminate\\Database\\Eloquent\\Model` directly — you lose Pinoox automatic app connection & table prefix resolution.',
      'NEVER put migrations in legacy `migrations/` folder — only `database/migrations/` is scanned.',
      'NEVER omit `down()` in migrations.',
    ],
    docs: ['database/getting-started', 'database/migrations', 'eloquent-orm/getting-started', 'eloquent-orm/relationships', 'advanced/patches'],
    pincoreSymbols: ['DB', 'Schema', 'Seeder', 'Model', 'MigrationBase', 'UserModel', 'FileModel', 'transaction'],
    cliCommands: {
      singleApp: ['pinx make model PostModel', 'pinx migrate:create create_posts_table', 'pinx migrate', 'pinx migrate:st'],
      platform: ['php pinoox model:create Post {pkg}', 'php pinoox migrate:create posts {pkg}', 'php pinoox migrate {pkg}'],
    },
    codeExample: `<?php
namespace App\\{PACKAGE}\\Model;

use Pinoox\\Component\\Database\\Model;

class PostModel extends Model
{
    protected $table = Table::POSTS;
    protected $primaryKey = 'post_id';
    protected $fillable = ['user_id', 'title', 'body', 'status'];
    protected $casts = ['published_at' => 'datetime'];
}`,
  },
  {
    id: 'outbound-http',
    title: 'Outbound HTTP Requests (Pinoox Http Portal)',
    keywords: ['http', 'client', 'curl', 'guzzle', 'request', 'external', 'webhook', 'fetch', 'api call'],
    summary: 'Use `Pinoox\\Portal\\Http` (powered by Symfony HttpClient) for all outbound HTTP requests. Never use raw cURL, `file_get_contents("https://...")`, or install Guzzle.',
    preferenceOrder: [
      '1. Simple requests: `Http::get($url)`, `Http::post($url, ["json" => [...]])`, `Http::put/patch/delete/query(...)`',
      '2. Scoped client with defaults: `$api = Http::withOptions(["timeout" => 15, "headers" => [...]])`',
      '3. Always check for `null` return (transport errors return `null`)',
    ],
    avoid: [
      'NEVER use `curl_init()`, `curl_exec()`, `file_get_contents("http...")`, or add `guzzlehttp/guzzle`.',
      'NEVER hardcode external API keys or base URLs in code — put them in `config/*.config.php` + `.env`.',
    ],
    docs: ['advanced/http-client'],
    pincoreSymbols: ['Http'],
    cliCommands: {},
    codeExample: `use Pinoox\\Portal\\Http;

$api = Http::withOptions([
    'timeout' => 15,
    'headers' => [
        'Authorization' => 'Bearer ' . config('gateway.token'),
        'Accept' => 'application/json',
    ],
]);

$response = $api->post(config('gateway.base_url') . '/v1/charge', [
    'json' => ['amount' => $amount],
]);

if ($response === null || $response->getStatusCode() >= 400) {
    return $this->fail('UPSTREAM_ERROR', 'gateway.unavailable', status: 502);
}

$payload = json_decode($response->getContent(false), true) ?? [];`,
  },
  {
    id: 'date-jalali',
    title: 'Date, Timezone & Jalali (Shamsi) Calendar',
    keywords: ['date', 'time', 'jalali', 'shamsi', 'persian', 'carbon', 'timezone', 'calendar', 'تاریخ', 'شمسی', 'جلالی'],
    summary: 'Pinoox includes built-in Carbon + Jalali support via `Pinoox\\Portal\\Date` and global helpers (`now()`, `jalali()`, `date_display()`, `jformat()`, `date_ago()`). Store Gregorian in DB/APIs and format to Jalali at presentation.',
    preferenceOrder: [
      '1. Configure calendar once in `app.php`: `"date" => ["calendar" => "jalali", "timezone" => "Asia/Tehran"]`',
      '2. Global helpers: `now()`, `today()`, `date_display($dt, "datetime")`, `jformat($dt, "Y/m/d H:i")`, `date_ago($dt)`',
      '3. Portal API: `Date::display()`, `Date::jalali()`, `Date::gregorian()`, `Date::parseJalali()`, `Date::usingCalendar("gregorian")`',
    ],
    avoid: [
      'NEVER add `morilog/jalali` or `nesbot/carbon` to app `composer.json` — pincore already ships both.',
      'NEVER hand-roll Jalali conversion math or store Jalali strings in database timestamp columns.',
    ],
    docs: ['basic/date-and-calendar'],
    pincoreSymbols: ['Date', 'now', 'today', 'jalali', 'gregorian', 'date_display', 'jformat', 'date_ago'],
    cliCommands: {},
    codeExample: `use Pinoox\\Portal\\Date;

// Store Gregorian UTC in DB:
$order->paid_at = now();

// Display according to app.php calendar (Jalali when configured):
$formatted = date_display($order->paid_at, 'datetime');
$shamsi    = jformat($order->paid_at, 'Y/m/d H:i');
$parsed    = Date::parseJalali('1405-01-15', 'Y-m-d');`,
  },
  {
    id: 'config-url-path-lang',
    title: 'Config, URL, Path, Assets & Translations (i18n)',
    keywords: ['config', 'url', 'path', 'asset', 'assets', 'lang', 'translation', 'i18n', 'locale', 'env', 'تنظیمات', 'آدرس', 'ترجمه'],
    summary: 'Use Pinoox global helpers (`config()`, `url()`, `assets()`, `path()`, `t()`, `_env()`) so apps stay relocatable across domains, subfolders, single-app, platform, and sub-app mounts.',
    preferenceOrder: [
      '1. Config: `config("payment.merchant_id", $default)` and `config("payment")->set("enabled", true)->save()`',
      '2. URLs: `url("products")`, `url("@com_pinoox_pay/checkout")`, `Url::link(...)`, `Url::forApp(...)`, `route("home")`',
      '3. Assets: `assets("dist/app.css")` (theme files), `url()->resource("resources/logo.png")` (app resources)',
      '4. Filesystem paths: `path("storage/exports/report.csv")`, `Path::app()`',
      '5. Translations: `t("product.title")` in PHP and `{{ t("product.title") }}` in Twig (`lang/{locale}/*.lang.php`)',
    ],
    avoid: [
      'NEVER `require` or `include` a `*.config.php` file directly.',
      'NEVER call `Url::get()` or `Url::app()` (invalid/deprecated) — use `url()`, `Url::link()`, `Url::forApp()`.',
      'NEVER hardcode `dirname(__DIR__) . "/..."` or absolute `/apps/...` paths.',
      'NEVER pass the current app package explicitly to `config()` / `path()` (only pass package for cross-app access).',
    ],
    docs: ['basic/config', 'basic/url', 'basic/path', 'basic/language', 'advanced/helpers'],
    pincoreSymbols: ['Config', 'Url', 'Path', 'Lang', 'Env', 'config', 'url', 'path', 'assets', 't', '_env'],
    cliCommands: {
      singleApp: ['pinx config:get app'],
      platform: ['php pinoox config:get app {pkg}'],
    },
    codeExample: `$enabled  = config('payment.enabled', false);
$link     = url('orders/' . $order->id);
$payLink  = url('@com_pinoox_pay/checkout');
$cssUrl   = assets('dist/app.css');
$diskPath = path('storage/exports/orders.csv');
$label    = t('orders.created');`,
  },
  {
    id: 'events-listeners',
    title: 'Domain Events, Auto-Discovered Listeners & Watches',
    keywords: ['event', 'listener', 'dispatch', 'subscribe', 'watch', 'hook', 'eda', 'observer', 'رویداد'],
    summary: 'Drop Event classes in `Event/` and Listeners in `Listener/` — Pinoox auto-discovers them at boot. Use `boot.php` watches (`onRoute`, `onApi`, `onModel`, `onTheme`) for request/framework hooks.',
    preferenceOrder: [
      '1. Typed domain events: `Event/OrderPlaced.php` (extends `Pinoox\\Component\\Event\\Event`) + `Listener/SendOrderEmail.php` (`handle(OrderPlaced $event)` or `#[ListensTo]`)',
      '2. Lightweight named events: `event("order.register", ["id" => 12])` + `event_listen("order.register", fn ($e) => ...)`',
      '3. Framework hooks in `boot.php`: `$register->onRoute(...)`, `onApi(...)`, `onModel(...)`, `onTheme(...)`',
      '4. Testing: `event_fake(OrderPlaced::class)` + `Event::assertDispatched(...)` + `Event::dontFake()`',
    ],
    avoid: [
      'NEVER couple side effects (SMS, email, audit log, webhooks) directly inside controllers or models when an Event/Listener keeps them decoupled.',
    ],
    docs: ['advanced/events', 'advanced/boot-and-events'],
    pincoreSymbols: ['Event', 'AppBoot', 'AppRegister', 'event', 'event_listen', 'event_fake'],
    cliCommands: {},
    codeExample: `// Event/OrderPlaced.php
namespace App\\{PACKAGE}\\Event;
use Pinoox\\Component\\Event\\Event;

class OrderPlaced extends Event
{
    public static $eventName = 'shop.order.placed';
    public function __construct(public readonly int $orderId) {}
}

// Listener/NotifyOnOrderPlaced.php (auto-discovered!)
namespace App\\{PACKAGE}\\Listener;
use App\\{PACKAGE}\\Event\\OrderPlaced;

class NotifyOnOrderPlaced
{
    public function handle(OrderPlaced $event): void { /* ... */ }
}

// Dispatch:
OrderPlaced::dispatch($order->id);`,
  },
  {
    id: 'portals-services',
    title: 'Custom App Services (Component/) & Portals (Portal/)',
    keywords: ['portal', 'facade', 'component', 'service', 'container', 'di', 'binding', 'bindings', 'پورتال', 'سرویس'],
    summary: 'Put business logic in `Component/` (or `Service/`) and expose static facades via `Portal/` using `portal:create` / `portal:update`. Wire DI interfaces in `bindings.php` + `app.php -> container`.',
    preferenceOrder: [
      '1. Generate portal via CLI: `pinx make portal PriceCalculator` / `php pinoox portal:create PriceCalculator -p {pkg}`',
      '2. Bind Component in `__register()`: `self::__bind(PriceCalculatorComponent::class);`',
      '3. Refresh `@method` IDE metadata after adding methods: `php pinoox portal:update PriceCalculator -p {pkg}`',
      '4. DI container bindings: `bindings.php` + `app.php -> container.enabled = true`, `container.autowire_controllers = true`',
    ],
    avoid: [
      'NEVER put heavy business logic inside Controllers or directly inside Portal facade classes.',
      'NEVER edit `vendor/pinoox/pincore/Portal/` — create app Portals under `Portal/`.',
    ],
    docs: ['basic/portal', 'advanced/services', 'advanced/kernel'],
    pincoreSymbols: ['Portal', 'container'],
    cliCommands: {
      singleApp: ['pinx make portal PriceCalculator'],
      platform: ['php pinoox portal:create PriceCalculator -p {pkg}', 'php pinoox portal:update PriceCalculator -p {pkg}'],
    },
    codeExample: `<?php
namespace App\\{PACKAGE}\\Portal;

use App\\{PACKAGE}\\Component\\PriceCalculator as PriceCalculatorComponent;
use Pinoox\\Component\\Source\\Portal;

class PriceCalculator extends Portal
{
    public static function __register(): void
    {
        self::__bind(PriceCalculatorComponent::class);
    }
}`,
  },
  {
    id: 'themes-twig-vite',
    title: 'Themes, theme.php, Twig Helpers, Frontend Profiles & @pinooxhq/vite-plugin',
    keywords: ['theme', 'twig', 'view', 'template', 'vite', 'vue', 'react', 'svelte', 'inertia', 'spa', 'hybrid', 'ssg', 'seo', 'frontend', 'luma', 'font', 'قالب', 'تم', 'فرانت'],
    summary: 'Every theme folder under `theme/{name}/` needs `theme.php` (metadata + `extends`), `frontend.config.php` (`profile`: `twig|hybrid|spa|ssg`, `stack`: `twig|vite|vue|react|svelte|inertia`), and uses `@pinooxhq/vite-plugin` + Twig `{{ pinoox_bootstrap()|raw }}` + `{{ vite_tags(...) |raw }}`.',
    preferenceOrder: [
      '1. Theme manifest: `theme/{name}/theme.php` with `name`, `package`, `extends` (primary inheritance source — NOT `app.php -> theme-extends`)',
      '2. Frontend config: `theme/{name}/frontend.config.php` with `profile`, `stack`, `entry`, `mount`, `dev.port` (unique per theme!)',
      '3. Vite config: `pinoox(["src/main.js"])` from `@pinooxhq/vite-plugin` (+ `pinooxVueTemplateOptions()` from `@pinooxhq/vite-plugin/vue` for Vue ONLY)',
      '4. Twig shell: `{{ seo_tags()|raw }}`, `{{ pinoox_bootstrap(bootstrap|default({}))|raw }}`, `{{ vite_tags("src/main.js")|raw }}`, `{{ assets("dist/...") }}`',
      '5. Always open the PHP URL (`pinx dev` / `php pinoox fe dev`), never the raw Vite port.',
    ],
    avoid: [
      'NEVER omit `theme.php` — manager & Pinx theme builds require it.',
      'NEVER import `@pinooxhq/vite-plugin/vue` in React or Svelte themes.',
      'NEVER use external CDNs (Google Fonts, cdnjs, unpkg, jsdelivr) in production/local-first themes — bundle fonts & assets locally.',
      'NEVER call `vite_tags()` inside a Twig-only theme that shares a project with a Vite panel theme (causes port 5173 collision!).',
      'NEVER hardcode `/panel` in Vue/React Router history — read `window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/"`!',
    ],
    docs: ['basic/theme-manifest', 'basic/views', 'basic/templates', 'basic/frontend-vite', 'basic/vite-plugin'],
    pincoreSymbols: ['View', 'ThemeContext', 'ThemeManifest', 'ThemeStack', 'vite_tags', 'pinoox_bootstrap', 'seo_tags', 'assets'],
    cliCommands: {
      singleApp: ['pinx fe:info', 'pinx fe:sc --stack=vue', 'pinx fe:i', 'pinx fe:d', 'pinx fe:b'],
      platform: ['php pinoox theme:create default {pkg}', 'php pinoox fe {pkg} info', 'php pinoox fe {pkg} dev --theme=all', 'php pinoox fe {pkg} build'],
    },
    codeExample: `// theme/default/vite.config.js (Vue 3)
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import pinoox from '@pinooxhq/vite-plugin';
import { pinooxVueTemplateOptions } from '@pinooxhq/vite-plugin/vue';

export default defineConfig({
    plugins: [
        pinoox(['src/main.js']),
        vue(pinooxVueTemplateOptions()),
    ],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
});`,
  },
  {
    id: 'theme-contexts',
    title: 'Multi-Theme Contexts (Public Site + Admin Panel in One App)',
    keywords: ['context', 'contexts', 'theme-contexts', 'panel', 'site', 'front', 'multi-theme', 'admin', 'پنل', 'چند قالب'],
    summary: 'Use `theme-contexts` in `app.php` + `collection(context: "site"|"panel", routes: ...)` when one app serves distinct UI environments (e.g., Twig/Hybrid storefront + Vue SPA admin panel).',
    preferenceOrder: [
      '1. Declare `theme-context` (default) and `theme-contexts` (`site`, `panel`, ...) in `app.php` with per-context `path`, `theme`, `auth.client.loginUrl`, `frontend`',
      '2. Attach routes cleanly: `collection(context: "panel", routes: __DIR__ . "/panel/web.php", flows: ["auth"])`',
      '3. Assign unique `dev.port` per Vite theme (`5173`, `5174`, `5175`) in each theme `frontend.config.php`',
      '4. Do NOT attach `theme.*` flows to pure JSON API routes',
      '5. Temporary switch in PHP: `within_theme("panel", fn () => View::render("..."))`',
    ],
    avoid: [
      'NEVER call `{{ vite_tags(...) }}` in a non-Vite `site` theme when `panel` runs Vite on `:5173`.',
      'NEVER attach `theme.*` context flows to JSON API collections.',
    ],
    docs: ['basic/theme-contexts', 'basic/frontend-vite'],
    pincoreSymbols: ['ThemeContext', 'ThemeContextFlow', 'theme_context', 'within_theme', 'theme_flow_aliases'],
    cliCommands: {
      singleApp: ['pinx fe:d', 'pinx fe:b'],
      platform: ['php pinoox fe {pkg} dev --theme=all', 'php pinoox fe {pkg} build --theme=panel'],
    },
    codeExample: `// app.php
'theme-context' => 'site',
'theme-contexts' => [
    'site' => [
        'path' => '',
        'theme' => 'site',
        'auth' => ['client' => ['loginUrl' => '/login']],
    ],
    'panel' => [
        'path' => 'panel',
        'theme' => 'panel',
        'auth' => ['client' => ['loginUrl' => '/panel/auth/login']],
        'frontend' => ['profile' => 'spa', 'stack' => 'vue'],
    ],
],

// routes/web.php (pincore >= 3.15 auto-registers theme.site & theme.panel)
collection(context: 'site', routes: __DIR__ . '/site/web.php');
collection(context: 'panel', routes: __DIR__ . '/panel/web.php', flows: ['auth']);`,
  },
  {
    id: 'sub-apps',
    title: 'Sub-Apps & App Mounting (Host + Guest Micro-Apps)',
    keywords: ['subapp', 'sub-app', 'sub_app', 'mount', 'host', 'guest', 'embed', 'microservice', 'pay', 'sms', 'ساب اپ'],
    summary: 'Mount independent Pinoox apps under a host subpath with `subApp()` / `Route::subApp()` or declarative `app.php -> sub_apps`, supporting selective `routes()`, `only()` tags, lazy `context()` closures, in-memory `config()` overlays, and automatic `MOUNT_PATH` propagation.',
    preferenceOrder: [
      '1. Host route mount: `Route::subApp("/pay", "com_pinoox_pay")->routes("routes/site/web.php")->context(["is_manager" => fn () => Auth::user()?->is_admin ?? false])->config(["theme" => "minimal"])`',
      '2. Or declarative host `app.php`: `"sub_apps" => ["/pay" => ["app" => "com_pinoox_pay", "share_auth" => true]]`',
      '3. Guest restrictions in `app.php`: `"subapp_only" => true`, `"allowed_hosts" => ["com_host"]`',
      '4. Guest runtime helpers: `is_sub_app()`, `sub_app_parent()`, `sub_app_context("key")`, `sub_app_mount_path()`, Twig `{{ mount_path() }}`',
      '5. Guest SPA router: `createWebHistory(window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/")`',
    ],
    avoid: [
      'NEVER hardcode mount paths like `/pay` or `/sms` inside the guest app routes or Vue Router.',
      'NEVER evaluate auth/user values eagerly in `context([...])` at route boot — wrap dynamic values in lazy closures `fn () => ...`.',
      'NEVER use `theme_flow_aliases()` in a sub-app `app.php` if targeting pincore < 3.15 — avoid overwriting host `theme.*` alias maps.',
    ],
    docs: ['advanced/sub-app', 'start/pinx-cli'],
    pincoreSymbols: ['SubApp', 'SubAppRouteBuilder', 'subApp', 'is_sub_app', 'sub_app_parent', 'sub_app_context', 'sub_app_mount_path'],
    cliCommands: {
      singleApp: ['pinx app:link ../com_pinoox_pay --route=/pay', 'pinx dev --port=8001'],
      platform: ['php pinoox app:link ../com_pinoox_pay --route=/pay'],
    },
    codeExample: `// Host routes/web.php
use Pinoox\\Portal\\Auth;
use Pinoox\\Portal\\Route;

Route::subApp('/pay', 'com_pinoox_pay')
    ->routes('routes/site/web.php')
    ->context([
        'is_manager' => fn () => (bool) Auth::user()?->is_admin,
        'embed_mode' => true,
    ])
    ->name('shop.pay');

// Guest SPA router (Vue):
const router = createRouter({
    history: createWebHistory(window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || '/'),
    routes,
});`,
  },
  {
    id: 'transport-depends-workspace',
    title: 'Multi-App Ecosystem: Transport, Depends, use_app() & Workspaces',
    keywords: ['transport', 'depends', 'use_app', 'workspace', 'pinx.workspace.json', 'ws', 'shared', 'sso', 'cross-app', 'ورک‌اسپیس', 'اکوسیستم'],
    summary: 'Share users, auth, storage, and access cleanly via `app.php -> transport`, declare dependencies via `depends`, read sibling app resources via `use_app()`, and run multi-app ecosystems together via `pinx ws:*`.',
    preferenceOrder: [
      '1. Shared resources in `app.php`: `"transport" => ["user" => "com_acme_account"]` or `"full" => "platform"` (consumer inherits `auth.client` automatically!)',
      '2. Dependencies: `"depends" => ["com_acme_account" => ">=1"]` validated at `pinx:install` & `app:deps`',
      '3. Cross-app access: `use_app("com_acme_shop")->config(...)`, `->lang(...)`, `->actionUrl(...)`, `url("@com_acme_pay/checkout")`',
      '4. Multi-app local dev: `pinx.workspace.json` + `pinx ws:sync`, `pinx ws:dev` (gateway mode on one origin for seamless shared cookies/auth!), `pinx ws:deps --json`',
    ],
    avoid: [
      'NEVER duplicate `auth.mode`/`auth.key`/`auth.client.endpoints` across consumer apps when `transport.user` delegates to a provider app.',
      'NEVER put leading `/` in `auth.client.endpoints` (e.g. use `"auth/login"`, not `"/auth/login"`).',
      'NEVER pass `"pincore"` as a transport scope — use `"platform"`, `"local"`, `"host"`, or a `{package}` name.',
    ],
    docs: ['advanced/transport', 'start/app-depends', 'start/pinx-cli'],
    pincoreSymbols: ['Transport', 'UseApp', 'use_app', 'app_resource', 'app_dep_satisfied', 'app_portal'],
    cliCommands: {
      workspace: ['pinx ws:ls --json', 'pinx ws:deps --json', 'pinx ws:sync', 'pinx ws:dev', 'pinx ws:run test'],
      platform: ['php pinoox app:deps --json', 'php pinoox migrate --all', 'php pinoox fe dev:apps'],
    },
    codeExample: `// Consumer app.php
return [
    'package' => 'com_acme_market',
    'depends' => ['com_acme_account'],
    'transport' => [
        'user' => 'com_acme_account',
    ],
];

// Cross-app usage:
$accountUrl = url('@com_acme_account/profile');
if (use_app('com_acme_sms')->exists()) {
    $label = use_app('com_acme_sms')->lang('sms.sent');
}`,
  },
  {
    id: 'access-auth-users',
    title: 'Users, Authentication, Tokens & Access Permissions (RBAC)',
    keywords: ['user', 'auth', 'login', 'jwt', 'token', 'permission', 'role', 'rbac', 'can', 'cannot', 'access', 'کاربر', 'دسترسی', 'نقش'],
    summary: 'Use `Pinoox\\Portal\\Auth`, `Pinoox\\Portal\\Access`, `auth()`, `user()`, `isLogin()`, `can()`, `cannot()`, route `->permission()`, and CLI `user:*` / `role:*` / `permission:*` / `token:*`.',
    preferenceOrder: [
      '1. Auth checks: `isLogin()`, `auth()`, `user("email")`, `Auth::id()`, `Auth::attempt(...)`',
      '2. RBAC checks: `can("shop.orders.edit")`, `cannot(...)`, `Access::authorize(...)`, `Access::define(...)`',
      '3. Route-level protection: `->flows(["auth"])->permission("shop.orders.edit")` or built-in `api.auth` flow',
      '4. CLI management: `pinx user:create`, `pinx role:create`, `pinx permission:create`, `pinx role:permission`',
    ],
    avoid: [
      'NEVER read/write `$_SESSION` or `$_COOKIE` manually for login state.',
      'NEVER re-implement JWT signing/verification manually when `app.php -> auth.mode = "jwt"` handles it.',
    ],
    docs: ['advanced/access-permissions', 'advanced/user-management', 'advanced/token-management'],
    pincoreSymbols: ['Auth', 'Access', 'User', 'auth', 'user', 'isLogin', 'can', 'cannot'],
    cliCommands: {
      singleApp: ['pinx user:list --json', 'pinx role:list --json', 'pinx permission:list --json'],
      platform: ['php pinoox user:list --json', 'php pinoox role:list --json', 'php pinoox permission:list --json'],
    },
    codeExample: `// app.php
'access' => [
    'enabled' => true,
    'super_roles' => ['admin'],
    'groups' => [
        'editor' => ['blog.posts.*'],
    ],
],

// routes/web.php
get('/admin/posts', [PostController::class, 'index'])
    ->flows(['auth'])
    ->permission('blog.posts.view');

// Controller:
if (cannot('blog.posts.publish')) {
    return $this->deny('Insufficient permissions.');
}`,
  },
  {
    id: 'boot-lifecycle-schedule',
    title: 'boot.php, lifecycle.php & Scheduled Cron Tasks (schedule.php)',
    keywords: ['boot', 'lifecycle', 'install', 'update', 'uninstall', 'schedule', 'cron', 'task', 'plugin', 'پلاگین', 'کرون'],
    summary: 'Use `boot.php` for per-request programmatic hooks/plugins, `lifecycle.php` for one-shot install/update/uninstall/reset hooks, and `schedule.php` for cron tasks.',
    preferenceOrder: [
      '1. Per-request hooks / plugins: `boot.php` returning `fn (AppRegister $register): void => ...`',
      '2. Host app plugin: `"extends" => ["com_host_app"]` in `app.php` + `$register->when("com_host_app", ...)`',
      '3. Install/update/uninstall hooks: `lifecycle.php` returning `fn (AppLifecycle $life): void => ...`',
      '4. Cron jobs: `schedule.php` + `pinx schedule:list` / `pinx schedule:run`',
    ],
    avoid: [
      'NEVER put one-time install seeding or folder cleanup inside `boot.php` (it runs on every HTTP request!).',
      'NEVER use `boot-global => true` unless the plugin truly must run on every single HTTP request.',
    ],
    docs: ['advanced/boot-and-events', 'advanced/schedule'],
    pincoreSymbols: ['AppBoot', 'AppRegister', 'AppLifecycle', 'app_boot'],
    cliCommands: {
      singleApp: ['pinx schedule:list', 'pinx schedule:run --dry-run'],
      platform: ['php pinoox lifecycle:create {pkg}', 'php pinoox schedule:list {pkg}', 'php pinoox schedule:run'],
    },
    codeExample: `<?php
// lifecycle.php
use Pinoox\\Component\\Package\\Lifecycle\\AppLifecycle;
use Pinoox\\Component\\Package\\Lifecycle\\AppLifecycleContext;

return function (AppLifecycle $life): void {
    $life->onInstall(function (AppLifecycleContext $ctx): void {
        // Idempotent initial setup / seeding
    });
    $life->onUpdate(function (AppLifecycleContext $ctx): void {
        // Non-DB upgrade tasks ($ctx->fromVersionCode -> $ctx->toVersionCode)
    });
};`,
  },
  {
    id: 'testing-devdb-deploy',
    title: 'Testing (Pest), DevDB, Pinx Inspector, Pinker & Pinroll Deploy',
    keywords: ['test', 'pest', 'phpunit', 'mock', 'devdb', 'inspector', 'pinker', 'pinroll', 'deploy', 'build', 'release', 'pinx', 'تست', 'دیپلوی'],
    summary: 'Write automated Pest tests under `tests/`, use DevDB for zero-config local databases, inspect locally via `pinx-inspector` (`/~inspector`), and ship `.pinx` packages via `pinx build` / `pinx deploy`.',
    preferenceOrder: [
      '1. Automated tests: `pinx test` / `php pinoox test {pkg}` (Pest HTTP, Console, Database, `event_fake()`)',
      '2. Zero-config local DB: `DB_CONNECTION=devdb` (`pinx devdb:status`, `pinx migrate --devdb`)',
      '3. Diagnostics: `pinx doctor --json`, `http://127.0.0.1:8000/~inspector`',
      '4. Cache baking: `pinx pinker:st` / `pinx pinker:rb`',
      '5. Release & deploy: `pinx build`, `pinx release --bump=patch`, `pinx deploy {host}` (ships ONLY the app `.pinx`)',
    ],
    avoid: [
      'NEVER use `pinx deploy --full` for routine app updates.',
      'NEVER skip `pinx doctor` and `pinx test` before releasing a `.pinx` package.',
    ],
    docs: ['test/getting-started', 'test/http-tests', 'start/devdb', 'advanced/pinker', 'deploy/pinx', 'deploy/pinroll'],
    pincoreSymbols: ['Pinker', 'Pinx', 'Event', 'event_fake'],
    cliCommands: {
      singleApp: ['pinx test', 'pinx doctor --json', 'pinx pinker:st', 'pinx build', 'pinx deploy'],
      platform: ['php pinoox test {pkg}', 'php pinoox doctor {pkg} --json', 'php pinoox pinx:build {pkg}'],
    },
    codeExample: `<?php
// tests/Feature/ProductApiTest.php (Pest)
use App\\{PACKAGE}\\Event\\OrderPlaced;
use Pinoox\\Portal\\Event;

it('creates a product and dispatches event', function () {
    event_fake(OrderPlaced::class);

    $response = $this->postJson('/api/v1/products', [
        'title' => 'Pinoox Sticker',
        'price' => 150000,
    ]);

    $response->assertStatus(201);
    Event::dontFake();
});`,
  },
];

function adaptCodeForProject(code: string, project?: ProjectContext): string {
  const pkg = project?.primaryPackage || project?.apps[0]?.package || 'com_acme_app';
  return code.replaceAll('{PACKAGE}', pkg).replaceAll('{pkg}', pkg);
}

export function resolvePinooxGuide(
  query: string,
  project?: ProjectContext,
  limit = 3,
): {
  query: string;
  projectKind: string;
  packageName: string;
  mandatoryPreferenceLadder: string[];
  matches: Array<GuideTopic & { score: number; adaptedCliCommands: string[] }>;
} {
  const q = query.toLowerCase().trim();
  const tokens = q
    .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const pkg = project?.primaryPackage || project?.apps[0]?.package || 'com_acme_app';
  const projectKind = project?.kind ?? 'single-app';

  const scored = PINOOX_GUIDE_TOPICS.map((topic) => {
    let score = 0;
    const titleLower = topic.title.toLowerCase();
    const summaryLower = topic.summary.toLowerCase();

    if (topic.id === q) score += 100;
    if (titleLower.includes(q)) score += 35;

    for (const kw of topic.keywords) {
      if (q.includes(kw)) score += 20;
      for (const tok of tokens) {
        if (kw === tok) score += 18;
        else if (kw.includes(tok) || tok.includes(kw)) score += 9;
      }
    }

    for (const tok of tokens) {
      if (titleLower.includes(tok)) score += 10;
      if (summaryLower.includes(tok)) score += 4;
      if (topic.pincoreSymbols.some((s) => s.toLowerCase().includes(tok))) score += 12;
    }

    const rawCli =
      projectKind === 'workspace' && topic.cliCommands.workspace
        ? topic.cliCommands.workspace
        : projectKind === 'platform' && topic.cliCommands.platform
          ? topic.cliCommands.platform
          : topic.cliCommands.singleApp ?? topic.cliCommands.platform ?? [];

    return {
      ...topic,
      codeExample: adaptCodeForProject(topic.codeExample, project),
      adaptedCliCommands: rawCli.map((c) => c.replaceAll('{pkg}', pkg)),
      score,
    };
  })
    .filter((t) => t.score > 0 || tokens.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return {
    query,
    projectKind,
    packageName: pkg,
    mandatoryPreferenceLadder: [
      '1. Global Pinoox Helpers (`config()`, `url()`, `file_url()`, `file_thumb()`, `path()`, `assets()`, `t()`, `auth()`, `can()`, `event()`, `date_display()`, `use_app()`)',
      '2. Core Portals (`Pinoox\\Portal\\{File, Http, View, Route, Config, Url, Path, Storage, Validation, Date, Access, Auth, Event, SubApp, Transport, RateLimiter, Cors, Database\\DB}`)',
      '3. Pinoox Base Classes & Builders (`ApiController`, `Controller`, `Pinoox\\Component\\Database\\Model`, `MigrationBase`, `FormRequest`, `ApiResource`, `BootstrapFlow`, `ApiAuthFlow`, `AccessFlow`, `File::upload()->save()`)',
      '4. Official CLI Scaffolding (`pinx make ...` / `php pinoox ...:create`)',
      '5. Plain PHP / Symfony — LAST RESORT ONLY when Pinoox has no built-in API (explicitly justify it!)',
    ],
    matches: scored,
  };
}
