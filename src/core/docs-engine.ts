import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DocEntry, DocsIndex } from '../types.js';
import { buildDocsIndex } from './sync-knowledge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..', '..');

let bundledDocsCache: DocsIndex | null = null;
const liveDocsCache = new Map<string, DocsIndex>();

function loadBundledDocs(): DocsIndex {
  if (bundledDocsCache) return bundledDocsCache;
  const indexPath = path.join(PACKAGE_ROOT, 'data', 'docs-index.json');
  if (fs.existsSync(indexPath)) {
    bundledDocsCache = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as DocsIndex;
    return bundledDocsCache;
  }
  return { generatedAt: '', sourceRoot: '', docs: [] };
}

export function getDocsIndex(localDocsRoot?: string | null): { index: DocsIndex; source: 'local' | 'bundled' } {
  const envDocs = process.env['PINOOX_DOCS_PATH'];
  const candidate = localDocsRoot || envDocs || null;

  if (candidate && fs.existsSync(candidate)) {
    const resolved = path.resolve(candidate);
    let cached = liveDocsCache.get(resolved);
    if (!cached) {
      cached = buildDocsIndex(resolved, ['en', 'fa']);
      liveDocsCache.set(resolved, cached);
    }
    if (cached.docs.length > 0) {
      return { index: cached, source: 'local' };
    }
  }

  return { index: loadBundledDocs(), source: 'bundled' };
}

export interface DocSearchResult {
  slug: string;
  lang: 'en' | 'fa';
  category: string;
  title: string;
  summary: string;
  matchedHeadings: string[];
  excerpt: string;
  score: number;
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_./-]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function searchPinooxDocs(
  query: string,
  options?: { lang?: 'en' | 'fa' | 'all'; category?: string; limit?: number; localDocsRoot?: string | null },
): { source: 'local' | 'bundled'; totalDocs: number; results: DocSearchResult[] } {
  const { index, source } = getDocsIndex(options?.localDocsRoot);
  const lang = options?.lang ?? 'en';
  const limit = Math.min(Math.max(options?.limit ?? 8, 1), 25);
  const tokens = tokenize(query);
  const normalizedQuery = query.toLowerCase().trim();

  const candidates = index.docs.filter((d) => {
    if (lang !== 'all' && d.lang !== lang) return false;
    if (options?.category && d.category !== options.category) return false;
    return true;
  });

  if (tokens.length === 0) {
    return {
      source,
      totalDocs: candidates.length,
      results: candidates.slice(0, limit).map((d) => ({
        slug: d.slug,
        lang: d.lang,
        category: d.category,
        title: d.title,
        summary: d.summary,
        matchedHeadings: d.headings.slice(0, 5),
        excerpt: d.summary,
        score: 1,
      })),
    };
  }

  const scored: DocSearchResult[] = [];

  for (const doc of candidates) {
    const titleLower = doc.title.toLowerCase();
    const slugLower = doc.slug.toLowerCase();
    const contentLower = doc.content.toLowerCase();
    let score = 0;

    if (titleLower === normalizedQuery || slugLower === normalizedQuery) score += 60;
    else if (titleLower.includes(normalizedQuery)) score += 30;
    else if (slugLower.includes(normalizedQuery)) score += 25;

    const matchedHeadings: string[] = [];
    for (const h of doc.headings) {
      const hl = h.toLowerCase();
      if (hl.includes(normalizedQuery) || tokens.some((t) => hl.includes(t))) {
        matchedHeadings.push(h);
        score += 8;
      }
    }

    for (const tok of tokens) {
      if (titleLower.includes(tok)) score += 14;
      if (slugLower.includes(tok)) score += 12;
      if (doc.category.toLowerCase().includes(tok)) score += 6;

      // Count occurrences in content (capped to avoid long-doc bias)
      let count = 0;
      let idx = 0;
      while ((idx = contentLower.indexOf(tok, idx)) !== -1 && count < 12) {
        count++;
        idx += tok.length;
      }
      score += count * 1.5;
    }

    if (score <= 0) continue;

    // Build focused excerpt around first match
    let bestPos = contentLower.indexOf(normalizedQuery);
    if (bestPos < 0) {
      for (const tok of tokens) {
        bestPos = contentLower.indexOf(tok);
        if (bestPos >= 0) break;
      }
    }
    let excerpt = doc.summary;
    if (bestPos >= 0) {
      const start = Math.max(0, bestPos - 90);
      const end = Math.min(doc.content.length, bestPos + 240);
      excerpt = doc.content.slice(start, end).replace(/\s+/g, ' ').trim();
    }

    scored.push({
      slug: doc.slug,
      lang: doc.lang,
      category: doc.category,
      title: doc.title,
      summary: doc.summary,
      matchedHeadings: matchedHeadings.slice(0, 6),
      excerpt,
      score: Math.round(score * 10) / 10,
    });
  }

  scored.sort((a, b) => b.score - a.score);

  return {
    source,
    totalDocs: candidates.length,
    results: scored.slice(0, limit),
  };
}

export function fetchPinooxDoc(
  docPathOrSlug: string,
  options?: { lang?: 'en' | 'fa'; section?: string; localDocsRoot?: string | null },
): { found: boolean; source: 'local' | 'bundled'; doc?: DocEntry; content?: string; suggestions?: string[] } {
  const { index, source } = getDocsIndex(options?.localDocsRoot);
  let cleaned = docPathOrSlug.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/\.md$/i, '');
  let lang: 'en' | 'fa' = options?.lang ?? 'en';

  if (cleaned.startsWith('en/')) {
    lang = 'en';
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith('fa/')) {
    lang = 'fa';
    cleaned = cleaned.slice(3);
  }

  let doc = index.docs.find((d) => d.lang === lang && d.slug.toLowerCase() === cleaned.toLowerCase());
  if (!doc) {
    // Allow shorthand like `file-management` matching `advanced/file-management`
    doc = index.docs.find(
      (d) =>
        d.lang === lang &&
        (d.slug.toLowerCase().endsWith('/' + cleaned.toLowerCase()) ||
          d.slug.toLowerCase().includes(cleaned.toLowerCase())),
    );
  }

  if (!doc) {
    const suggestions = searchPinooxDocs(cleaned, { lang, limit: 5, localDocsRoot: options?.localDocsRoot }).results.map(
      (r) => r.slug,
    );
    return { found: false, source, suggestions };
  }

  let content = doc.content;
  if (options?.section) {
    const target = options.section.toLowerCase().trim();
    const lines = doc.content.split(/\r?\n/);
    let capturing = false;
    let captureLevel = 2;
    const out: string[] = [];
    for (const line of lines) {
      const headingMatch = /^(#{2,4})\s+(.+)$/.exec(line);
      if (headingMatch) {
        const level = headingMatch[1]!.length;
        const text = headingMatch[2]!.toLowerCase();
        if (capturing && level <= captureLevel) break;
        if (!capturing && text.includes(target)) {
          capturing = true;
          captureLevel = level;
          out.push(line);
          continue;
        }
      }
      if (capturing) out.push(line);
    }
    if (out.length > 0) content = out.join('\n');
  }

  return { found: true, source, doc, content };
}
