import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  DocEntry,
  DocsIndex,
  PincoreApiSnapshot,
  PincoreClassSymbol,
  PincoreHelperSymbol,
  PincorePortalSymbol,
} from '../types.js';
import { parseCoreClassFile, parseHelperFunctionsFile, parsePortalFile } from './php-parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');

function walkFiles(dir: string, filter?: (fullPath: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'vendor') continue;
      out.push(...walkFiles(full, filter));
    } else if (!filter || filter(full)) {
      out.push(full);
    }
  }
  return out;
}

export function buildDocsIndex(docsRoot: string, langs: Array<'en' | 'fa'> = ['en', 'fa']): DocsIndex {
  const docs: DocEntry[] = [];

  for (const lang of langs) {
    const langDir = path.join(docsRoot, lang);
    if (!fs.existsSync(langDir)) continue;

    const files = walkFiles(langDir, (p) => p.endsWith('.md'));
    for (const fullPath of files) {
      const rel = path.relative(langDir, fullPath).replace(/\\/g, '/');
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split(/\r?\n/);

      const titleLine = lines.find((l) => /^#\s+/.test(l));
      const title = titleLine ? titleLine.replace(/^#\s+/, '').trim() : rel.replace(/\.md$/, '');

      const headings = lines
        .filter((l) => /^#{2,3}\s+/.test(l))
        .map((l) => l.replace(/^#{2,3}\s+/, '').trim());

      const summaryLines = lines.filter(
        (l) =>
          l.trim().length > 0 &&
          !l.startsWith('#') &&
          !l.startsWith('[←') &&
          !l.startsWith('>') &&
          !l.startsWith('```') &&
          !l.startsWith('|'),
      );
      const summary = summaryLines.slice(0, 2).join(' ').slice(0, 280).trim();
      const parts = rel.split('/');
      const category = parts.length > 1 ? parts[0]! : 'index';

      docs.push({
        slug: rel.replace(/\.md$/, ''),
        lang,
        category,
        title,
        headings,
        summary,
        content,
        sourcePath: `${lang}/${rel}`,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    sourceRoot: 'pinoox/docs',
    docs,
  };
}

export function buildPincoreApiSnapshot(pincoreRoot: string): PincoreApiSnapshot {
  let pincoreVersion: string | null = null;
  const composerPath = path.join(pincoreRoot, 'composer.json');
  if (fs.existsSync(composerPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(composerPath, 'utf8')) as {
        version?: string;
        extra?: { 'branch-alias'?: Record<string, string> };
      };
      pincoreVersion = pkg.version ?? pkg.extra?.['branch-alias']?.['dev-master'] ?? '3.x';
    } catch {
      pincoreVersion = '3.x';
    }
  }

  // 1. Portals
  const portalDir = path.join(pincoreRoot, 'Portal');
  const portals: PincorePortalSymbol[] = [];
  for (const file of walkFiles(portalDir, (p) => p.endsWith('.php'))) {
    const rel = path.relative(pincoreRoot, file);
    const parsed = parsePortalFile(fs.readFileSync(file, 'utf8'), rel);
    if (parsed) portals.push(parsed);
  }
  portals.sort((a, b) => a.fqcn.localeCompare(b.fqcn));

  // 2. Global helpers
  const fnDir = path.join(pincoreRoot, 'functions');
  const helpers: PincoreHelperSymbol[] = [];
  for (const file of walkFiles(fnDir, (p) => p.endsWith('.php'))) {
    const fileName = path.basename(file);
    helpers.push(...parseHelperFunctionsFile(fs.readFileSync(file, 'utf8'), fileName));
  }
  helpers.sort((a, b) => a.name.localeCompare(b.name));

  // 3. Built-in Flows
  const flowDir = path.join(pincoreRoot, 'Flow');
  const flows: PincoreClassSymbol[] = [];
  for (const file of walkFiles(flowDir, (p) => p.endsWith('.php'))) {
    const rel = path.relative(pincoreRoot, file);
    const parsed = parseCoreClassFile(fs.readFileSync(file, 'utf8'), rel, 'flow');
    if (parsed) flows.push(parsed);
  }

  // 4. Core Models
  const modelDir = path.join(pincoreRoot, 'Model');
  const models: PincoreClassSymbol[] = [];
  for (const file of walkFiles(modelDir, (p) => p.endsWith('.php'))) {
    const rel = path.relative(pincoreRoot, file);
    const parsed = parseCoreClassFile(fs.readFileSync(file, 'utf8'), rel, 'model');
    if (parsed) models.push(parsed);
  }

  // 5. Key Core Classes developers extend/interact with directly
  const keyClassFiles: Array<{ rel: string; cat: PincoreClassSymbol['category'] }> = [
    { rel: 'Component/Kernel/Controller/Controller.php', cat: 'controller' },
    { rel: 'Component/Kernel/Controller/ApiController.php', cat: 'controller' },
    { rel: 'Component/Http/Request.php', cat: 'component' },
    { rel: 'Component/Http/Api/ApiResponse.php', cat: 'component' },
    { rel: 'Component/Http/Api/ApiResource.php', cat: 'component' },
    { rel: 'Component/File/UploadBuilder.php', cat: 'component' },
    { rel: 'Component/File/UploadResult.php', cat: 'component' },
    { rel: 'Component/Database/Model.php', cat: 'model' },
    { rel: 'Component/Migration/MigrationBase.php', cat: 'component' },
    { rel: 'Component/Flow/Flow.php', cat: 'flow' },
    { rel: 'Component/Event/Event.php', cat: 'component' },
    { rel: 'Component/AppEvent/AppRegister.php', cat: 'component' },
    { rel: 'Component/Router/SubAppRouteBuilder.php', cat: 'component' },
    { rel: 'Component/Template/Theme/ThemeManifest.php', cat: 'component' },
    { rel: 'Component/Template/Theme/ThemeStack.php', cat: 'component' },
    { rel: 'Component/Template/Theme/ThemeContext.php', cat: 'component' },
    { rel: 'Component/Package/Lifecycle/AppLifecycle.php', cat: 'component' },
    { rel: 'Component/Validation/FormRequest.php', cat: 'component' },
  ];

  const coreClasses: PincoreClassSymbol[] = [];
  for (const item of keyClassFiles) {
    const full = path.join(pincoreRoot, item.rel);
    if (!fs.existsSync(full)) continue;
    const parsed = parseCoreClassFile(fs.readFileSync(full, 'utf8'), item.rel, item.cat);
    if (parsed) coreClasses.push(parsed);
  }

  // 6. Stubs
  const stubDir = path.join(pincoreRoot, 'stubs');
  const stubs = walkFiles(stubDir)
    .map((f) => path.relative(stubDir, f).replace(/\\/g, '/'))
    .sort();

  // 7. Terminal commands
  const terminalDir = path.join(pincoreRoot, 'Terminal');
  const terminalCommands: string[] = [];
  for (const file of walkFiles(terminalDir, (p) => p.endsWith('Command.php'))) {
    const src = fs.readFileSync(file, 'utf8');
    const nameMatch = /\$defaultName\s*=\s*['"]([^'"]+)['"]|name:\s*['"]([^'"]+)['"]|->setName\(\s*['"]([^'"]+)['"]\s*\)/.exec(
      src,
    );
    const cmdName = nameMatch?.[1] ?? nameMatch?.[2] ?? nameMatch?.[3];
    if (cmdName) terminalCommands.push(cmdName);
  }
  terminalCommands.sort();

  return {
    generatedAt: new Date().toISOString(),
    pincoreVersion,
    portals,
    helpers,
    flows,
    models,
    coreClasses,
    stubs,
    terminalCommands,
  };
}

export function syncBundledKnowledge(options: { docsRoot?: string; pincoreRoot?: string; outDir?: string }): {
  docsCount: number;
  portalsCount: number;
  helpersCount: number;
  flowsCount: number;
  coreClassesCount: number;
} {
  const outDir = options.outDir ?? path.join(PACKAGE_ROOT, 'data');
  fs.mkdirSync(outDir, { recursive: true });

  let docsCount = 0;
  if (options.docsRoot && fs.existsSync(options.docsRoot)) {
    const docsIndex = buildDocsIndex(options.docsRoot, ['en', 'fa']);
    fs.writeFileSync(path.join(outDir, 'docs-index.json'), JSON.stringify(docsIndex, null, 2), 'utf8');
    docsCount = docsIndex.docs.length;
  }

  let portalsCount = 0;
  let helpersCount = 0;
  let flowsCount = 0;
  let coreClassesCount = 0;
  if (options.pincoreRoot && fs.existsSync(options.pincoreRoot)) {
    const apiSnapshot = buildPincoreApiSnapshot(options.pincoreRoot);
    fs.writeFileSync(path.join(outDir, 'pincore-api.json'), JSON.stringify(apiSnapshot, null, 2), 'utf8');
    portalsCount = apiSnapshot.portals.length;
    helpersCount = apiSnapshot.helpers.length;
    flowsCount = apiSnapshot.flows.length;
    coreClassesCount = apiSnapshot.coreClasses.length;
  }

  return { docsCount, portalsCount, helpersCount, flowsCount, coreClassesCount };
}

// Allow direct CLI execution via `tsx src/core/sync-knowledge.ts --docs <path> --core <path>`
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const docsArgIdx = process.argv.indexOf('--docs');
  const coreArgIdx = process.argv.indexOf('--core');
  const docsRoot = (docsArgIdx > -1 ? process.argv[docsArgIdx + 1] : undefined) ?? process.env['PINOOX_DOCS_PATH'];
  const pincoreRoot = (coreArgIdx > -1 ? process.argv[coreArgIdx + 1] : undefined) ?? process.env['PINOOX_CORE_PATH'];

  if (!docsRoot && !pincoreRoot) {
    console.error('Usage: tsx src/core/sync-knowledge.ts --docs <path/to/docs> --core <path/to/pincore>');
    process.exit(1);
  }

  const result = syncBundledKnowledge({ docsRoot, pincoreRoot });
  console.log('Synced Pinoox bundled knowledge:', JSON.stringify(result, null, 2));
}
