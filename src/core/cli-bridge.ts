import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ProjectContext } from '../types.js';

const execFileAsync = promisify(execFile);

/**
 * Strict read-only / diagnostic CLI allowlist so `run_cli` can never execute destructive
 * commands (like `migrate:drop`, `user:delete`, `deploy`, `reset`, etc.) unintentionally.
 */
export const ALLOWED_READONLY_CLI_COMMANDS = new Set<string>([
  'list',
  'version',
  'ver',
  'info',
  'inf',
  'doctor',
  'dr',
  'routes',
  'route:actions',
  'app:list',
  'app:deps',
  'app:resolve',
  'app:domain',
  'app:router',
  'migrate:status',
  'migrate:st',
  'mg:status',
  'patch:status',
  'patch:st',
  'pinker:status',
  'pinker:st',
  'pinker:diff',
  'pinker:df',
  'pinker:overrides',
  'pinker:ov',
  'fe:info',
  'fe:inf',
  'theme:frontend',
  'deps:status',
  'deps:st',
  'db:list',
  'db:show',
  'db:test',
  'devdb:status',
  'devdb:inspect',
  'schedule:list',
  'sched:ls',
  'file:list',
  'files',
  'file:show',
  'pinion:list',
  'pinion:info',
  'role:list',
  'role:show',
  'permission:list',
  'permission:show',
  'user:list',
  'user:show',
  'token:list',
  'mode:show',
  'config:get',
  'ws:ls',
  'workspace:list',
  'ws:deps',
  'workspace:deps',
  'pinx:info',
  'api:docs',
  'graphql:docs',
]);

const FORBIDDEN_FLAGS = new Set([
  '--drop',
  '--fresh',
  '--reset',
  '--force',
  '--delete',
  '--remove',
  '--clear',
  '--purge',
  '--push',
  '--apply',
  '--write',
]);

export interface CliRunResult {
  ok: boolean;
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  json: unknown | null;
  error?: string;
}

function resolveExecutable(project: ProjectContext, appPath?: string): { bin: string; prefixArgs: string[]; cwd: string } | null {
  const cwd = appPath ?? project.root;
  const phpBin = process.env['PINOOX_PHP_BIN'] || 'php';

  if (appPath && fs.existsSync(path.join(appPath, 'bin', 'pinx'))) {
    return { bin: phpBin, prefixArgs: [path.join(appPath, 'bin', 'pinx')], cwd: appPath };
  }

  if (project.cli === 'pinoox' && project.cliBinary && fs.existsSync(project.cliBinary)) {
    return { bin: phpBin, prefixArgs: [project.cliBinary], cwd: project.root };
  }

  if (project.cli === 'pinx') {
    if (project.cliBinary && project.cliBinary !== 'pinx' && fs.existsSync(project.cliBinary)) {
      return { bin: phpBin, prefixArgs: [project.cliBinary], cwd };
    }
    // Check if global pinx exists or pincore packages/pinx-cli
    const workspaceBin = path.join(project.root, 'bin', 'pinx');
    if (fs.existsSync(workspaceBin)) {
      return { bin: phpBin, prefixArgs: [workspaceBin], cwd };
    }
    if (project.pincorePath) {
      const siblingPinx = path.resolve(project.pincorePath, '..', 'packages', 'pinx-cli', 'bin', 'pinx');
      if (fs.existsSync(siblingPinx)) {
        return { bin: phpBin, prefixArgs: [siblingPinx], cwd };
      }
    }
    return { bin: 'pinx', prefixArgs: [], cwd };
  }

  return null;
}

export function tryParseJsonOutput(stdout: string): unknown | null {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some CLI commands print notices before JSON; try locating first `{` or `[`
    const objIdx = trimmed.indexOf('{');
    const arrIdx = trimmed.indexOf('[');
    const start =
      objIdx >= 0 && arrIdx >= 0 ? Math.min(objIdx, arrIdx) : Math.max(objIdx, arrIdx);
    if (start >= 0) {
      try {
        return JSON.parse(trimmed.slice(start));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function runPinooxCli(
  project: ProjectContext,
  commandName: string,
  args: string[] = [],
  options?: { appPath?: string; timeoutMs?: number; skipAllowlist?: boolean },
): Promise<CliRunResult> {
  const normalizedCmd = commandName.trim();

  if (!options?.skipAllowlist && !ALLOWED_READONLY_CLI_COMMANDS.has(normalizedCmd)) {
    return {
      ok: false,
      command: normalizedCmd,
      exitCode: 1,
      stdout: '',
      stderr: '',
      json: null,
      error: `Command "${normalizedCmd}" is not in the read-only CLI allowlist. Allowed commands: ${[...ALLOWED_READONLY_CLI_COMMANDS].sort().join(', ')}`,
    };
  }

  for (const arg of args) {
    const flag = arg.split('=')[0]!;
    if (FORBIDDEN_FLAGS.has(flag)) {
      return {
        ok: false,
        command: `${normalizedCmd} ${args.join(' ')}`,
        exitCode: 1,
        stdout: '',
        stderr: '',
        json: null,
        error: `Flag "${flag}" is blocked in read-only CLI mode.`,
      };
    }
    if (/[;&|`$<>]/.test(arg)) {
      return {
        ok: false,
        command: `${normalizedCmd} ${args.join(' ')}`,
        exitCode: 1,
        stdout: '',
        stderr: '',
        json: null,
        error: `Unsafe shell metacharacter detected in argument "${arg}".`,
      };
    }
  }

  // Extra guard: theme:frontend only allowed with `info`
  if (normalizedCmd === 'theme:frontend' && !args.includes('info')) {
    return {
      ok: false,
      command: `${normalizedCmd} ${args.join(' ')}`,
      exitCode: 1,
      stdout: '',
      stderr: '',
      json: null,
      error: 'Only read-only `theme:frontend ... info` is permitted via run_cli.',
    };
  }

  const exec = resolveExecutable(project, options?.appPath);
  if (!exec) {
    return {
      ok: false,
      command: normalizedCmd,
      exitCode: 1,
      stdout: '',
      stderr: '',
      json: null,
      error: `No Pinoox/Pinx CLI binary detected for project at ${project.root}.`,
    };
  }

  const fullArgs = [...exec.prefixArgs, normalizedCmd, ...args, '--no-ansi', '--no-interaction'];
  const displayCmd = `${exec.bin} ${fullArgs.join(' ')}`;

  try {
    const { stdout, stderr } = await execFileAsync(exec.bin, fullArgs, {
      cwd: exec.cwd,
      timeout: options?.timeoutMs ?? 20_000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return {
      ok: true,
      command: displayCmd,
      exitCode: 0,
      stdout: stdout.trim(),
      stderr: stderr.trim(),
      json: tryParseJsonOutput(stdout),
    };
  } catch (err: unknown) {
    const e = err as { code?: number | string; stdout?: string; stderr?: string; message?: string };
    const stdout = String(e.stdout ?? '').trim();
    const stderr = String(e.stderr ?? '').trim();
    return {
      ok: false,
      command: displayCmd,
      exitCode: typeof e.code === 'number' ? e.code : 1,
      stdout,
      stderr,
      json: tryParseJsonOutput(stdout),
      error: e.message ?? 'CLI execution failed',
    };
  }
}
