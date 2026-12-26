import { describe, expect, it } from 'vitest';
import { fetchPinooxDoc, searchPinooxDocs } from '../src/core/docs-engine.js';
import { inspectPincoreApi } from '../src/core/pincore-api.js';

describe('Offline Docs Engine & Pincore API Reflection', () => {
  it('searches bundled Pinoox English & Persian docs accurately', () => {
    const enRes = searchPinooxDocs('file upload thumbnail temporaryUrl', { lang: 'en' });
    expect(enRes.totalDocs).toBeGreaterThan(50);
    expect(enRes.results[0]?.slug).toBe('advanced/file-management');

    const faRes = searchPinooxDocs('پورتال', { lang: 'fa' });
    expect(faRes.totalDocs).toBeGreaterThan(50);
    expect(faRes.results.length).toBeGreaterThan(0);
  });

  it('fetches full doc and extracts specific markdown sections', () => {
    const full = fetchPinooxDoc('advanced/sub-app', { lang: 'en' });
    expect(full.found).toBe(true);
    expect(full.content).toContain('SubAppRouteBuilder');

    const section = fetchPinooxDoc('advanced/sub-app', { lang: 'en', section: 'Lazy Context' });
    expect(section.found).toBe(true);
    expect(section.content).toContain('sub_app_context');
  });

  it('inspects Portals, global helpers, Flows, and core classes accurately', () => {
    const filePortal = inspectPincoreApi({ query: 'File', kind: 'portal' });
    expect(filePortal.portals[0]?.name).toBe('File');
    expect(filePortal.portals[0]?.methods.some((m) => m.name === 'upload')).toBe(true);

    const helpers = inspectPincoreApi({ query: 'file_url', kind: 'helper' });
    expect(helpers.helpers.some((h) => h.name === 'file_url')).toBe(true);

    const flows = inspectPincoreApi({ query: 'ApiAuthFlow', kind: 'flow' });
    expect(flows.flows.some((f) => f.name === 'ApiAuthFlow')).toBe(true);

    const apiCtrl = inspectPincoreApi({ query: 'ApiController', kind: 'class' });
    expect(apiCtrl.coreClasses.some((c) => c.name === 'ApiController')).toBe(true);
  });
});
