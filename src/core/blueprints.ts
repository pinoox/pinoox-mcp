import type { BlueprintFile, BlueprintResult, ProjectContext, ProjectKind } from '../types.js';

export type BlueprintKind =
  | 'api-crud'
  | 'web-crud'
  | 'theme-twig'
  | 'theme-vue-spa'
  | 'theme-react-spa'
  | 'theme-hybrid-vite'
  | 'theme-multi-context'
  | 'flow'
  | 'event-listener'
  | 'portal-component'
  | 'subapp'
  | 'workspace'
  | 'schedule'
  | 'patch'
  | 'lifecycle';

function toPascal(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
}

function toSnake(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

function toPlural(snake: string): string {
  if (snake.endsWith('s')) return snake;
  if (snake.endsWith('y') && !/[aeiou]y$/.test(snake)) return snake.slice(0, -1) + 'ies';
  return snake + 's';
}

export function generateBlueprint(options: {
  kind: BlueprintKind;
  name?: string;
  packageName?: string;
  themeName?: string;
  project?: ProjectContext;
}): BlueprintResult {
  const projectKind: ProjectKind = options.project?.kind ?? 'single-app';
  const pkg = options.packageName || options.project?.primaryPackage || options.project?.apps[0]?.package || 'com_acme_app';
  const ns = `App\\${pkg}`;
  const appPrefix = projectKind === 'platform' ? `apps/${pkg}/` : '';
  const cli = projectKind === 'platform' ? 'php pinoox' : 'pinx';
  const pkgSuffix = projectKind === 'platform' ? ` ${pkg}` : '';

  const entityPascal = toPascal(options.name || 'Product');
  const entitySnake = toSnake(entityPascal);
  const tableName = toPlural(entitySnake);
  const tableConst = tableName.toUpperCase();
  const themeName = options.themeName || (options.kind.startsWith('theme-') ? toSnake(options.name || 'default') : 'default');

  const files: BlueprintFile[] = [];
  const cliCommands: string[] = [];
  const notes: string[] = [];

  switch (options.kind) {
    case 'api-crud': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox migrate:create create_${tableName}_table ${pkg}`
          : `pinx migrate:create create_${tableName}_table`,
        projectKind === 'platform'
          ? `php pinoox model:create ${entityPascal} ${pkg}`
          : `pinx make model ${entityPascal}Model`,
        projectKind === 'platform'
          ? `php pinoox controller:create ${entityPascal}ApiController ${pkg}`
          : `pinx make controller ${entityPascal}ApiController`,
        `${cli} migrate${pkgSuffix}`,
        `${cli} test${pkgSuffix}`,
      );
      notes.push(
        'Uses Pinoox ApiController (`ok`, `fail`, `resource`, `paginator`, `validate`), Pinoox Model (auto connection & table prefix), and MigrationBase.',
        'Register `routes/api.php` in `app.php -> router.routes` and protect write endpoints with built-in `api.auth` or custom Flow.',
      );
      files.push(
        {
          relativePath: `${appPrefix}database/migrations/2026_01_01_000000_create_${tableName}_table.php`,
          description: 'Schema migration extending Pinoox MigrationBase',
          content: `<?php

namespace ${ns}\\database\\migrations;

use Illuminate\\Database\\Schema\\Blueprint;
use Pinoox\\Component\\Migration\\MigrationBase;

return new class extends MigrationBase
{
    public function up(): void
    {
        $this->schema->create('${tableName}', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->string('status', 40)->default('active');
            $table->timestamps();

            $table->index('status');
        });
    }

    public function down(): void
    {
        $this->schema->dropIfExists('${tableName}');
    }
};
`,
        },
        {
          relativePath: `${appPrefix}Model/Table.php`,
          description: 'Logical table constants (prefix applied automatically by Pinoox)',
          content: `<?php

namespace ${ns}\\Model;

final class Table
{
    public const ${tableConst} = '${tableName}';
}
`,
        },
        {
          relativePath: `${appPrefix}Model/${entityPascal}Model.php`,
          description: 'Eloquent model extending Pinoox\\Component\\Database\\Model',
          content: `<?php

namespace ${ns}\\Model;

use Pinoox\\Component\\Database\\Model;

class ${entityPascal}Model extends Model
{
    protected $table = Table::${tableConst};
    protected $fillable = ['title', 'description', 'status'];
}
`,
        },
        {
          relativePath: `${appPrefix}Resource/${entityPascal}Resource.php`,
          description: 'API serialization resource',
          content: `<?php

namespace ${ns}\\Resource;

use Pinoox\\Component\\Http\\Api\\ApiResource;

class ${entityPascal}Resource extends ApiResource
{
    public function toArray(): array
    {
        return [
            'id'          => $this->resource->id,
            'title'       => $this->resource->title,
            'description' => $this->resource->description,
            'status'      => $this->resource->status,
            'created_at'  => $this->resource->created_at?->toIso8601String(),
        ];
    }
}
`,
        },
        {
          relativePath: `${appPrefix}Controller/${entityPascal}ApiController.php`,
          description: 'REST API controller extending ApiController',
          content: `<?php

namespace ${ns}\\Controller;

use ${ns}\\Model\\${entityPascal}Model;
use ${ns}\\Resource\\${entityPascal}Resource;
use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Kernel\\Controller\\ApiController;

class ${entityPascal}ApiController extends ApiController
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->queryOne('per_page', 15), 1), 100);
        $items = ${entityPascal}Model::query()->latest()->paginate($perPage);

        return $this->paginator($items, ${entityPascal}Resource::class);
    }

    public function show(Request $request, int $id)
    {
        $item = ${entityPascal}Model::find($id);
        if (!$item) {
            return $this->fail('NOT_FOUND', '${entitySnake}.not_found', status: 404);
        }

        return $this->resource(${entityPascal}Resource::make($item));
    }

    public function store(Request $request)
    {
        $data = $this->validate([
            'title'       => 'required|string|max:200',
            'description' => 'nullable|string',
            'status'      => 'sometimes|in:active,draft,archived',
        ]);

        $item = ${entityPascal}Model::create($data);

        return $this->resource(${entityPascal}Resource::make($item), '${entitySnake}.created', status: 201);
    }

    public function update(Request $request, int $id)
    {
        $item = ${entityPascal}Model::find($id);
        if (!$item) {
            return $this->fail('NOT_FOUND', '${entitySnake}.not_found', status: 404);
        }

        $data = $this->validate([
            'title'       => 'sometimes|required|string|max:200',
            'description' => 'nullable|string',
            'status'      => 'sometimes|in:active,draft,archived',
        ]);

        $item->update($data);

        return $this->resource(${entityPascal}Resource::make($item), '${entitySnake}.updated');
    }

    public function destroy(Request $request, int $id)
    {
        $item = ${entityPascal}Model::find($id);
        if (!$item) {
            return $this->fail('NOT_FOUND', '${entitySnake}.not_found', status: 404);
        }

        $item->delete();

        return $this->ok(null, '${entitySnake}.deleted');
    }
}
`,
        },
        {
          relativePath: `${appPrefix}routes/api.php`,
          description: 'API routes manifest using Pinoox\\Router functions',
          content: `<?php

