import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createHttpApp } from '../src/http.js';
import type { ActorRunner } from '../src/types.js';
import { tedTender } from './fixtures/tenders.js';

const runner: ActorRunner = {
    async runActor(actorRef, input) {
        if (typeof input.samCredentials === 'object' && input.samCredentials) {
            throw new Error('test runner should not need sam credentials in this file');
        }
        if (actorRef !== 'laxlabs/ted-tender-radar') {
            throw new Error(`unexpected actor ${actorRef}`);
        }
        return { runId: 'run-http', status: 'SUCCEEDED', items: [tedTender] };
    },
};

describe('HTTP MCP server', () => {
    let server: Server;
    let baseUrl: string;

    beforeAll(async () => {
        const app = createHttpApp({ runner });
        server = await new Promise<Server>((resolve) => {
            const s = app.listen(0, '127.0.0.1', () => resolve(s));
        });
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
    });

    afterAll(async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    });

    it('answers the Apify readiness probe', async () => {
        const res = await fetch(`${baseUrl}/`, {
            headers: { 'x-apify-container-server-readiness-probe': '1' },
        });
        expect(res.status).toBe(200);
        expect(await res.text()).toBe('ok\n');
    });

    it('describes the MCP endpoint on GET /', async () => {
        const res = await fetch(`${baseUrl}/`);
        expect(res.status).toBe(200);
        const body = (await res.json()) as { endpoint: string };
        expect(body.endpoint).toBe('/mcp');
    });

    it('lists the two tools and can call search_tenders through Streamable HTTP', async () => {
        const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
        const client = new Client({ name: 'tender-radar-mcp-test', version: '0.0.0' });
        await client.connect(transport);
        try {
            const listed = await client.listTools();
            const names = listed.tools.map((t) => t.name).sort();
            expect(names).toEqual(['get_tender_details', 'search_tenders']);

            const call = await client.callTool({
                name: 'search_tenders',
                arguments: { region: 'EU', keywords: ['laboratory'], limit: 5 },
            });
            expect(call.isError).toBeFalsy();
            const text = (call.content as { type: string; text: string }[])[0].text;
            const payload = JSON.parse(text) as { count: number; tenders: { id: string }[] };
            expect(payload.count).toBe(1);
            expect(payload.tenders[0].id).toBe('ted:810844-2026');
        } finally {
            await client.close();
        }
    });

    it('returns a tool error, not a crash, for an unknown region', async () => {
        const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
        const client = new Client({ name: 'tender-radar-mcp-test', version: '0.0.0' });
        await client.connect(transport);
        try {
            const call = await client.callTool({
                name: 'search_tenders',
                arguments: { region: 'DE', keywords: ['x'] },
            });
            expect(call.isError).toBe(true);
            const text = (call.content as { type: string; text: string }[])[0].text;
            expect(text).toMatch(/Unknown region/);
        } finally {
            await client.close();
        }
    });

    it('rejects an unfiltered search with a tool error, without starting a run', async () => {
        const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
        const client = new Client({ name: 'tender-radar-mcp-test', version: '0.0.0' });
        await client.connect(transport);
        try {
            const call = await client.callTool({
                name: 'search_tenders',
                arguments: { region: 'EU' },
            });
            expect(call.isError).toBe(true);
            const text = (call.content as { type: string; text: string }[])[0].text;
            expect(text).toMatch(/requires at least one filter/);
        } finally {
            await client.close();
        }
    });
});
