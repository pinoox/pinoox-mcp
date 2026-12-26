import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerPinooxPrompts } from './prompts.js';
import { registerPinooxResources } from './resources.js';
import { registerPinooxTools, type ServerRuntimeConfig } from './tools.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getPackageVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
    return pkg.version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export const SERVER_INSTRUCTIONS = `You are connected to **pinoox-mcp**, the authoritative Pinoox 3.x development intelligence server.

MANDATORY PINOOX-FIRST WORKFLOW:
1. Call \`project_info\` before writing code to determine whether the repository is a **single-app** (\`pinx\`), **platform** (\`php pinoox\` + \`apps/{pkg}/\`), or **workspace** (\`pinx ws:*\`), and to read its package name and pincore version.
2. Whenever solving ANY task (file uploads, outbound HTTP, routing, validation, auth, permissions, Jalali dates, events, themes, Vite, theme-contexts, Sub-Apps, Transport, migrations, cron), call \`pinoox_guide\` or \`search_docs\` FIRST, then verify exact method signatures via \`inspect_pincore_api\`.
3. Prefer Pinoox Global Helpers -> Core Portals (\`Pinoox\\Portal\\*\`) -> Pinoox Base Classes (\`ApiController\`, \`Pinoox\\Component\\Database\\Model\`, \`MigrationBase\`, \`AccessFlow\`, \`BootstrapFlow\`, \`ApiAuthFlow\`) -> Official CLI commands over plain PHP/Symfony/Laravel habits.
4. NEVER modify \`vendor/pinoox/pincore/\`.
5. After creating or editing PHP, Twig, or theme files, ALWAYS call \`audit_pinoox_code\` to ensure zero Pinoox anti-patterns remain.`;

export function createPinooxMcpServer(config: ServerRuntimeConfig = {}): McpServer {
  const server = new McpServer(
    {
      name: 'pinoox-mcp',
      version: getPackageVersion(),
    },
    {
      instructions: SERVER_INSTRUCTIONS,
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  );

  registerPinooxTools(server, config);
  registerPinooxResources(server, config);
  registerPinooxPrompts(server);

  return server;
}

export async function startStdioMcpServer(config: ServerRuntimeConfig = {}): Promise<void> {
  const server = createPinooxMcpServer(config);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