use ${ns}\\Controller\\${entityPascal}ApiController;
use function Pinoox\\Router\\{collect, delete, get, group, post, put, routes};

return routes([
    'version' => 'v1',
    'prefix' => '',
    'routes' => collect(function () {
        get('/${tableName}', [${entityPascal}ApiController::class, 'index'])->name('${tableName}.index');
        get('/${tableName}/{id:int}', [${entityPascal}ApiController::class, 'show'])->name('${tableName}.show');

        group(['flows' => ['api.auth']], function () {
            post('/${tableName}', [${entityPascal}ApiController::class, 'store'])->name('${tableName}.store');
            put('/${tableName}/{id:int}', [${entityPascal}ApiController::class, 'update'])->name('${tableName}.update');
            delete('/${tableName}/{id:int}', [${entityPascal}ApiController::class, 'destroy'])->name('${tableName}.destroy');
        });
    }),
]);
`,
        },
        {
          relativePath: `${appPrefix}tests/Feature/${entityPascal}ApiTest.php`,
          description: 'Automated Pest feature test',
          content: `<?php

it('lists ${tableName} through Pinoox API envelope', function () {
    $response = $this->getJson('/api/v1/${tableName}');

    $response->assertStatus(200);
    expect($response->json('success'))->toBeTrue();
});
`,
        },
      );
      break;
    }

    case 'web-crud': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox controller:create ${entityPascal}Controller ${pkg}`
          : `pinx make controller ${entityPascal}Controller`,
        `${cli} routes --validate`,
      );
      notes.push('Uses `View::render()`, `View::shareSeo()`, `Validation::make()`, and Twig layouts with `{{ url(...) }}` & `{{ t(...) }}`.');
      files.push(
        {
          relativePath: `${appPrefix}Controller/${entityPascal}Controller.php`,
          description: 'Twig HTML controller using Pinoox View & Validation Portals',
          content: `<?php

namespace ${ns}\\Controller;

use ${ns}\\Model\\${entityPascal}Model;
use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Kernel\\Controller\\Controller;
use Pinoox\\Portal\\Validation;
use Pinoox\\Portal\\View;

class ${entityPascal}Controller extends Controller
{
    public function index()
    {
        View::shareSeo([
            'title' => t('${tableName}.title'),
            'canonical' => url('${tableName}'),
        ]);

        return View::render('pages/${tableName}/list', [
            'items' => ${entityPascal}Model::query()->latest()->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validation::make($request->all(), [
            'title' => 'required|string|max:200',
        ]);

        if ($validator->fails()) {
            return View::render('pages/${tableName}/list', [
                'items'  => ${entityPascal}Model::query()->latest()->get(),
                'errors' => $validator->errors()->all(),
                'old'    => $request->all(),
            ]);
        }

        ${entityPascal}Model::create($validator->validated());

        return redirect(url('${tableName}'));
    }
}
`,
        },
        {
          relativePath: `${appPrefix}routes/web.php`,
          description: 'Web routes using Pinoox\\Router functions',
          content: `<?php

use ${ns}\\Controller\\${entityPascal}Controller;
use function Pinoox\\Router\\{get, post};

get('/${tableName}', [${entityPascal}Controller::class, 'index'])->name('${tableName}.index');
post('/${tableName}', [${entityPascal}Controller::class, 'store'])->name('${tableName}.store');
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/pages/${tableName}/list.twig`,
          description: 'Twig template extending theme layout',
          content: `{% extends 'layout.twig' %}

{% block content %}
<section>
    <h1>{{ t('${tableName}.title') }}</h1>
    {% if errors is defined and errors|length %}
        <ul class="errors">
            {% for err in errors %}<li>{{ err }}</li>{% endfor %}
        </ul>
    {% endif %}

    <form method="post" action="{{ url('${tableName}') }}">
        <input type="text" name="title" value="{{ old.title|default('') }}" required>
        <button type="submit">{{ t('common.save') }}</button>
    </form>

    <ul>
        {% for item in items %}
            <li>{{ item.title }}</li>
        {% endfor %}
    </ul>
</section>
{% endblock %}
`,
        },
      );
      break;
    }

    case 'theme-twig': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox theme:create ${themeName} ${pkg}`
          : `pinx fe:sc --stack=twig`,
      );
      notes.push('SEO-first server-rendered Twig theme with `theme.php` manifest, zero external CDNs, and `seo_tags()` support.');
      files.push(
        {
          relativePath: `${appPrefix}theme/${themeName}/theme.php`,
          description: 'Theme manifest (required for Manager, inheritance, and Pinx theme packages)',
          content: `<?php

