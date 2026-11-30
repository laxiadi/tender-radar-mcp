import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { log } from 'apify';
import { PRIVACY_NOTICE } from './constants.js';
import { createMcpServer } from './mcp-server.js';
import type { ToolDeps } from './tools.js';

export function createHttpApp(deps: ToolDeps): Express {
    const app = express();
    app.use(express.json({ limit: '2mb' }));
    app.use(
        cors({
            origin: '*',
            exposedHeaders: ['Mcp-Session-Id'],
        }),
    );

    app.get('/', (req: Request, res: Response) => {
        if (req.headers['x-apify-container-server-readiness-probe']) {
            log.info('Readiness probe');
            res.status(200).type('text/plain').end('ok\n');
            return;
        }
        res.status(200).json({
            server: 'laxlabs-tender-radar-mcp',
            endpoint: '/mcp',
            transport: 'streamable-http',
            privacy: PRIVACY_NOTICE,
        });
    });

    app.post('/mcp', async (req: Request, res: Response) => {
        const server = createMcpServer(deps);
        try {
            const transport = new StreamableHTTPServerTransport({
                sessionIdGenerator: undefined,
            });
            await server.connect(transport);
            await transport.handleRequest(req, res, req.body);
            res.on('close', () => {
                void transport.close();
                void server.close();
            });
        } catch (error) {
            log.error('Error handling MCP request');
            if (!res.headersSent) {
                res.status(500).json({
                    jsonrpc: '2.0',
                    error: { code: -32603, message: 'Internal server error' },
                    id: null,
                });
            }
        }
    });

    const methodNotAllowed = (_req: Request, res: Response) => {
        res.writeHead(405, { 'Content-Type': 'application/json' }).end(
            JSON.stringify({
                jsonrpc: '2.0',
                error: { code: -32000, message: 'Method not allowed.' },
                id: null,
            }),
        );
    };
    app.get('/mcp', methodNotAllowed);
    app.delete('/mcp', methodNotAllowed);

    return app;
}
