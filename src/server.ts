#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createUIResource } from '@mcp-ui/server';
import * as z from 'zod/v4';
import { buildUsageChartHtml } from './chart-html.js';
import { loadUsageSnapshot } from './usage.js';

const UI_URI = 'ui://cursor-usage/chart' as const;

async function main(): Promise<void> {
  const server = new McpServer({
    name: 'cursor-usage-mcp',
    version: '1.0.0',
  });

  server.registerTool(
    'show_cursor_usage',
    {
      title: 'Show Cursor usage graph',
      description:
        'Renders an interactive chart of Cursor usage (budget, meters, optional time series). Data comes from CURSOR_USAGE_JSON, a JSON file, CURSOR_USAGE_URL, or the optional override JSON argument. Cursor does not publish a personal usage API; sync values from your dashboard into JSON or your own endpoint.',
      inputSchema: {
        usageJson: z
          .string()
          .optional()
          .describe(
            'Optional JSON object string (same shape as CURSOR_USAGE_JSON) to visualize for this call only.',
          ),
      },
    },
    async ({ usageJson }) => {
      const snapshot = await loadUsageSnapshot({ overrideJson: usageJson });
      const html = buildUsageChartHtml(snapshot);
      const ui = createUIResource({
        uri: UI_URI,
        content: { type: 'rawHtml', htmlString: html },
        encoding: 'text',
        adapters: {
          mcpApps: {
            enabled: true,
          },
        },
      });
      return {
        content: [
          ui,
          {
            type: 'text',
            text: JSON.stringify(snapshot, null, 2),
          },
        ],
        structuredContent: {
          snapshot,
        },
      };
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  console.error('cursor-usage-mcp failed:', error);
  process.exit(1);
});