return [
    'name' => '${themeName}',
    'package' => '${pkg}',
    'extends' => [],
    'cover' => 'cover.png',
    'developer' => 'pinoox',
    'version-name' => '1.0.0',
    'version-code' => 1,
    'title' => [
        'en' => '${toPascal(themeName)}',
        'fa' => '${toPascal(themeName)}',
    ],
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/frontend.config.php`,
          description: 'Frontend profile configuration (pure Twig)',
          content: `<?php

return [
    'profile' => 'twig',
    'stack' => 'twig',
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/layout.twig`,
          description: 'Base Twig layout with SEO tags and local assets',
          content: `<!doctype html>
<html lang="{{ app().lang|default('fa') }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ seo_tags()|raw }}
    <link rel="stylesheet" href="{{ assets('assets/app.css') }}">
    {{ head_html()|raw }}
</head>
<body>
    {% block content %}{% endblock %}
    {{ footer_html()|raw }}
</body>
</html>
`,
        },
      );
      break;
    }

    case 'theme-vue-spa': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox fe ${pkg} install --theme=${themeName}`
          : `pinx fe:i`,
        projectKind === 'platform'
          ? `php pinoox fe ${pkg} dev --theme=${themeName}`
          : `pinx dev`,
        projectKind === 'platform'
          ? `php pinoox fe ${pkg} build --theme=${themeName}`
          : `pinx fe:b`,
      );
      notes.push(
        'Uses `@pinooxhq/vite-plugin` + `pinooxVueTemplateOptions()` from `@pinooxhq/vite-plugin/vue`.',
        'Router reads `window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/"` so it works in standalone, subfolder, multi-context, AND Sub-App mounts.',
        'Open the PHP URL printed by `pinx dev` / `php pinoox fe dev`, not the Vite port.',
      );
      files.push(
        {
          relativePath: `${appPrefix}theme/${themeName}/theme.php`,
          description: 'Theme manifest',
          content: `<?php

return [
    'name' => '${themeName}',
    'package' => '${pkg}',
    'extends' => [],
    'version-name' => '1.0.0',
    'version-code' => 1,
    'api' => true,
    'title' => ['en' => '${toPascal(themeName)}', 'fa' => '${toPascal(themeName)}'],
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/frontend.config.php`,
          description: 'Vue SPA frontend config',
          content: `<?php

return [
    'profile' => 'spa',
    'stack' => 'vue',
    'entry' => 'src/main.js',
    'manifest' => 'dist/.vite/manifest.json',
    'mount' => '#app',
    'dev' => [
        'port' => 5173,
    ],
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/vite.config.js`,
          description: 'Vite config with @pinooxhq/vite-plugin + Vue template options',
          content: `import { fileURLToPath, URL } from 'node:url';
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
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
});
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/main.twig`,
          description: 'Twig SPA shell injecting pinoox_bootstrap() and vite_tags()',
          content: `<!doctype html>
<html lang="{{ bootstrap.locale|default(app().lang) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ seo_tags()|raw }}
    {{ pinoox_bootstrap(bootstrap|default({}))|raw }}
    {{ vite_tags('src/main.js')|raw }}
</head>
<body>
    <div id="app"></div>
</body>
</html>
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/src/router.js`,
          description: 'Sub-App & multi-context aware Vue Router base',
          content: `import { createRouter, createWebHistory } from 'vue-router';

const basePath =
    window.__PINOOX__?.url?.MOUNT_PATH ||
    window.__PINOOX__?.url?.BASE ||
    '/';

export const router = createRouter({
    history: createWebHistory(basePath),
    routes: [
        // Define routes relative to basePath
    ],
});
`,
        },
      );
      break;
    }

    case 'theme-react-spa': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox fe ${pkg} scaffold react --theme=${themeName}`
          : `pinx fe:sc --stack=react`,
        projectKind === 'platform' ? `php pinoox fe ${pkg} dev --theme=${themeName}` : `pinx dev`,
      );
      notes.push('Do NOT import `@pinooxhq/vite-plugin/vue` in React themes.');
      files.push(
        {
          relativePath: `${appPrefix}theme/${themeName}/frontend.config.php`,
          description: 'React SPA frontend config',
          content: `<?php

