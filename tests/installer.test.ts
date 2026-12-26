import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_AGENTS, initPinooxAgentSetup } from '../src/installer/init.js';

const tempDirs: string[] = [];

function makeTempProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinoox-mcp-init-'));
  tempDirs.push(dir);
  fs.writeFileSync(
    path.join(dir, 'app.php'),
    `<?php\nreturn ['package' => 'com_test_shop', 'name' => 'Test Shop', 'theme' => 'default'];\n`,
    'utf8',
  );
  // Pre-existing Cursor MCP server that MUST be preserved during merge
  fs.mkdirSync(path.join(dir, '.cursor'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.cursor', 'mcp.json'),
    JSON.stringify({ mcpServers: { existingServer: { command: 'echo', args: ['hi'] } } }, null, 2),
    'utf8',
  );
  return dir;
}

afterEach(() => {
  for (const d of tempDirs.splice(0)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('Universal Multi-Agent Installer (pinoox-mcp init)', () => {
  it('installs rules, skills, MCP configs, and hooks for all 7 AI agents while preserving existing MCP servers', () => {
    const dir = makeTempProject();
    const res = initPinooxAgentSetup({
      targetDir: dir,
      agents: ALL_AGENTS,
      useLocalBinary: true,
      installHooks: true,
    });

    expect(res.projectKind).toBe('single-app');
    expect(fs.existsSync(path.join(dir, 'AGENTS.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'CLAUDE.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.agents', 'rules', 'pinoox-first.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.agents', 'skills', 'pinoox-first', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.agents', 'skills', 'pinoox-themes', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.claude', 'skills', 'pinoox-backend', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.cursor', 'rules', 'pinoox-first.mdc'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.cursor', 'rules', 'pinoox-themes.mdc'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.mcp.json'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.codex', 'config.toml'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'opencode.json'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.vscode', 'mcp.json'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.github', 'copilot-instructions.md'))).toBe(true);
    expect(fs.existsSync(path.join(dir, '.windsurfrules'))).toBe(true);

    // Existing Cursor MCP server preserved alongside pinoox
    const cursorMcp = JSON.parse(fs.readFileSync(path.join(dir, '.cursor', 'mcp.json'), 'utf8')) as {
      mcpServers: Record<string, unknown>;
    };
    expect(cursorMcp.mcpServers['existingServer']).toBeDefined();
    expect(cursorMcp.mcpServers['pinoox']).toBeDefined();

    // Claude PostToolUse audit hook installed
    const claudeSettings = JSON.parse(fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8')) as {
      hooks: { PostToolUse: unknown[] };
    };
    expect(claudeSettings.hooks.PostToolUse.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(claudeSettings.hooks.PostToolUse)).toContain('audit');

    // AGENTS.md reflects detected package name
    expect(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8')).toContain('com_test_shop');
  });

  it('supports --dry-run without creating files', () => {
    const dir = makeTempProject();
    const res = initPinooxAgentSetup({ targetDir: dir, agents: ['codex', 'opencode'], dryRun: true });
    expect(res.dryRun).toBe(true);
    expect(fs.existsSync(path.join(dir, 'opencode.json'))).toBe(false);
    expect(fs.existsSync(path.join(dir, '.codex', 'config.toml'))).toBe(false);
  });
});
