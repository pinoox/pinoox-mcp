#!/usr/bin/env node
import path from 'node:path';
import { auditPinooxPath } from './core/auditor.js';
import { resolvePinooxGuide } from './core/guide-engine.js';
import { getProjectInfo } from './core/introspect.js';
import { detectProject } from './core/project.js';
import { syncBundledKnowledge } from './core/sync-knowledge.js';
import { ALL_AGENTS, initPinooxAgentSetup } from './installer/init.js';
import { getPackageVersion, startStdioMcpServer } from './mcp/server.js';
import type { AgentTarget, AuditSeverity } from './types.js';

const VERSION = getPackageVersion();

function getFlagValue(args: string[], flag: string): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const cur = args[i]!;
    if (cur === flag && i + 1 < args.length) return args[i + 1];
    if (cur.startsWith(flag + '=')) return cur.slice(flag.length + 1);
  }
  return undefined;
}

function hasFlag(args: string[], ...flags: string[]): boolean {
  return flags.some((f) => args.includes(f));
}

function getPositionalArgs(args: string[]): string[] {
  const out: string[] = [];
  const valueFlags = new Set(['--root', '--docs', '--core', '--agents', '--severity', '--fail-on', '--from']);
  for (let i = 0; i < args.length; i++) {
    const cur = args[i]!;
    if (valueFlags.has(cur)) {
      i++;
      continue;
    }
    if (cur.startsWith('-')) continue;
    out.push(cur);
  }
  return out;
}

