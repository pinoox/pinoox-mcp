import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { describe, expect, it } from 'vitest';

const CLI_JS = path.resolve(process.cwd(), 'dist', 'cli.js');

describe('MCP Stdio End-to-End Integration', () => {
  it('connects to pinoox-mcp over stdio and exposes tools, resources, prompts, and live responses', async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [CLI_JS, 'serve', '--root', process.cwd()],
    });

    const client = new Client({ name: 'pinoox-mcp-test-client', version: '1.0.0' });
    await client.connect(transport);

    try {
      const tools = await client.listTools();
      expect(tools.tools.length).toBe(22);
      const toolNames = new Set(tools.tools.map((t) => t.name));
      expect(toolNames.has('project_info')).toBe(true);
      expect(toolNames.has('pinoox_guide')).toBe(true);
      expect(toolNames.has('inspect_pincore_api')).toBe(true);
      expect(toolNames.has('audit_pinoox_code')).toBe(true);
      expect(toolNames.has('scaffold_blueprint')).toBe(true);
      expect(toolNames.has('search_docs')).toBe(true);
      expect(toolNames.has('frontend_info')).toBe(true);

      const resources = await client.listResources();
      expect(resources.resources.length).toBeGreaterThanOrEqual(5);

      const prompts = await client.listPrompts();
      expect(prompts.prompts.length).toBe(6);

      // Call pinoox_guide
      const guideRes = await client.callTool({
        name: 'pinoox_guide',
        arguments: { task: 'upload image with thumbnail' },
      });
      const guideText = (guideRes.content as Array<{ type: string; text: string }>)[0]!.text;
      expect(guideText).toContain('File::upload');

      // Call inspect_pincore_api
      const apiRes = await client.callTool({
        name: 'inspect_pincore_api',
        arguments: { query: 'Http', kind: 'portal' },
      });
      const apiText = (apiRes.content as Array<{ type: string; text: string }>)[0]!.text;
      expect(apiText).toContain('Pinoox\\\\Portal\\\\Http');

      // Call audit_pinoox_code on a bad snippet
      const auditRes = await client.callTool({
        name: 'audit_pinoox_code',
        arguments: {
          code: '<?php\n$x = request()->get("a");\nmove_uploaded_file($a, $b);\n',
          fileName: 'Controller/TestController.php',
        },
      });
      const auditJson = JSON.parse(
        (auditRes.content as Array<{ type: string; text: string }>)[0]!.text,
      ) as { summary: { errors: number; passed: boolean } };
      expect(auditJson.summary.passed).toBe(false);
      expect(auditJson.summary.errors).toBe(2);

      // Read a static MCP resource
      const rulesRes = await client.readResource({ uri: 'pinoox://rules/pinoox-first' });
      expect((rulesRes.contents[0] as { text: string }).text).toContain('Pinoox-First');
    } finally {
      await client.close();
    }
  }, 20_000);
});
