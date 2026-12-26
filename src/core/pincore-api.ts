import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  PincoreApiSnapshot,
  PincoreClassSymbol,
  PincoreHelperSymbol,
  PincorePortalSymbol,
} from '../types.js';
import { buildPincoreApiSnapshot } from './sync-knowledge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');

let bundledApiCache: PincoreApiSnapshot | null = null;
const liveApiCache = new Map<string, PincoreApiSnapshot>();

function loadBundledSnapshot(): PincoreApiSnapshot {
  if (bundledApiCache) return bundledApiCache;
  const apiPath = path.join(PACKAGE_ROOT, 'data', 'pincore-api.json');
  if (fs.existsSync(apiPath)) {
    bundledApiCache = JSON.parse(fs.readFileSync(apiPath, 'utf8')) as PincoreApiSnapshot;
    return bundledApiCache;
  }
  return {
    generatedAt: '',
    pincoreVersion: null,
    portals: [],
    helpers: [],
    flows: [],
    models: [],
    coreClasses: [],
    stubs: [],
    terminalCommands: [],
  };
}

export function getPincoreApi(pincoreRoot?: string | null): {
  snapshot: PincoreApiSnapshot;
  source: 'live-pincore' | 'bundled';
} {
  const candidate = pincoreRoot || process.env['PINOOX_CORE_PATH'] || null;
  if (candidate && fs.existsSync(candidate) && fs.existsSync(path.join(candidate, 'Portal'))) {
    const resolved = path.resolve(candidate);
    let cached = liveApiCache.get(resolved);
    if (!cached) {
      cached = buildPincoreApiSnapshot(resolved);
      liveApiCache.set(resolved, cached);
    }
    return { snapshot: cached, source: 'live-pincore' };
  }
  return { snapshot: loadBundledSnapshot(), source: 'bundled' };
}

export interface ApiInspectResult {
  source: 'live-pincore' | 'bundled';
  pincoreVersion: string | null;
  portals: PincorePortalSymbol[];
  helpers: PincoreHelperSymbol[];
  flows: PincoreClassSymbol[];
  models: PincoreClassSymbol[];
  coreClasses: PincoreClassSymbol[];
}

export function inspectPincoreApi(options: {
  query?: string;
  kind?: 'all' | 'portal' | 'helper' | 'flow' | 'model' | 'class';
  pincoreRoot?: string | null;
  limit?: number;
}): ApiInspectResult {
  const { snapshot, source } = getPincoreApi(options.pincoreRoot);
  const kind = options.kind ?? 'all';
  const q = (options.query ?? '').toLowerCase().trim();
  const limit = Math.min(Math.max(options.limit ?? 15, 1), 100);

  const matchPortal = (p: PincorePortalSymbol) =>
    !q ||
    p.name.toLowerCase().includes(q) ||
    p.fqcn.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    p.methods.some((m) => m.name.toLowerCase().includes(q) || m.signature.toLowerCase().includes(q));

  const matchHelper = (h: PincoreHelperSymbol) =>
    !q ||
    h.name.toLowerCase().includes(q) ||
    h.file.toLowerCase().includes(q) ||
    h.signature.toLowerCase().includes(q) ||
    h.description.toLowerCase().includes(q);

  const matchClass = (c: PincoreClassSymbol) =>
    !q ||
    c.name.toLowerCase().includes(q) ||
    c.fqcn.toLowerCase().includes(q) ||
    c.description.toLowerCase().includes(q) ||
    c.methods.some((m) => m.name.toLowerCase().includes(q));

  // If a query matches an exact Portal name (e.g. "File", "Http", "Date"), prioritize exact matches first
  const sortExact = <T extends { name: string }>(arr: T[]): T[] => {
    if (!q) return arr;
    return [...arr].sort((a, b) => {
      const aExact = a.name.toLowerCase() === q ? 0 : a.name.toLowerCase().startsWith(q) ? 1 : 2;
      const bExact = b.name.toLowerCase() === q ? 0 : b.name.toLowerCase().startsWith(q) ? 1 : 2;
      return aExact - bExact || a.name.localeCompare(b.name);
    });
  };

  return {
    source,
    pincoreVersion: snapshot.pincoreVersion,
    portals: kind === 'all' || kind === 'portal' ? sortExact(snapshot.portals.filter(matchPortal)).slice(0, limit) : [],
    helpers: kind === 'all' || kind === 'helper' ? sortExact(snapshot.helpers.filter(matchHelper)).slice(0, limit) : [],
    flows: kind === 'all' || kind === 'flow' ? sortExact(snapshot.flows.filter(matchClass)).slice(0, limit) : [],
    models: kind === 'all' || kind === 'model' ? sortExact(snapshot.models.filter(matchClass)).slice(0, limit) : [],
    coreClasses:
      kind === 'all' || kind === 'class' ? sortExact(snapshot.coreClasses.filter(matchClass)).slice(0, limit) : [],
  };
}
