import { describe, expect, it } from 'vitest';
import { type BlueprintKind, generateBlueprint } from '../src/core/blueprints.js';
import { resolvePinooxGuide } from '../src/core/guide-engine.js';

describe('Pinoox-First Guide Engine & Blueprints', () => {
  it('resolves English and Persian queries to the right Pinoox topic', () => {
    const upload = resolvePinooxGuide('upload product avatar image with thumbnail');
    expect(upload.matches[0]?.id).toBe('file-upload');

    const persianDate = resolvePinooxGuide('تبدیل تاریخ شمسی جلالی');
    expect(persianDate.matches[0]?.id).toBe('date-jalali');

    const multiTheme = resolvePinooxGuide('two themes site and admin panel vite');
    expect(['theme-contexts', 'themes-twig-vite']).toContain(multiTheme.matches[0]?.id);

    const subApp = resolvePinooxGuide('mount payment sub-app lazy context');
    expect(subApp.matches[0]?.id).toBe('sub-apps');
  });

  it('generates all 15 blueprints cleanly for both single-app and platform layouts', () => {
    const kinds: BlueprintKind[] = [
      'api-crud',
      'web-crud',
      'theme-twig',
      'theme-vue-spa',
      'theme-react-spa',
      'theme-hybrid-vite',
      'theme-multi-context',
      'flow',
      'event-listener',
      'portal-component',
      'subapp',
      'workspace',
      'schedule',
      'patch',
      'lifecycle',
    ];

    for (const kind of kinds) {
      const bp = generateBlueprint({ kind, name: 'Invoice', packageName: 'com_acme_billing' });
      expect(bp.files.length).toBeGreaterThanOrEqual(1);
      expect(bp.packageName).toBe('com_acme_billing');
      expect(bp.namespace).toBe('App\\com_acme_billing');
    }

    const platformBp = generateBlueprint({
      kind: 'api-crud',
      name: 'Order',
      packageName: 'com_acme_shop',
      project: {
        root: '/var/www/pinoox',
        kind: 'platform',
        cli: 'pinoox',
        cliBinary: '/var/www/pinoox/pinoox',
        pincorePath: null,
        pincoreVersion: '3.15',
        docsPath: null,
        composerName: null,
        phpConstraint: null,
        pinooxPackages: {},
        workspaceManifest: null,
        apps: [],
        primaryPackage: 'com_acme_shop',
      },
    });
    expect(platformBp.files[0]?.relativePath.startsWith('apps/com_acme_shop/')).toBe(true);
    expect(platformBp.cliCommands.some((c) => c.startsWith('php pinoox'))).toBe(true);
  });
});