function printHelp(): void {
  console.log(`pinoox-mcp v${VERSION} — AI-native MCP server, Pinoox-First auditor & multi-agent DX toolkit

Usage:
  pinoox-mcp [serve] [--root <dir>] [--docs <dir>] [--core <dir>]
      Start the Model Context Protocol (MCP) stdio server (default when no subcommand is given).

  pinoox-mcp init [targetDir] [--agents all|antigravity,cursor,claude,codex,opencode,vscode,windsurf]
                              [--local] [--hooks] [--force] [--dry-run]
      Configure Pinoox-First rules, universal Agent Skills, and MCP server configs for all selected AI tools.

  pinoox-mcp audit [path] [--severity error|warning|info] [--fail-on error|warning] [--include-tests] [--json]
      Run the 28-rule Pinoox-First compliance auditor on a file, app, or workspace.

  pinoox-mcp guide <task...> [--root <dir>] [--json]
      Get the official Pinoox-First recommendation, preference order, and adapted code snippet.

  pinoox-mcp inspect [projectPath] [--json]
      Detect and display Pinoox project mode (single-app/platform/workspace), apps, themes, and packages.

  pinoox-mcp sync-docs [--docs <path>] [--core <path>]
      Rebuild bundled offline Pinoox documentation and pincore API snapshot.

Options:
  -h, --help      Show this help message
  -v, --version   Show version
`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const first = argv[0];

  if (hasFlag(argv, '-v', '--version')) {
    console.log(`pinoox-mcp ${VERSION}`);
    return;
  }

  if (hasFlag(argv, '-h', '--help') || first === 'help') {
    printHelp();
    return;
  }

  // Default command: start MCP stdio server
  if (!first || first === 'serve' || first.startsWith('-')) {
    const rest = first === 'serve' ? argv.slice(1) : argv;
    await startStdioMcpServer({
      defaultRoot: getFlagValue(rest, '--root') || process.env['PINOOX_ROOT'],
      defaultDocsPath: getFlagValue(rest, '--docs') || process.env['PINOOX_DOCS_PATH'],
      defaultCorePath: getFlagValue(rest, '--core') || process.env['PINOOX_CORE_PATH'],
    });
    return;
  }

  const rest = argv.slice(1);
  const pos = getPositionalArgs(rest);

  switch (first) {
    case 'init': {
      const targetDir = pos[0] || process.cwd();
      const agentsRaw = getFlagValue(rest, '--agents') || 'all';
      const agents: AgentTarget[] =
        agentsRaw === 'all'
          ? ALL_AGENTS
          : (agentsRaw
              .split(',')
              .map((s) => s.trim().toLowerCase())
              .filter((s): s is AgentTarget => (ALL_AGENTS as string[]).includes(s)) as AgentTarget[]);

      const result = initPinooxAgentSetup({
        targetDir,
        agents,
        useLocalBinary: hasFlag(rest, '--local'),
        installHooks: hasFlag(rest, '--hooks'),
        dryRun: hasFlag(rest, '--dry-run'),
        force: hasFlag(rest, '--force'),
      });

      if (hasFlag(rest, '--json')) {
        console.log(JSON.stringify(result, null, 2));
        return;
      }

      console.log(`\nPinoox AI Setup (${result.dryRun ? 'DRY RUN' : 'APPLIED'})`);
      console.log(`  Target:  ${result.targetDir}`);
      console.log(`  Project: ${result.projectKind}`);
      console.log(`  Agents:  ${result.agents.join(', ')}\n`);
      for (const a of result.actions) {
        const rel = path.relative(result.targetDir, a.path).replace(/\\/g, '/');
        console.log(`  [${a.action.toUpperCase().padEnd(7)}] ${rel}${a.reason ? ` (${a.reason})` : ''}`);
      }
      if (result.manualNotes.length > 0) {
        console.log('\nNext steps:');
        for (const n of result.manualNotes) console.log(`  - ${n}`);
      }
      console.log('');
      return;
    }

    case 'audit': {
      const target = pos[0] || process.cwd();
      const root = getFlagValue(rest, '--root') || target;
      const project = detectProject(root);
      const severity = (getFlagValue(rest, '--severity') as AuditSeverity | undefined) || 'info';
      const failOn = getFlagValue(rest, '--fail-on') as 'error' | 'warning' | undefined;
      const report = auditPinooxPath(target, {
        project,
        minSeverity: severity,
        includeTests: hasFlag(rest, '--include-tests'),
      });

      if (hasFlag(rest, '--json')) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log(`\nPinoox-First Audit — ${report.scannedRoot}`);
        console.log(
          `  Files scanned: ${report.scannedFiles} | Score: ${report.summary.score}/100 | Errors: ${report.summary.errors} | Warnings: ${report.summary.warnings}\n`,
        );
        if (report.findings.length === 0) {
          console.log('  Clean! 100% Pinoox-First compliant.\n');
        } else {
          for (const f of report.findings) {
            console.log(`  [${f.severity.toUpperCase()}] ${f.ruleId} ${f.file}:${f.line}`);
            console.log(`    ${f.message}`);
            console.log(`    -> Pinoox way: ${f.pinooxWay}`);
          }
          console.log('');
        }
      }

      if (failOn === 'error' && report.summary.errors > 0) {
        process.exitCode = 1;
      } else if (failOn === 'warning' && (report.summary.errors > 0 || report.summary.warnings > 0)) {
        process.exitCode = 1;
      }
      return;
    }

    case 'guide': {
      const query = pos.join(' ').trim();
      if (!query) {
        console.error('Usage: pinoox-mcp guide <task description>');
        process.exitCode = 1;
        return;
      }
      const project = detectProject(getFlagValue(rest, '--root') || process.cwd());
      const res = resolvePinooxGuide(query, project, 2);
      if (hasFlag(rest, '--json')) {
        console.log(JSON.stringify(res, null, 2));
        return;
      }
      for (const m of res.matches) {
        console.log(`\n=== ${m.title} (${m.id}) ===`);
        console.log(m.summary);
        console.log('\nPreference Order:');
        for (const p of m.preferenceOrder) console.log(`  ${p}`);
        console.log('\nAvoid:');
        for (const a of m.avoid) console.log(`  - ${a}`);
        if (m.adaptedCliCommands.length) {
          console.log('\nCLI:', m.adaptedCliCommands.join(' | '));
        }
        console.log('\nExample:\n' + m.codeExample + '\n');
      }
      return;
    }

    case 'inspect': {
      const project = detectProject(pos[0] || process.cwd());
      const info = getProjectInfo(project);
      console.log(JSON.stringify(info, null, 2));
      return;
    }

    case 'sync-docs': {
      const docsRoot = getFlagValue(rest, '--docs') || getFlagValue(rest, '--from') || process.env['PINOOX_DOCS_PATH'];
      const pincoreRoot = getFlagValue(rest, '--core') || process.env['PINOOX_CORE_PATH'];
      if (!docsRoot && !pincoreRoot) {
        console.error('Provide --docs <path/to/packages/docs> and/or --core <path/to/pincore>');
        process.exitCode = 1;
        return;
      }
      const synced = syncBundledKnowledge({ docsRoot, pincoreRoot });
      console.log('Synced Pinoox bundled knowledge:', JSON.stringify(synced, null, 2));
      return;
    }

    default: {
      console.error(`Unknown subcommand "${first}". Run "pinoox-mcp --help" for usage.`);
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error('[pinoox-mcp] Fatal error:', err);
  process.exit(1);
});
