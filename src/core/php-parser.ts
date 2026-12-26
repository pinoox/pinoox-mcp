import type {
  MigrationColumnInfo,
  MigrationTableInfo,
  ModelInfo,
  PincoreClassSymbol,
  PincoreHelperSymbol,
  PincoreMethodSignature,
  PincorePortalSymbol,
  RouteEntry,
} from '../types.js';

/**
 * Strip single-line and multi-line comments while preserving line count where helpful,
 * or strip cleanly for parsing PHP literals.
 */
export function stripPhpComments(source: string): string {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;

  while (i < source.length) {
    const ch = source[i]!;
    const next = source[i + 1] ?? '';

    if (inSingle) {
      out += ch;
      if (ch === '\\' && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (ch === '\\' && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '"') {
      inDouble = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }

    if (ch === '#' && next !== '[') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Lightweight, fault-tolerant PHP `return [...]` array parser.
 * Understands nested arrays, strings, numbers, booleans, null, `ClassName::class`,
 * `env('KEY', 'default')`, and falls back to raw expression strings for complex PHP expressions.
 */
export function parsePhpReturnArray(source: string): Record<string, unknown> {
  const cleaned = stripPhpComments(source);
  const returnMatch = /\breturn\s*\[/g;
  let lastIndex = -1;
  let m: RegExpExecArray | null;
  while ((m = returnMatch.exec(cleaned)) !== null) {
    lastIndex = m.index + m[0].length - 1;
  }
  if (lastIndex < 0) return {};

  const parsed = parseBracketValue(cleaned, lastIndex);
  if (parsed && typeof parsed.value === 'object' && parsed.value !== null && !Array.isArray(parsed.value)) {
    return parsed.value as Record<string, unknown>;
  }
  return {};
}

interface ParseResult {
  value: unknown;
  nextIndex: number;
}

function skipWs(src: string, idx: number): number {
  while (idx < src.length && /\s/.test(src[idx]!)) idx++;
  return idx;
}

function readPhpString(src: string, idx: number): ParseResult {
  const quote = src[idx]!;
  let i = idx + 1;
  let val = '';
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '\\' && i + 1 < src.length) {
      val += src[i + 1]!;
      i += 2;
      continue;
    }
    if (ch === quote) {
      return { value: val, nextIndex: i + 1 };
    }
    val += ch;
    i++;
  }
  return { value: val, nextIndex: i };
}

function readBalanced(src: string, idx: number, openCh: string, closeCh: string): ParseResult {
  let depth = 0;
  let i = idx;
  let inSingle = false;
  let inDouble = false;

  while (i < src.length) {
    const ch = src[i]!;
    if (inSingle) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) {
        return { value: src.slice(idx, i + 1), nextIndex: i + 1 };
      }
    }
    i++;
  }
  return { value: src.slice(idx), nextIndex: src.length };
}

function readExpressionUntilDelimiter(src: string, idx: number): ParseResult {
  let i = idx;
  let parenDepth = 0;
  let braceDepth = 0;
  let bracketDepth = 0;
  let inSingle = false;
  let inDouble = false;

  while (i < src.length) {
    const ch = src[i]!;
    const next = src[i + 1] ?? '';

    if (inSingle) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      i++;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      i++;
      continue;
    }

    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') {
      if (bracketDepth === 0 && parenDepth === 0 && braceDepth === 0) break;
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (ch === ',' && parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
      break;
    } else if (ch === '=' && next === '>' && parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
      break;
    }
    i++;
  }

  const raw = src.slice(idx, i).trim();
  return { value: interpretScalarExpression(raw), nextIndex: i };
}

function interpretScalarExpression(raw: string): unknown {
  if (raw === 'true' || raw === 'TRUE') return true;
  if (raw === 'false' || raw === 'FALSE') return false;
  if (raw === 'null' || raw === 'NULL') return null;
  if (/^-?\d+$/.test(raw)) return Number.parseInt(raw, 10);
  if (/^-?\d+\.\d+$/.test(raw)) return Number.parseFloat(raw);

  // env('KEY', 'default') -> return default value if literal
  const envMatch = /^_?env\(\s*['"]([^'"]+)['"]\s*(?:,\s*(.+))?\)$/.exec(raw);
  if (envMatch) {
    const def = envMatch[2]?.trim();
    if (def) {
      if ((def.startsWith("'") && def.endsWith("'")) || (def.startsWith('"') && def.endsWith('"'))) {
        return def.slice(1, -1);
      }
      if (def === 'true') return true;
      if (def === 'false') return false;
      if (def === 'null') return null;
      if (/^-?\d+$/.test(def)) return Number.parseInt(def, 10);
    }
    return `env(${envMatch[1]})`;
  }

  // ClassName::class -> clean class string
  if (raw.endsWith('::class')) {
    return raw.slice(0, -7).replace(/^\\/, '');
  }

  return raw;
}