return [
    'profile' => 'spa',
    'stack' => 'react',
    'entry' => 'src/main.jsx',
    'manifest' => 'dist/.vite/manifest.json',
    'mount' => '#app',
    'dev' => ['port' => 5173],
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/vite.config.js`,
          description: 'Vite config with @pinooxhq/vite-plugin + React',
          content: `import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pinoox from '@pinooxhq/vite-plugin';

export default defineConfig({
    plugins: [
        pinoox(['src/main.jsx']),
        react(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
});
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/main.twig`,
          description: 'Twig SPA shell for React',
          content: `<!doctype html>
<html lang="{{ bootstrap.locale|default(app().lang) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ pinoox_bootstrap(bootstrap|default({}))|raw }}
    {{ vite_tags('src/main.jsx')|raw }}
</head>
<body>
    <div id="app"></div>
</body>
</html>
`,
        },
      );
      break;
    }

    case 'theme-hybrid-vite': {
      cliCommands.push(projectKind === 'platform' ? `php pinoox fe ${pkg} dev --theme=${themeName}` : `pinx dev`);
      notes.push('SEO HTML rendered in Twig, interactive islands hydrated by Vite entries.');
      files.push(
        {
          relativePath: `${appPrefix}theme/${themeName}/frontend.config.php`,
          description: 'Hybrid Twig + Vite config',
          content: `<?php

return [
    'profile' => 'hybrid',
    'stack' => 'vite',
    'entry' => 'src/boot.js',
    'manifest' => 'dist/.vite/manifest.json',
    'dev' => ['port' => 5174],
];
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/vite.config.js`,
          description: 'Vite hybrid multi-entry config',
          content: `import { defineConfig } from 'vite';
import pinoox from '@pinooxhq/vite-plugin';

export default defineConfig({
    plugins: [
        pinoox(['src/boot.js', 'src/assets/app.css']),
    ],
});
`,
        },
        {
          relativePath: `${appPrefix}theme/${themeName}/pages/home.twig`,
          description: 'Hybrid Twig page mounting a Vite island',
          content: `{% extends 'layout.twig' %}

{% block content %}
<main>
    <h1>{{ title }}</h1>
    <div data-widget="interactive"></div>
    {{ pinoox_bootstrap(bootstrap|default({}))|raw }}
    {{ vite_tags(['src/boot.js', 'src/assets/app.css'])|raw }}
</main>
{% endblock %}
`,
        },
      );
      break;
    }

    case 'theme-multi-context': {
      cliCommands.push(
        projectKind === 'platform' ? `php pinoox fe ${pkg} dev --theme=all` : `pinx dev`,
        projectKind === 'platform' ? `php pinoox fe ${pkg} build --theme=all` : `pinx fe:b`,
      );
      notes.push(
        'Each context has an isolated theme folder, `dev.port`, and optional `auth.client.loginUrl`.',
        'Do NOT attach `theme.*` flows to pure JSON API routes.',
        'Pincore >= 3.15 auto-registers `theme.site` and `theme.panel` aliases from `theme-contexts`.',
      );
      files.push(
        {
          relativePath: `${appPrefix}app.php (theme-contexts excerpt)`,
          description: 'Multi-context configuration for public site + admin panel',
          content: `'theme-context' => 'site',
'theme-contexts' => [
    'site' => [
        'path' => '',
        'theme' => 'site',
        'auth' => [
            'client' => [
                'loginUrl' => '/login',
                'endpoints' => ['me' => 'auth/me', 'login' => 'auth/login', 'logout' => 'auth/logout'],
            ],
        ],
        'frontend' => ['profile' => 'hybrid', 'stack' => 'vite'],
    ],
    'panel' => [
        'path' => 'panel',
        'theme' => 'panel',
        'auth' => [
            'client' => [
                'loginUrl' => '/panel/auth/login',
                'endpoints' => ['me' => 'panel/auth/me', 'login' => 'panel/auth/login', 'logout' => 'panel/auth/logout'],
            ],
        ],
        'frontend' => ['profile' => 'spa', 'stack' => 'vue'],
    ],
],
`,
        },
        {
          relativePath: `${appPrefix}routes/web.php`,
          description: 'Context-isolated route collections',
          content: `<?php

use function Pinoox\\Router\\collection;

// Pure JSON APIs (no theme context flow)
collection(path: '/api/v1', routes: __DIR__ . '/api.php', prefixName: 'api.');

// Admin panel context (/panel -> theme/panel)
collection(context: 'panel', routes: __DIR__ . '/panel/web.php', flows: ['auth']);

// Public site context (/ -> theme/site)
collection(context: 'site', routes: __DIR__ . '/site/web.php');
`,
        },
      );
      break;
    }

    case 'flow': {
      notes.push('Prefer built-in `Pinoox\\Flow\\BootstrapFlow` and `Pinoox\\Flow\\ApiAuthFlow` before writing custom flows.');
      files.push(
        {
          relativePath: `${appPrefix}Flow/BootFlow.php`,
          description: 'App-wide boot flow extending core BootstrapFlow',
          content: `<?php

namespace ${ns}\\Flow;

use Pinoox\\Component\\Http\\Request;
use Pinoox\\Flow\\BootstrapFlow as CoreBootstrapFlow;

class BootFlow extends CoreBootstrapFlow
{
    protected function bootstrapProps(Request $request): array
    {
        return array_merge(parent::bootstrapProps($request), [
            'direction' => app()->get('lang') === 'fa' ? 'rtl' : 'ltr',
        ]);
    }
}
`,
        },
        {
          relativePath: `${appPrefix}Flow/${entityPascal}AccessFlow.php`,
          description: 'Authorization guard extending AccessFlow (401 vs 403)',
          content: `<?php

namespace ${ns}\\Flow;

use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Router\\Route;
use Pinoox\\Flow\\AccessFlow;
use Pinoox\\Portal\\Access;

class ${entityPascal}AccessFlow extends AccessFlow
{
    protected function authorize(Request $request, ?Route $route): bool
    {
        return Access::can('${entitySnake}.access');
    }
}
`,
        },
      );
      break;
    }

    case 'event-listener': {
      notes.push('Pinoox auto-discovers classes in `Listener/` with `handle(EventClass $event)` or `#[ListensTo]` — zero registration needed.');
      files.push(
        {
          relativePath: `${appPrefix}Event/${entityPascal}Created.php`,
          description: 'Typed domain event',
          content: `<?php

namespace ${ns}\\Event;

use Pinoox\\Component\\Event\\Event;

class ${entityPascal}Created extends Event
{
    public static $eventName = '${entitySnake}.created';

    public function __construct(
        public readonly int $id,
        public readonly ?int $userId = null,
    ) {}
}
`,
        },
        {
          relativePath: `${appPrefix}Listener/Handle${entityPascal}Created.php`,
          description: 'Auto-discovered event listener',
          content: `<?php

namespace ${ns}\\Listener;

use ${ns}\\Event\\${entityPascal}Created;

class Handle${entityPascal}Created
{
    public function handle(${entityPascal}Created $event): void
    {
        log_info('${entityPascal}Created handled', ['id' => $event->id]);
    }
}
`,
        },
        {
          relativePath: `${appPrefix}tests/Unit/${entityPascal}EventTest.php`,
          description: 'Event dispatch test using event_fake()',
          content: `<?php

use ${ns}\\Event\\${entityPascal}Created;
use Pinoox\\Portal\\Event;

it('dispatches ${entityPascal}Created', function () {
    event_fake(${entityPascal}Created::class);

    ${entityPascal}Created::dispatch(42, 1);

    Event::assertDispatchedOnce(${entityPascal}Created::class);
    Event::dontFake();
});
`,
        },
      );
      break;
    }

    case 'portal-component': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox portal:create ${entityPascal} -p ${pkg}`
          : `pinx make portal ${entityPascal}`,
        `php pinoox portal:update ${entityPascal} -p ${pkg}`,
      );
      notes.push('Business logic stays in `Component/`; `Portal/` is a thin static facade refreshed with `portal:update`.');
      files.push(
        {
          relativePath: `${appPrefix}Component/${entityPascal}.php`,
          description: 'Business service component',
          content: `<?php

namespace ${ns}\\Component;

class ${entityPascal}
{
    public function handle(array $input): array
    {
        return $input;
    }
}
`,
        },
        {
          relativePath: `${appPrefix}Portal/${entityPascal}.php`,
          description: 'Portal facade bound to Component',
          content: `<?php

namespace ${ns}\\Portal;

use ${ns}\\Component\\${entityPascal} as ${entityPascal}Component;
use Pinoox\\Component\\Source\\Portal;

/**
 * @method static array handle(array $input)
 * @see ${entityPascal}Component
 */
class ${entityPascal} extends Portal
{
    public static function __register(): void
    {
        self::__bind(${entityPascal}Component::class);
    }
}
`,
        },
      );
      break;
    }

    case 'subapp': {
      const guestPkg = options.name?.startsWith('com_') || options.name?.startsWith('ir_') ? options.name : `com_acme_${entitySnake}`;
      cliCommands.push(
        `pinx app:link ../${guestPkg} --route=/${entitySnake}`,
        `pinx dev --port=8001`,
      );
      notes.push(
        'Always use lazy closures (`fn () => ...`) inside `->context([...])` for auth/request-dependent values.',
        'In guest SPAs, initialize router history with `window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/"`.',
      );
      files.push(
        {
          relativePath: `${appPrefix}routes/web.php (host subApp mount)`,
          description: 'Host app route mounting the guest sub-app',
          content: `<?php

use Pinoox\\Portal\\Auth;
use Pinoox\\Portal\\Route;

Route::subApp('/${entitySnake}', '${guestPkg}')
    ->routes('routes/site/web.php')
    ->context([
        'is_manager' => fn () => (bool) Auth::user()?->is_admin,
        'embed_mode' => true,
    ])
    ->name('${entitySnake}.subapp');
`,
        },
        {
          relativePath: `${guestPkg}/app.php (guest restriction excerpt)`,
          description: 'Guest app.php constraints',
          content: `'package' => '${guestPkg}',
'subapp_only' => false, // set true if this app should never run standalone
'allowed_hosts' => ['${pkg}'],
`,
        },
      );
      break;
    }

    case 'workspace': {
      cliCommands.push('pinx ws:ls', 'pinx ws:deps', 'pinx ws:sync', 'pinx ws:dev');
      notes.push(
        'Gateway mode runs every app under one origin (`127.0.0.1:8000`) so shared-auth cookies and relative `/account/login` URLs work with zero CORS setup.',
        'Consumer apps set `transport.user` to the account app and inherit `auth.client` automatically.',
      );
      files.push({
        relativePath: 'pinx.workspace.json',
        description: 'Minimal multi-app workspace manifest',
        content: `{
  "name": "${entitySnake}",
  "root": "${pkg}"
}
`,
      });
      break;
    }

    case 'schedule': {
      cliCommands.push(`${cli} schedule:list${pkgSuffix}`, `${cli} schedule:run --dry-run`);
      files.push({
        relativePath: `${appPrefix}schedule.php`,
        description: 'Scheduled cron tasks',
        content: `<?php

use Pinoox\\Component\\Cron\\Schedule;

return function (Schedule $schedule): void {
    $schedule->call(function (): void {
        log_info('Hourly maintenance ran');
    })->hourly()->name('${entitySnake}.hourly')->withoutOverlapping();
};
`,
      });
      break;
    }

    case 'patch': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox patch:create ${entitySnake}_data_fix ${pkg}`
          : `pinx make patch ${entitySnake}_data_fix`,
        `${cli} patch:status${pkgSuffix}`,
        `${cli} patch:run${pkgSuffix}`,
      );
      notes.push('Use Patches for one-time versioned DATA updates (tracked in history table). Use Migrations only for schema DDL.');
      files.push({
        relativePath: `${appPrefix}patches/2026_01_01_000000_${entitySnake}_data_fix.php`,
        description: 'One-time versioned data patch',
        content: `<?php

