import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  getDbSchema,
  getFrontendInfo,
  getProjectInfo,
  listConfigKeys,
  listEnvKeys,
  listModels,
  listRoutes,
  readProjectFileSafe,
} from '../src/core/introspect.js';
import { detectProject } from '../src/core/project.js';

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Project Detection & Introspection (Portable Fixtures)', () => {
  it('detects single-app project and introspects routes, models, migrations, themes, config, and env safely', async () => {
    const root = createTempDir('pinoox-single-');
    fs.writeFileSync(
      path.join(root, 'app.php'),
      `<?php
return [
    'package' => 'com_acme_shop',
    'name' => 'Shop',
    'theme' => 'default',
    'theme-contexts' => [
        'site' => ['path' => '', 'theme' => 'default'],
        'panel' => ['path' => 'panel', 'theme' => 'panel'],
    ],
];
`,
    );
    fs.writeFileSync(path.join(root, '.env'), 'APP_ENV=local\nDB_PASSWORD=super_secret_value\n');
    fs.mkdirSync(path.join(root, 'routes'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'routes', 'web.php'),
      `<?php
use function Pinoox\\Router\\{collection, get};
get('/')->action([MainController::class, 'index'])->name('home');
get('/about', '@about')->name('about');
collection(context: 'panel', routes: __DIR__ . '/panel.php', flows: ['auth']);
`,
    );
    fs.mkdirSync(path.join(root, 'Model'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'Model', 'OrderModel.php'),
      `<?php
namespace App\\com_acme_shop\\Model;
use Pinoox\\Component\\Database\\Model;
class OrderModel extends Model {
    protected $table = 'orders';
    protected $fillable = ['title', 'total'];
}
`,
    );
    fs.mkdirSync(path.join(root, 'database', 'migrations'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'database', 'migrations', '2026_01_01_000000_create_orders_table.php'),
      `<?php
use Illuminate\\Database\\Schema\\Blueprint;
use Pinoox\\Component\\Migration\\MigrationBase;
return new class extends MigrationBase {
    public function up(): void {
        $this->schema->create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->timestamps();
        });
    }
    public function down(): void { $this->schema->dropIfExists('orders'); }
};
`,
    );
    fs.mkdirSync(path.join(root, 'config'), { recursive: true });
    fs.writeFileSync(path.join(root, 'config', 'payment.config.php'), `<?php return ['enabled' => true, 'driver' => 'local'];`);
    fs.mkdirSync(path.join(root, 'theme', 'panel'), { recursive: true });
    fs.writeFileSync(path.join(root, 'theme', 'panel', 'theme.php'), `<?php return ['name' => 'panel', 'package' => 'com_acme_shop'];`);
    fs.writeFileSync(
      path.join(root, 'theme', 'panel', 'frontend.config.php'),
      `<?php return ['profile' => 'spa', 'stack' => 'vue', 'dev' => ['port' => 5173]];`,
    );

    const project = detectProject(root);
    expect(project.kind).toBe('single-app');
    expect(project.cli).toBe('pinx');
    expect(project.primaryPackage).toBe('com_acme_shop');

    const info = getProjectInfo(project);
    expect(info['appCount']).toBe(1);

    const routes = await listRoutes(project);
    expect(routes.staticRoutes.some((r) => r.name === 'home')).toBe(true);
    expect(routes.staticRoutes.some((r) => r.kind === 'collection' && r.context === 'panel')).toBe(true);

    const models = listModels(project);
    expect(models.models[0]?.className).toBe('OrderModel');
    expect(models.models[0]?.usesPinooxBaseModel).toBe(true);

    const schema = getDbSchema(project);
    expect(schema.tables[0]?.table).toBe('orders');
    expect(schema.tables[0]?.hasDown).toBe(true);

    const fe = getFrontendInfo(project);
    expect(fe.themes[0]?.stack).toBe('vue');
    expect(fe.themes[0]?.devPort).toBe(5173);

    const cfg = listConfigKeys(project);
    expect(cfg.configs[0]?.keys).toContain('enabled');

    const env = listEnvKeys(project);
    expect(JSON.stringify(env)).not.toContain('super_secret_value');
    expect(env.files[0]?.keys.some((k) => k.key === 'DB_PASSWORD' && k.hasValue)).toBe(true);

    expect(readProjectFileSafe(project, '.env').ok).toBe(false);
    expect(readProjectFileSafe(project, '../../etc/passwd').ok).toBe(false);
    expect(readProjectFileSafe(project, 'app.php').ok).toBe(true);
  });

  it('detects multi-app platform and workspace projects accurately', () => {
    const platformRoot = createTempDir('pinoox-platform-');
    fs.writeFileSync(path.join(platformRoot, 'pinoox'), '#!/usr/bin/env php\n');
    fs.mkdirSync(path.join(platformRoot, 'apps', 'com_acme_blog'), { recursive: true });
    fs.writeFileSync(
      path.join(platformRoot, 'apps', 'com_acme_blog', 'app.php'),
      `<?php return ['package' => 'com_acme_blog', 'name' => 'Blog'];`,
    );

    const platform = detectProject(platformRoot);
    expect(platform.kind).toBe('platform');
    expect(platform.cli).toBe('pinoox');
    expect(platform.apps.some((a) => a.package === 'com_acme_blog')).toBe(true);

    const wsRoot = createTempDir('pinoox-ws-');
    fs.writeFileSync(path.join(wsRoot, 'pinx.workspace.json'), JSON.stringify({ name: 'hub', root: 'com_acme_hub' }));
    fs.mkdirSync(path.join(wsRoot, 'com_acme_hub'), { recursive: true });
    fs.mkdirSync(path.join(wsRoot, 'com_acme_account'), { recursive: true });
    fs.writeFileSync(path.join(wsRoot, 'com_acme_hub', 'app.php'), `<?php return ['package' => 'com_acme_hub'];`);
    fs.writeFileSync(path.join(wsRoot, 'com_acme_account', 'app.php'), `<?php return ['package' => 'com_acme_account'];`);

    const ws = detectProject(wsRoot);
    expect(ws.kind).toBe('workspace');
    expect(ws.primaryPackage).toBe('com_acme_hub');
    expect(ws.apps).toHaveLength(2);
  });
});
