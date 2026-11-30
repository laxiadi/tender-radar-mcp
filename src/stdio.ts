#!/usr/bin/env node
/**
 * Light stdio MCP entry (option b).
 * Talks MCP over stdin/stdout and calls the Apify API with APIFY_TOKEN
 * from the environment. Do not print or log the token.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createApifyRunner } from './apify-runner.js';
import { createMcpServer } from './mcp-server.js';

async function main(): Promise<void> {
    const server = createMcpServer({ runner: createApifyRunner() });
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    // stderr only; never write secrets. The runner already scrubs API errors.
    console.error(message.replace(/apify_api_[A-Za-z0-9]+/gi, '[secret]'));
    process.exit(1);
});