use Pinoox\\Component\\Migration\\PatchBase;
use Pinoox\\Portal\\Database\\DB;

return new class extends PatchBase
{
    public function up(): void
    {
        // Idempotent data update using DB::table(...) or Eloquent Models
    }

    public function down(): void
    {
        // Revert data update if reversible
    }
};
`,
      });
      break;
    }

    case 'lifecycle': {
      cliCommands.push(
        projectKind === 'platform'
          ? `php pinoox lifecycle:create ${pkg}`
          : `pinx doctor --json`,
      );
      notes.push('Keep `onInstall` idempotent. Use migrations for schema and patches for data updates; use `lifecycle.php` for seeding, folders, and cleanup.');
      files.push({
        relativePath: `${appPrefix}lifecycle.php`,
        description: 'Package install/update/uninstall/reset lifecycle hooks',
        content: `<?php

use Pinoox\\Component\\Package\\Lifecycle\\AppLifecycle;
use Pinoox\\Component\\Package\\Lifecycle\\AppLifecycleContext;

return function (AppLifecycle $life): void {
    $life->onInstall(function (AppLifecycleContext $ctx): void {
        // Seed defaults / ensure directories (keep idempotent)
    });

    $life->onUpdate(function (AppLifecycleContext $ctx): void {
        // $ctx->fromVersionCode -> $ctx->toVersionCode
    });

    $life->onUninstall(function (AppLifecycleContext $ctx): void {
        // Cleanup non-DB resources before app folder removal
    });

    $life->onReset(function (AppLifecycleContext $ctx): void {
        // Cleanup before app:reset re-runs install
    });
};
`,
      });
      break;
    }
  }

  return {
    kind: options.kind,
    projectKind,
    packageName: pkg,
    namespace: ns,
    cliCommands,
    notes,
    files,
  };
}
