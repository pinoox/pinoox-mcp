import fs from 'node:fs';
import path from 'node:path';
import type { AuditFinding, AuditReport, AuditSeverity, ProjectContext } from '../types.js';
import { getFrontendInfo } from './introspect.js';
import { parsePhpReturnArray } from './php-parser.js';

interface PatternRule {
  ruleId: string;
  category: AuditFinding['category'];
  severity: AuditSeverity;
  extensions: string[];
  regex: RegExp;
  message: string;
  pinooxWay: string;
  docSlug?: string;
  /** Optional predicate to filter out false positives on the matched line or whole file */
  guard?: (line: string, fullSource: string, relFile: string) => boolean;
}

const SKIP_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'dist',
  'pinker',
  'storage',
  '.phpunit.cache',
  '.pinx-workspace',
  '.agents',
  '.cursor',
  '.claude',
  '.playwright-cli',
  '.playwright-mcp',
  'coverage',
  'export',
]);

/**
 * 28 high-precision static rules enforcing Pinoox-First development across
 * PHP backend files, Twig templates, manifests (`app.php`, `theme.php`), and JS/Vue/React themes.
 */
export const AUDIT_RULES: PatternRule[] = [
  // --- ROUTING ---
  {
    ruleId: 'PX-ROUTE-001',
    category: 'routing',
    severity: 'error',
    extensions: ['.php'],
    regex: /\b(?:Pinoox\\Portal\\)?Router::(get|post|put|patch|delete|any|group|collection|query|options|head|fallback)\s*\(/,
    message: 'Do not define routes using `Pinoox\\Portal\\Router::*` (that is the internal runtime router engine).',
    pinooxWay: 'Use `use function Pinoox\\Router\\{get, post, group, collection, fallback};` or `Pinoox\\Portal\\Route::get(...)`.',
    docSlug: 'basic/routers',
  },
  {
    ruleId: 'PX-ROUTE-002',
    category: 'routing',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\$_SERVER\s*\[\s*['"]REQUEST_URI['"]\s*\]/,
    message: 'Direct access to `$_SERVER["REQUEST_URI"]` bypasses Pinoox Router and Sub-App mount path resolution.',
    pinooxWay: 'Inject `Pinoox\\Component\\Http\\Request $request` (`$request->getPathInfo()`) or use `Pinoox\\Portal\\Url::current()`.',
    docSlug: 'basic/requests',
  },

  // --- HTTP REQUEST / RESPONSE ---
  {
    ruleId: 'PX-HTTP-001',
    category: 'http-request',
    severity: 'error',
    extensions: ['.php'],
    regex: /(?<![>$:\w])request\s*\(\s*\)\s*->/,
    message: 'Global `request()` helper does NOT exist in Pinoox 3.x (Laravel habit).',
    pinooxWay: 'Type-hint `Pinoox\\Component\\Http\\Request $request` in controllers, use `$this->getRequest()`, or `runtime()->getRequest()` inside Flows.',
    docSlug: 'advanced/helpers',
    guard: (line) => !/function\s+request\s*\(/.test(line),
  },
  {
    ruleId: 'PX-HTTP-002',
    category: 'http-request',
    severity: 'error',
    extensions: ['.php'],
    regex: /\$_(GET|POST|REQUEST|FILES)\s*\[/,
    message: 'Direct PHP superglobal (`$_GET`, `$_POST`, `$_FILES`, `$_REQUEST`) bypasses Pinoox Request & Validation.',
    pinooxWay: 'Inject `Pinoox\\Component\\Http\\Request $request` (`$request->get()`, `$request->queryOne()`, `$request->file()`, `$request->validate()`).',
    docSlug: 'basic/requests',
  },
  {
    ruleId: 'PX-HTTP-003',
    category: 'http-request',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\$_(SESSION|COOKIE)\s*\[/,
    message: 'Direct `$_SESSION` / `$_COOKIE` access bypasses Pinoox Session, Cookie, and Auth layers.',
    pinooxWay: 'Use `session()`, `Pinoox\\Portal\\Session`, `cookie()`, `Pinoox\\Portal\\Auth`, or `auth()` / `user()`.',
    docSlug: 'advanced/helpers',
  },
  {
    ruleId: 'PX-HTTP-004',
    category: 'http-request',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bheader\s*\(\s*['"]Location\s*:/i,
    message: 'Raw `header("Location: ...")` bypasses Pinoox Response pipeline and Flows.',
    pinooxWay: 'Return `redirect(url("target"))` from your controller or Flow.',
    docSlug: 'basic/controllers',
  },
  {
    ruleId: 'PX-HTTP-005',
    category: 'http-request',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bheader\s*\(\s*['"]Content-Type\s*:\s*application\/json/i,
    message: 'Manual JSON header bypasses Pinoox `ApiController` / `response()->json()`.',
    pinooxWay: 'Extend `ApiController` and return `$this->ok($data)` / `$this->fail(...)`, or return `response()->json($data)`.',
    docSlug: 'basic/controllers',
  },
  {
    ruleId: 'PX-HTTP-006',
    category: 'http-request',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\becho\s+json_encode\s*\(/,
    message: 'Raw `echo json_encode(...)` bypasses Pinoox HTTP kernel and response envelopes.',
    pinooxWay: 'Return `$this->ok($data)` from `ApiController` or `response()->json($data)`.',
    docSlug: 'basic/responses',
  },

  // --- FILE UPLOADS & STORAGE ---
  {
    ruleId: 'PX-FILE-001',
    category: 'file-storage',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bmove_uploaded_file\s*\(/,
    message: 'Raw `move_uploaded_file()` bypasses Pinoox File disks, hash_id, thumbnails, and download policies.',
    pinooxWay: 'Use `File::upload($request->file("..."))->to("dir")->public()|private()->save()`.',
    docSlug: 'advanced/file-management',
  },
  {
    ruleId: 'PX-FILE-002',
    category: 'file-storage',
    severity: 'error',
    extensions: ['.php'],
    regex: /->file\s*\([^)]+\)\s*->move\s*\(|\$file\s*->move\s*\(/,
    message: 'Calling Symfony `UploadedFile::move()` directly bypasses Pinoox File management (`File::upload()`).',
    pinooxWay: 'Use `File::upload($file)->to("folder")->public()|private()->save()` (or `->diskOnly()->save()`).',
    docSlug: 'advanced/file-management',
  },
  {
    ruleId: 'PX-FILE-003',
    category: 'file-storage',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bFileModel::create\s*\(/,
    message: 'Manual `FileModel::create()` violates Pinoox File lifecycle & storage hooks.',
    pinooxWay: 'Let `File::upload(...)->save()` create and manage `FileModel` records automatically.',
    docSlug: 'advanced/file-management',
  },
  {
    ruleId: 'PX-FILE-004',
    category: 'file-storage',
    severity: 'warning',
    extensions: ['.php', '.twig'],
    regex: /['"`]\/storage\/(public|local|uploads)\//,
    message: 'Hardcoded `/storage/...` URL breaks when storage root, disk, subfolder, or CDN changes.',
    pinooxWay: 'Use `file_url($fileId)`, `file_thumb($fileId)`, `File::url($fileId)`, or Twig `{{ url().file(id) }}`.',
    docSlug: 'advanced/file-management',
    guard: (_line, _src, rel) => !rel.endsWith('filesystems.config.php') && !rel.endsWith('app.php'),
  },

  // --- OUTBOUND HTTP ---
  {
    ruleId: 'PX-OUTHTTP-001',
    category: 'outbound-http',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bcurl_(init|exec|setopt)\s*\(/,
    message: 'Raw PHP cURL bypasses Pinoox `Http` Portal (Symfony HttpClient).',
    pinooxWay: 'Use `Pinoox\\Portal\\Http::get/post/put/patch/delete/withOptions(...)`.',
    docSlug: 'advanced/http-client',
  },
  {
    ruleId: 'PX-OUTHTTP-002',
    category: 'outbound-http',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bGuzzleHttp\\Client\b/,
    message: 'Pinoox ships Symfony HttpClient via `Pinoox\\Portal\\Http` — do not depend on Guzzle.',
    pinooxWay: 'Replace `GuzzleHttp\\Client` with `Pinoox\\Portal\\Http::withOptions([...])->get/post(...)`.',
    docSlug: 'advanced/http-client',
  },
  {
    ruleId: 'PX-OUTHTTP-003',
    category: 'outbound-http',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\bfile_get_contents\s*\(\s*['"]https?:\/\//i,
    message: 'Using `file_get_contents("http...")` lacks timeouts, error handling, and Pinoox Http client integration.',
    pinooxWay: 'Use `Pinoox\\Portal\\Http::get($url, ["timeout" => 15])`.',
    docSlug: 'advanced/http-client',
  },

  // --- CONFIG / PATH / URL ---
  {
    ruleId: 'PX-URL-001',
    category: 'config-path-url',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bUrl::(get|app)\s*\(/,
    message: '`Url::get()` and `Url::app()` are invalid/deprecated in Pinoox 3.x.',
    pinooxWay: 'Use `url("path")`, `Url::link("path")`, or `Url::forApp("com_pkg")`.',
    docSlug: 'basic/url',
  },
  {
    ruleId: 'PX-CFG-001',
    category: 'config-path-url',
    severity: 'error',
    extensions: ['.php'],
    regex: /\b(?:require|require_once|include|include_once)\s+[^;\n]*\.config\.php['"]/,
    message: 'Directly requiring a `*.config.php` file bypasses Pinker overrides and Pinoox Config caching.',
    pinooxWay: 'Use `config("name.key", $default)` or `Pinoox\\Portal\\Config::name("name")->get("key")`.',
    docSlug: 'basic/config',
  },
  {
    ruleId: 'PX-PATH-001',
    category: 'config-path-url',
    severity: 'warning',
    extensions: ['.php'],
    regex: /dirname\s*\(\s*__DIR__(?:\s*,\s*\d+)?\s*\)\s*\.\s*['"]\/(?:storage|config|theme|lang|resources|database)/,
    message: 'Hardcoding `dirname(__DIR__) . "/..."` breaks portability between Single-App, Platform, and Sub-App modes.',
    pinooxWay: 'Use `path("storage/...")`, `Path::get("...")`, `config(...)`, or `Storage::disk(...)`.',
    docSlug: 'basic/path',
    guard: (_line, _src, rel) => !rel.includes('tests/') && !rel.endsWith('index.php') && !rel.endsWith('bootstrap.php'),
  },

  // --- DATABASE & ORM ---
  {
    ruleId: 'PX-DB-001',
    category: 'database-orm',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bnew\s+\\?PDO\s*\(|\bmysqli_(connect|query)\s*\(/,
    message: 'Raw PDO/mysqli bypasses Pinoox app database isolation, prefixes, and DevDB support.',
    pinooxWay: 'Use `Pinoox\\Component\\Database\\Model` (Eloquent) or `Pinoox\\Portal\\Database\\DB::table(...)`.',
    docSlug: 'database/getting-started',
  },
  {
    ruleId: 'PX-DB-002',
    category: 'database-orm',
    severity: 'error',
    extensions: ['.php'],
    regex: /\bextends\s+\\?Illuminate\\Database\\Eloquent\\Model\b|use\s+Illuminate\\Database\\Eloquent\\Model\s*;/,
    message: 'Extending `Illuminate\\Database\\Eloquent\\Model` directly loses Pinoox automatic app connection & table prefixing.',
    pinooxWay: 'Extend `Pinoox\\Component\\Database\\Model` instead.',
    docSlug: 'eloquent-orm/getting-started',
    guard: (_line, src) => !/use\s+Pinoox\\Component\\Database\\Model\b/.test(src),
  },

  // --- DATE & CALENDAR ---
  {
    ruleId: 'PX-DATE-001',
    category: 'date-calendar',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\bMorilog\\Jalali\\Jalalian\b|\bverta\s*\(/,
    message: 'Using `Morilog\\Jalali\\Jalalian` / `verta()` directly duplicates Pinoox built-in Date Portal.',
    pinooxWay: 'Use `Pinoox\\Portal\\Date` (`Date::display()`, `Date::jalali()`, `Date::parseJalali()`) or helpers `jalali()`, `jformat()`, `date_display()`.',
    docSlug: 'basic/date-and-calendar',
  },

  // --- MAIL ---
  {
    ruleId: 'PX-MAIL-001',
    category: 'architecture',
    severity: 'warning',
    extensions: ['.php'],
    regex: /(?<![>\w:])\bmail\s*\(\s*\$[^,]+,\s*[^,]+,/,
    message: 'Raw PHP `mail()` bypasses Pinoox Mail transport & configuration.',
    pinooxWay: 'Use Pinoox Mail component (`docs: advanced/mail`).',
    docSlug: 'advanced/mail',
  },

  // --- THEMES & FRONTEND ---
  {
    ruleId: 'PX-THEME-001',
    category: 'themes-frontend',
    severity: 'warning',
    extensions: ['.twig', '.html', '.css', '.scss', '.js', '.ts', '.vue', '.jsx', '.tsx'],
    regex: /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)\//i,
    message: 'External CDN asset detected in theme (breaks offline/local-first reliability and CSP).',
    pinooxWay: 'Bundle fonts and assets locally inside your theme (`src/assets/` or `assets/`) and load via `{{ assets(...) }}` or Vite imports.',
    docSlug: 'basic/frontend-vite',
  },
  {
    ruleId: 'PX-THEME-002',
    category: 'themes-frontend',
    severity: 'warning',
    extensions: ['.js', '.ts', '.mjs'],
    regex: /createWebHistory\s*\(\s*['"]\/(?:panel|admin|pay|sms)['"]\s*\)/,
    message: 'Hardcoded SPA router base path breaks when mounted in a subfolder or as a Pinoox Sub-App.',
    pinooxWay: 'Use `createWebHistory(window.__PINOOX__?.url?.MOUNT_PATH || window.__PINOOX__?.url?.BASE || "/")`.',
    docSlug: 'advanced/sub-app',
  },
  {
    ruleId: 'PX-THEME-003',
    category: 'themes-frontend',
    severity: 'warning',
    extensions: ['.js', '.ts', '.mjs'],
    regex: /@pinooxhq\/vite-plugin\/vue/,
    message: 'Importing `@pinooxhq/vite-plugin/vue` inside a non-Vue theme causes build errors.',
    pinooxWay: 'Only import `@pinooxhq/vite-plugin/vue` in Vue themes; use `@pinooxhq/vite-plugin` alone for React/Svelte/Vanilla.',
    docSlug: 'basic/vite-plugin',
    guard: (_line, fullSource) =>
      /@vitejs\/plugin-react|@sveltejs\/vite-plugin-svelte/.test(fullSource) && !/@vitejs\/plugin-vue/.test(fullSource),
  },
  {
    ruleId: 'PX-THEME-004',
    category: 'themes-frontend',
    severity: 'warning',
    extensions: ['.php'],
    regex: /['"]theme-extends['"]\s*=>/,
    message: '`theme-extends` in `app.php` is deprecated in Pinoox 3.x.',
    pinooxWay: 'Move theme inheritance to `theme/{name}/theme.php` using `\'extends\' => [\'parent\']`.',
    docSlug: 'basic/theme-manifest',
    guard: (_line, _src, rel) => rel.endsWith('app.php'),
  },

  // --- SUB-APP & MANIFEST ---
  {
    ruleId: 'PX-SUBAPP-001',
    category: 'sub-app',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\btheme_flow_aliases\s*\(/,
    message: '`theme_flow_aliases()` in a sub-app manifest can overwrite host `theme.*` aliases on older pincore (< 3.15).',
    pinooxWay: 'Rely on automatic `theme-contexts` alias registration (pincore >= 3.15) or declare non-colliding aliases.',
    docSlug: 'basic/theme-contexts',
    guard: (_line, fullSource, rel) =>
      rel.endsWith('app.php') && (/['"]subapp_only['"]\s*=>\s*true/.test(fullSource) || /['"]allowed_hosts['"]/.test(fullSource)),
  },
  {
    ruleId: 'PX-ARCH-001',
    category: 'architecture',
    severity: 'warning',
    extensions: ['.php'],
    regex: /\bnew\s+\\?Pinoox\\Component\\(Http\\Http|File\\Manager|Template\\View|Database\\DB)\s*\(/,
    message: 'Direct instantiation of a core Pinoox Component when a Portal or global helper exists.',
    pinooxWay: 'Use the corresponding `Pinoox\\Portal\\*` facade (`Http`, `File`, `View`, `DB`) or global helper.',
    docSlug: 'basic/portal',
  },
];

function isCommentLine(line: string, ext: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (ext === '.twig') return t.startsWith('{#');
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || (t.startsWith('#') && !t.startsWith('#['));
}

export function auditCodeSnippet(
  code: string,
  virtualFileName = 'snippet.php',
): { file: string; findings: AuditFinding[] } {
  const ext = path.extname(virtualFileName).toLowerCase() || '.php';
  const lines = code.split(/\r?\n/);
  const findings: AuditFinding[] = [];

  for (const rule of AUDIT_RULES) {
    if (!rule.extensions.includes(ext)) continue;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      if (isCommentLine(line, ext)) continue;

      // Inline suppression: // pinoox-ignore: PX-HTTP-001  or  // pinoox-ignore
      const prevLine = i > 0 ? lines[i - 1]! : '';
      if (
        line.includes(`pinoox-ignore: ${rule.ruleId}`) ||
        line.includes('pinoox-ignore-all') ||
        prevLine.includes(`pinoox-ignore: ${rule.ruleId}`)
      ) {
        continue;
      }

      if (rule.regex.test(line)) {
        if (rule.guard && !rule.guard(line, code, virtualFileName)) continue;
        findings.push({
          ruleId: rule.ruleId,
          category: rule.category,
          severity: rule.severity,
          file: virtualFileName.replace(/\\/g, '/'),
          line: i + 1,
          snippet: line.trim().slice(0, 160),
          message: rule.message,
          pinooxWay: rule.pinooxWay,
          docSlug: rule.docSlug,
        });
      }
    }
  }

  // Structural check for migration files missing down()
  if (
    ext === '.php' &&
    virtualFileName.replace(/\\/g, '/').includes('database/migrations/') &&
    /extends\s+MigrationBase/.test(code) &&
    !/function\s+down\s*\(/.test(code)
  ) {
    findings.push({
      ruleId: 'PX-DB-003',
      category: 'database-orm',
      severity: 'warning',
      file: virtualFileName.replace(/\\/g, '/'),
      line: 1,
      snippet: 'MigrationBase subclass without down()',
      message: 'Migration is missing a `down()` method, which breaks rollback/reset.',
      pinooxWay: 'Implement `public function down(): void` reversing every schema change made in `up()`.',
      docSlug: 'database/migrations',
    });
  }

  // Check leading slash in auth.client.endpoints inside app.php
  if (virtualFileName.replace(/\\/g, '/').endsWith('app.php')) {
    const parsed = parsePhpReturnArray(code);
    const checkEndpoints = (authObj: unknown, label: string) => {
      if (!authObj || typeof authObj !== 'object') return;
      const client = (authObj as Record<string, unknown>)['client'];
      if (!client || typeof client !== 'object') return;
      const endpoints = (client as Record<string, unknown>)['endpoints'];
      if (!endpoints || typeof endpoints !== 'object') return;
      for (const [epKey, epVal] of Object.entries(endpoints as Record<string, unknown>)) {
        if (typeof epVal === 'string' && epVal.startsWith('/')) {
          findings.push({
            ruleId: 'PX-ARCH-004',
            category: 'architecture',
            severity: 'warning',
            file: virtualFileName.replace(/\\/g, '/'),
            line: 1,
            snippet: `${label}.endpoints.${epKey} => '${epVal}'`,
            message: `Leading "/" in auth.client.endpoints.${epKey} ("${epVal}") can break relative URL joining.`,
            pinooxWay: `Remove the leading slash: '${epVal.replace(/^\/+/, '')}'.`,
            docSlug: 'advanced/transport',
          });
        }
      }
    };
    checkEndpoints(parsed['auth'], 'auth.client');
    const contexts = parsed['theme-contexts'];
    if (contexts && typeof contexts === 'object') {
      for (const [ctx, cfg] of Object.entries(contexts as Record<string, unknown>)) {
        if (cfg && typeof cfg === 'object') {
          checkEndpoints((cfg as Record<string, unknown>)['auth'], `theme-contexts.${ctx}.auth.client`);
        }
      }
    }
  }

  return { file: virtualFileName, findings };
}

function collectFilesToAudit(targetPath: string, includeTests = false): string[] {
  const exts = new Set(['.php', '.twig', '.js', '.ts', '.mjs', '.vue', '.jsx', '.tsx', '.css', '.scss']);
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];

  const out: string[] = [];
  const walk = (dir: string, depth = 0) => {
    if (depth > 8) return;
    const isPlatformMonorepoRoot =
      depth === 0 &&
      fs.existsSync(path.join(dir, 'pincore')) &&
      fs.existsSync(path.join(dir, 'apps')) &&
      fs.existsSync(path.join(dir, 'packages'));

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      if (!includeTests && (entry.name === 'tests' || entry.name === 'test')) continue;
      if (entry.name === 'pincore' && fs.existsSync(path.join(dir, entry.name, 'Portal'))) continue;
      if (isPlatformMonorepoRoot && entry.name === 'packages') continue;
      if (entry.name === 'launcher' && path.basename(dir) === 'platform') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (exts.has(path.extname(entry.name).toLowerCase())) {
        out.push(full);
      }
    }
  };
  walk(targetPath);
  return out;
}

export function auditPinooxPath(
  targetPath: string,
  options?: {
    project?: ProjectContext;
    minSeverity?: AuditSeverity;
    includeTests?: boolean;
    maxFindings?: number;
  },
): AuditReport {
  const absTarget = path.resolve(targetPath);
  const files = collectFilesToAudit(absTarget, options?.includeTests ?? false);
  const findings: AuditFinding[] = [];

  for (const file of files) {
    const rel = path.relative(absTarget, file).replace(/\\/g, '/') || path.basename(file);
    let content: string;
    try {
      const stat = fs.statSync(file);
      if (stat.size > 512 * 1024) continue; // skip huge minified bundles
      content = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const res = auditCodeSnippet(content, rel);
    findings.push(...res.findings);
  }

  // Project-level structural checks when scanning a Pinoox project/app directory
  if (options?.project && fs.statSync(absTarget).isDirectory()) {
    for (const app of options.project.apps) {
      if (!app.path.toLowerCase().startsWith(absTarget.toLowerCase()) && absTarget.toLowerCase() !== app.path.toLowerCase()) {
        continue;
      }
      const relApp = path.relative(absTarget, app.path).replace(/\\/g, '/') || '.';

      // Plural Controllers/ or Models/ folder check
      if (fs.existsSync(path.join(app.path, 'Controllers'))) {
        findings.push({
          ruleId: 'PX-ARCH-002',
          category: 'architecture',
          severity: 'error',
          file: `${relApp}/Controllers`,
          line: 1,
          snippet: 'Controllers/ directory',
          message: 'Pinoox uses singular `Controller/` folder, not plural `Controllers/`.',
          pinooxWay: 'Rename `Controllers/` to `Controller/` with namespace `App\\{package}\\Controller`.',
          docSlug: 'basic/controllers',
        });
      }
      if (fs.existsSync(path.join(app.path, 'Models'))) {
        findings.push({
          ruleId: 'PX-ARCH-003',
          category: 'architecture',
          severity: 'error',
          file: `${relApp}/Models`,
          line: 1,
          snippet: 'Models/ directory',
          message: 'Pinoox uses singular `Model/` folder, not plural `Models/`.',
          pinooxWay: 'Rename `Models/` to `Model/` with namespace `App\\{package}\\Model`.',
          docSlug: 'eloquent-orm/getting-started',
        });
      }
      // Legacy migrations/ directory check
      if (fs.existsSync(path.join(app.path, 'migrations'))) {
        findings.push({
          ruleId: 'PX-DB-004',
          category: 'database-orm',
          severity: 'error',
          file: `${relApp}/migrations`,
          line: 1,
          snippet: 'migrations/ directory',
          message: 'Legacy `migrations/` directory is ignored by Pinoox 3.x — only `database/migrations/` is scanned.',
          pinooxWay: 'Move migration files into `database/migrations/` with namespace `App\\{package}\\database\\migrations`.',
          docSlug: 'database/migrations',
        });
      }
    }

    // Theme structural checks (missing theme.php, Vite port collisions, Twig theme calling vite_tags)
    const fe = getFrontendInfo(options.project);
    for (const theme of fe.themes) {
      if (!theme.path.toLowerCase().startsWith(absTarget.toLowerCase())) continue;
      if (!theme.hasThemePhp) {
        findings.push({
          ruleId: 'PX-THEME-005',
          category: 'themes-frontend',
          severity: 'warning',
          file: `${theme.relativePath}/theme.php`,
          line: 1,
          snippet: `Theme "${theme.name}" missing theme.php`,
          message: `Theme "${theme.name}" has no \`theme.php\` manifest (required for Manager listing, inheritance, and .pinx theme packages).`,
          pinooxWay: 'Add `theme.php` with `name`, `package`, `version-name`, `version-code`, and optional `extends`.',
          docSlug: 'basic/theme-manifest',
        });
      }
      // Check if Twig-only theme (no vite.config) calls vite_tags() when app has another Vite theme
      const siblingHasVite = fe.themes.some((t) => t.package === theme.package && t.name !== theme.name && t.hasViteConfig);
      if (!theme.hasViteConfig && siblingHasVite && theme.hasTwigMain) {
        const mainTwig = fs.readFileSync(path.join(theme.path, 'main.twig'), 'utf8');
        if (/vite_tags\s*\(/.test(mainTwig)) {
          findings.push({
            ruleId: 'PX-THEME-006',
            category: 'themes-frontend',
            severity: 'error',
            file: `${theme.relativePath}/main.twig`,
            line: 1,
            snippet: 'vite_tags() called in non-Vite theme alongside a sibling Vite theme',
            message: 'Calling `vite_tags()` in a non-Vite theme can inject the sibling theme Vite dev server (port 5173 collision).',
            pinooxWay: 'Use `{{ assets("dist/main.css") }}` / `{{ assets("dist/main.js") }}` or configure an isolated `frontend.config.php` + unique `dev.port`.',
            docSlug: 'basic/theme-contexts',
          });
        }
      }
    }

    for (const col of fe.portCollisions) {
      findings.push({
        ruleId: 'PX-THEME-007',
        category: 'themes-frontend',
        severity: 'warning',
        file: 'theme/*/frontend.config.php',
        line: 1,
        snippet: `Port ${col.port} shared by: ${col.themes.join(', ')}`,
        message: `Vite dev port ${col.port} collision across themes: ${col.themes.join(', ')}.`,
        pinooxWay: 'Assign a unique `dev.port` (e.g. 5173, 5174, 5175) in each theme `frontend.config.php`.',
        docSlug: 'basic/frontend-vite',
      });
    }
  }

  const severityRank: Record<AuditSeverity, number> = { error: 3, warning: 2, info: 1 };
  const minRank = severityRank[options?.minSeverity ?? 'info'];
  const filtered = findings
    .filter((f) => severityRank[f.severity] >= minRank)
    .sort((a, b) => severityRank[b.severity] - severityRank[a.severity] || a.file.localeCompare(b.file) || a.line - b.line);

  const errors = filtered.filter((f) => f.severity === 'error').length;
  const warnings = filtered.filter((f) => f.severity === 'warning').length;
  const infos = filtered.filter((f) => f.severity === 'info').length;
  const score = Math.max(0, 100 - errors * 10 - warnings * 3 - infos);

  return {
    scannedRoot: absTarget,
    scannedFiles: files.length,
    summary: {
      errors,
      warnings,
      infos,
      score,
      passed: errors === 0,
    },
    findings: filtered.slice(0, options?.maxFindings ?? 120),
  };
}