function parseValue(src: string, idx: number): ParseResult {
  const i = skipWs(src, idx);
  if (i >= src.length) return { value: undefined, nextIndex: i };

  const ch = src[i]!;
  if (ch === '[') {
    return parseBracketValue(src, i);
  }
  if (ch === "'" || ch === '"') {
    const str = readPhpString(src, i);
    const after = skipWs(src, str.nextIndex);
    // Check if it's part of a concatenation expression like `'foo' . 'bar'`
    if (src[after] === '.') {
      return readExpressionUntilDelimiter(src, i);
    }
    return str;
  }
  if (src.slice(i, i + 6).toLowerCase() === 'array(') {
    const bal = readBalanced(src, i + 5, '(', ')');
    const inner = '[' + String(bal.value).slice(1, -1) + ']';
    return { value: parseBracketValue(inner, 0).value, nextIndex: bal.nextIndex };
  }
  return readExpressionUntilDelimiter(src, i);
}

function parseBracketValue(src: string, startIdx: number): ParseResult {
  let i = startIdx + 1;
  const entries: Array<{ key?: string; value: unknown }> = [];
  let isAssoc = false;

  while (i < src.length) {
    i = skipWs(src, i);
    if (i >= src.length) break;
    if (src[i] === ']') {
      i++;
      break;
    }
    if (src[i] === ',') {
      i++;
      continue;
    }

    const first = parseValue(src, i);
    i = skipWs(src, first.nextIndex);

    if (src[i] === '=' && src[i + 1] === '>') {
      isAssoc = true;
      i += 2;
      const val = parseValue(src, i);
      entries.push({ key: String(first.value ?? ''), value: val.value });
      i = skipWs(src, val.nextIndex);
    } else {
      entries.push({ value: first.value });
    }

    if (src[i] === ',') i++;
  }

  if (isAssoc) {
    const obj: Record<string, unknown> = {};
    let autoIdx = 0;
    for (const entry of entries) {
      const k = entry.key !== undefined ? entry.key : String(autoIdx++);
      obj[k] = entry.value;
    }
    return { value: obj, nextIndex: i };
  }

  return { value: entries.map((e) => e.value), nextIndex: i };
}

/**
 * Extract docblock text immediately preceding a position in PHP source.
 */
function extractPrecedingDocblock(source: string, targetOffset: number): string {
  const before = source.slice(0, targetOffset).trimEnd();
  if (!before.endsWith('*/')) return '';
  const start = before.lastIndexOf('/**');
  if (start < 0) return '';
  return before.slice(start, before.length);
}

function cleanDocblockDescription(docblock: string): string {
  if (!docblock) return '';
  const lines = docblock
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*\*\s?/, '').trim())
    .filter((l) => l.length > 0 && !l.startsWith('@') && !l.startsWith('***') && !l.startsWith('*  *'));
  return lines.slice(0, 4).join(' ').trim();
}

/**
 * Parse a Pinoox Portal PHP file (`pincore/Portal/**\/*.php`).
 */
export function parsePortalFile(source: string, relativePath: string): PincorePortalSymbol | null {
  const nsMatch = /^\s*namespace\s+([^;]+);/m.exec(source);
  const classMatch = /^\s*(?:abstract\s+|final\s+)?class\s+(\w+)/m.exec(source);
  if (!classMatch) return null;

  const namespace = nsMatch?.[1]?.trim() ?? 'Pinoox\\Portal';
  const name = classMatch[1]!;
  const fqcn = `${namespace}\\${name}`;
  const docblock = extractPrecedingDocblock(source, classMatch.index);
  const description = cleanDocblockDescription(docblock);
  const seeMatch = /@see\s+([^\s*]+)/.exec(docblock);
  const seeTarget = seeMatch?.[1]?.trim() ?? null;

  const methods: PincoreMethodSignature[] = [];
  const seen = new Set<string>();

  // 1. Parse @method static ... lines from class docblock
  const methodTagRegex = /@method\s+(?:static\s+)?([^\s(]+(?:\|[^\s(]+)*)?\s*([a-zA-Z_]\w*)\s*\(([^)]*)\)(.*)?/g;
  let m: RegExpExecArray | null;
  while ((m = methodTagRegex.exec(docblock)) !== null) {
    const returnType = (m[1] ?? 'mixed').trim();
    const methodName = m[2]!;
    const params = (m[3] ?? '').trim();
    const trailing = (m[4] ?? '').replace(/^\s*[-–—]\s*/, '').trim();
    if (methodName === '___' || methodName.startsWith('__')) continue;
    if (seen.has(methodName)) continue;
    seen.add(methodName);
    methods.push({
      name: methodName,
      signature: `${name}::${methodName}(${params}): ${returnType}`,
      returnType,
      source: 'phpdoc',
      description: trailing || undefined,
    });
  }

  // 2. Parse explicit `public static function ...` declarations
  const fnRegex = /public\s+static\s+function\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*(?::\s*([^\s{;]+))?/g;
  while ((m = fnRegex.exec(source)) !== null) {
    const methodName = m[1]!;
    if (methodName.startsWith('__')) continue;
    if (seen.has(methodName)) continue;
    seen.add(methodName);
    const params = (m[2] ?? '').replace(/\s+/g, ' ').trim();
    const returnType = (m[3] ?? 'mixed').trim();
    const fnDoc = extractPrecedingDocblock(source, m.index);
    methods.push({
      name: methodName,
      signature: `${name}::${methodName}(${params}): ${returnType}`,
      returnType,
      source: 'method',
      description: cleanDocblockDescription(fnDoc) || undefined,
    });
  }

  return {
    name,
    fqcn,
    relativePath: relativePath.replace(/\\/g, '/'),
    description,
    seeTarget,
    methods,
  };
}

/**
 * Parse global helper functions from `pincore/functions/*.php`.
 */
export function parseHelperFunctionsFile(source: string, fileName: string): PincoreHelperSymbol[] {
  const results: PincoreHelperSymbol[] = [];
  const fnRegex = /^\s*function\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*(?::\s*([^\s{;]+))?/gm;
  let m: RegExpExecArray | null;
  while ((m = fnRegex.exec(source)) !== null) {
    const name = m[1]!;
    const params = (m[2] ?? '').replace(/\s+/g, ' ').trim();
    const returnType = (m[3] ?? 'mixed').trim();
    const doc = extractPrecedingDocblock(source, m.index);
    results.push({
      name,
      file: fileName,
      signature: `${name}(${params}): ${returnType}`,
      returnType,
      description: cleanDocblockDescription(doc),
    });
  }
  return results;
}

/**
 * Parse a core PHP class (Flow, Model, ApiController, Request, UploadBuilder, AppRegister).
 */
export function parseCoreClassFile(
  source: string,
  relativePath: string,
  category: PincoreClassSymbol['category'],
): PincoreClassSymbol | null {
  const nsMatch = /^\s*namespace\s+([^;]+);/m.exec(source);
  const classMatch = /^\s*(?:abstract\s+|final\s+)?class\s+(\w+)(?:\s+extends\s+([^\s{]+))?/m.exec(source);
  if (!classMatch) return null;

  const namespace = nsMatch?.[1]?.trim() ?? 'Pinoox';
  const name = classMatch[1]!;
  const extendsClass = classMatch[2]?.trim() ?? null;
  const doc = extractPrecedingDocblock(source, classMatch.index);

  const methods: PincoreMethodSignature[] = [];
  const fnRegex = /(public|protected)\s+(static\s+)?function\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*(?::\s*([^\s{;]+))?/g;
  let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = fnRegex.exec(source)) !== null) {
    const vis = m[1]!;
    const isStatic = Boolean(m[2]);
    const methodName = m[3]!;
    if (methodName.startsWith('__') && methodName !== '__construct') continue;
    if (seen.has(methodName)) continue;
    seen.add(methodName);
    const params = (m[4] ?? '').replace(/\s+/g, ' ').trim();
    const returnType = (m[5] ?? 'mixed').trim();
    const fnDoc = extractPrecedingDocblock(source, m.index);
    methods.push({
      name: methodName,
      signature: `${vis}${isStatic ? ' static' : ''} ${methodName}(${params}): ${returnType}`,
      returnType,
      source: 'method',
      description: cleanDocblockDescription(fnDoc) || undefined,
    });
  }

  return {
    name,
    fqcn: `${namespace}\\${name}`,
    category,
    relativePath: relativePath.replace(/\\/g, '/'),
    extendsClass,
    description: cleanDocblockDescription(doc),
    methods,
  };
}

/**
 * Parse an app's Model PHP file (`Model/*.php`).
 */
export function parseModelFile(source: string, pkg: string, relativeFile: string): ModelInfo | null {
  const nsMatch = /^\s*namespace\s+([^;]+);/m.exec(source);
  const classMatch = /^\s*(?:abstract\s+|final\s+)?class\s+(\w+)(?:\s+extends\s+([^\s{]+))?/m.exec(source);
  if (!classMatch) return null;

  const namespace = nsMatch?.[1]?.trim() ?? `App\\${pkg}\\Model`;
  const className = classMatch[1]!;
  const extendsClass = classMatch[2]?.trim() ?? null;

  const usesPinooxBaseModel =
    /use\s+Pinoox\\Component\\Database\\Model\b/.test(source) ||
    /extends\s+\\?Pinoox\\Component\\Database\\Model\b/.test(source) ||
    /extends\s+\\?Pinoox\\Model\\/.test(source) ||
    (extendsClass !== null && !/Illuminate\\Database\\Eloquent\\Model/.test(source) && extendsClass.endsWith('Model'));

  const tableMatch = /protected\s+\$table\s*=\s*([^;]+);/.exec(source);
  const pkMatch = /protected\s+\$primaryKey\s*=\s*['"]([^'"]+)['"]/.exec(source);
  const pkgPropMatch = /protected\s+\??string\s+\$package\s*=\s*['"]([^'"]+)['"]/.exec(source);

  const fillable: string[] = [];
  const fillableMatch = /protected\s+\$fillable\s*=\s*\[([\s\S]*?)\];/.exec(source);
  if (fillableMatch?.[1]) {
    const itemRe = /['"]([^'"]+)['"]/g;
    let im: RegExpExecArray | null;
    while ((im = itemRe.exec(fillableMatch[1])) !== null) {
      fillable.push(im[1]!);
    }
  }

  const casts: Record<string, string> = {};
  const castsMatch = /protected\s+\$casts\s*=\s*\[([\s\S]*?)\];/.exec(source);
  if (castsMatch?.[1]) {
    const pairRe = /['"]([^'"]+)['"]\s*=>\s*['"]?([^,'"\s\]]+)['"]?/g;
    let pm: RegExpExecArray | null;
    while ((pm = pairRe.exec(castsMatch[1])) !== null) {
      casts[pm[1]!] = pm[2]!;
    }
  }

  const relations: Array<{ name: string; type: string; target?: string }> = [];
  const relFnRe = /public\s+function\s+(\w+)\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\s*\}/g;
  let rm: RegExpExecArray | null;
  while ((rm = relFnRe.exec(source)) !== null) {
    const fnName = rm[1]!;
    const body = rm[2]!;
    const callMatch = /\$this->(hasOne|hasMany|belongsTo|belongsToMany|morphTo|morphMany|morphOne|hasManyThrough|hasOneThrough)\s*\(\s*([^,)]+)/.exec(body);
    if (callMatch) {
      relations.push({
        name: fnName,
        type: callMatch[1]!,
        target: callMatch[2]?.trim().replace(/::class$/, ''),
      });
    }
  }

  const constants: Record<string, string> = {};
  const constRe = /public\s+const\s+([A-Z0-9_]+)\s*=\s*['"]([^'"]+)['"]/g;
  let cm: RegExpExecArray | null;
  while ((cm = constRe.exec(source)) !== null) {
    constants[cm[1]!] = cm[2]!;
  }

  const isTableConstantsClass =
    (className === 'Table' || className === 'Tables') && Object.keys(constants).length > 0 && !extendsClass;

  return {
    package: pkg,
    className,
    fqcn: `${namespace}\\${className}`,
    file: relativeFile.replace(/\\/g, '/'),
    extendsClass,
    usesPinooxBaseModel,
    table: tableMatch?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? null,
    primaryKey: pkMatch?.[1] ?? null,
    explicitPackage: pkgPropMatch?.[1] ?? null,
    fillable,
    casts,
    relations,
    isTableConstantsClass,
    constants: Object.keys(constants).length > 0 ? constants : undefined,
  };
}

/**
 * Parse routes from a Pinoox route file (`routes/**\/*.php` or `boot.php`).
 */
export function parseRouteFile(source: string, pkg: string, relativeFile: string): RouteEntry[] {
  const entries: RouteEntry[] = [];
  const lines = source.split(/\r?\n/);

  const lineOf = (offset: number): number => {
    let ln = 1;
    for (let i = 0; i < offset && i < source.length; i++) {
      if (source[i] === '\n') ln++;
    }
    return ln;
  };

  // 1. Function / Route:: verb calls:
  //    - get('/path', [Ctrl::class, 'index'])
  //    - get('/path')->action([Ctrl::class, 'index'])->name('home')
  //    - Route::post('/path', '@action')
  const verbRe =
    /(?:Route::|\b)(get|post|put|patch|delete|query|options|head|purge|trace|connect|any)\s*\(\s*(?:path:\s*)?['"]([^'"]*)['"]\s*(?:,\s*(?:action:\s*)?([^;)\n]+(?:\[[^\]]*\])?))?\)/gi;
  let m: RegExpExecArray | null;
  while ((m = verbRe.exec(source)) !== null) {
    const lineNum = lineOf(m.index);
    const snippet = lines.slice(lineNum - 1, Math.min(lines.length, lineNum + 4)).join(' ');
    const nameMatch = /->(?:name|named)\(\s*['"]([^'"]+)['"]\s*\)/.exec(snippet);
    const permMatch = /->permission\(\s*['"]([^'"]+)['"]\s*\)/.exec(snippet);
    const flowsMatch = /->flows?\(\s*\[([^\]]*)\]/.exec(snippet);
    const chainedActionMatch = /->action(?:Name)?\(\s*([^)]+)\)/.exec(snippet);
    const resolvedAction = (m[3] ?? chainedActionMatch?.[1] ?? '').trim().replace(/,\s*$/, '') || undefined;
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineNum,
      kind: 'route',
      method: m[1]!.toUpperCase(),
      path: m[2]!,
      action: resolvedAction,
      name: nameMatch?.[1],
      permission: permMatch?.[1],
      flows: flowsMatch?.[1]
        ? [...flowsMatch[1].matchAll(/['"]([^'"]+)['"]|([A-Za-z0-9_\\]+::class)/g)].map((x) => (x[1] ?? x[2])!)
        : undefined,
    });
  }

  // 2. Named actions: action('home', [MainController::class, 'index'])
  const actionRe = /\baction\s*\(\s*['"]([^'"]+)['"]\s*,\s*([^;)]+)\)/g;
  while ((m = actionRe.exec(source)) !== null) {
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineOf(m.index),
      kind: 'action',
      name: m[1]!,
      action: m[2]!.trim(),
    });
  }

  // 3. collection(...) calls (path / context / routes / flows)
  const collRe = /\bcollection\s*\(([\s\S]*?)\);/g;
  while ((m = collRe.exec(source)) !== null) {
    const body = m[1]!;
    const pathM = /path:\s*['"]([^'"]+)['"]/.exec(body);
    const ctxM = /context:\s*['"]([^'"]+)['"]/.exec(body);
    const routesM = /routes:\s*([^,\n)]+)/.exec(body);
    const flowsM = /flows:\s*\[([^\]]*)\]/.exec(body);
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineOf(m.index),
      kind: 'collection',
      path: pathM?.[1],
      context: ctxM?.[1],
      action: routesM?.[1]?.trim(),
      flows: flowsM?.[1]
        ? [...flowsM[1].matchAll(/['"]([^'"]+)['"]|([A-Za-z0-9_\\]+::class)/g)].map((x) => (x[1] ?? x[2])!)
        : undefined,
    });
  }

  // 4. subApp(...) / Route::subApp(...) / mountApp(...)
  const subAppRe = /(?:Route::|\b)(?:subApp|mountApp)\s*\(\s*([^,)]+)\s*,\s*([^,)]+)/g;
  while ((m = subAppRe.exec(source)) !== null) {
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineOf(m.index),
      kind: 'subApp',
      path: m[1]!.trim().replace(/^['"]|['"]$/g, ''),
      targetPackage: m[2]!.trim().replace(/^['"]|['"]$/g, ''),
    });
  }

  // 5. fallback(...)
  const fbRe = /(?:Route::|\b)fallback\s*\(/g;
  while ((m = fbRe.exec(source)) !== null) {
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineOf(m.index),
      kind: 'fallback',
      path: '*',
    });
  }

  // 6. Array-style API route definitions: ['method' => 'GET', 'uri' => '/foo', 'action' => ...]
  const apiArrRe = /\[\s*['"]method['"]\s*=>\s*['"]([^'"]+)['"][\s\S]*?['"](?:uri|path)['"]\s*=>\s*['"]([^'"]+)['"][\s\S]*?\]/g;
  while ((m = apiArrRe.exec(source)) !== null) {
    const block = m[0];
    const nameM = /['"]name['"]\s*=>\s*['"]([^'"]+)['"]/.exec(block);
    const permM = /['"]permission['"]\s*=>\s*['"]([^'"]+)['"]/.exec(block);
    const actionM = /['"]action['"]\s*=>\s*([^\n,]+)/.exec(block);
    entries.push({
      package: pkg,
      file: relativeFile.replace(/\\/g, '/'),
      line: lineOf(m.index),
      kind: 'api',
      method: m[1]!.toUpperCase(),
      path: m[2]!,
      action: actionM?.[1]?.trim(),
      name: nameM?.[1],
      permission: permM?.[1],
    });
  }

  return entries;
}

/**
 * Parse a Pinoox migration PHP file (`database/migrations/*.php`).
 */
export function parseMigrationFile(source: string, pkg: string, relativeFile: string): MigrationTableInfo[] {
  const results: MigrationTableInfo[] = [];
  const hasDown = /function\s+down\s*\(/.test(source);

  const opRe = /\$this->schema->(create|table|dropIfExists|drop)\s*\(\s*([^,)]+)/g;
  let m: RegExpExecArray | null;
  while ((m = opRe.exec(source)) !== null) {
    const opRaw = m[1]!;
    const tableExpr = m[2]!.trim();
    const tableName = tableExpr
      .replace(/^\$this->table\(\s*['"]([^'"]+)['"][^)]*\)$/, '$1')
      .replace(/^['"]|['"]$/g, '');

    const operation: MigrationTableInfo['operation'] =
      opRaw === 'create' ? 'create' : opRaw === 'table' ? 'alter' : 'drop';

    const columns: MigrationColumnInfo[] = [];
    const foreignKeys: string[] = [];

    if (operation === 'create' || operation === 'alter') {
      const braceStart = source.indexOf('{', m.index);
      if (braceStart > -1) {
        const block = readBalanced(source, braceStart, '{', '}').value as string;
        const colRe = /\$table->(\w+)\s*\(([^)]*)\)([^;]*);/g;
        let cm: RegExpExecArray | null;
        while ((cm = colRe.exec(block)) !== null) {
          const colType = cm[1]!;
          const args = cm[2]!.trim();
          const chain = cm[3]!.trim();

          if (colType === 'foreign') {
            foreignKeys.push(`foreign(${args})${chain}`);
            continue;
          }
          if (['index', 'unique', 'primary', 'dropColumn', 'dropUnique', 'dropIndex'].includes(colType)) {
            continue;
          }
          if (colType === 'id' || colType === 'timestamps' || colType === 'softDeletes') {
            columns.push({
              name: args ? args.replace(/['"]/g, '').split(',')[0]!.trim() : colType,
              type: colType,
              modifiers: [],
            });
            continue;
          }

          const colNameMatch = /^['"]([^'"]+)['"]/.exec(args);
          const colName = colNameMatch?.[1] ?? args;
          const modifiers = [...chain.matchAll(/->(\w+)\s*\(([^)]*)\)/g)].map((mm) =>
            mm[2] ? `${mm[1]}(${mm[2]})` : mm[1]!,
          );
          columns.push({ name: colName, type: colType, modifiers });
        }
      }
    }

    results.push({
      package: pkg,
      table: tableName,
      operation,
      file: relativeFile.replace(/\\/g, '/'),
      columns,
      foreignKeys,
      hasDown,
    });
  }

  return results;
}
