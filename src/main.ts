import { Actor, log } from 'apify';
import type { Server } from 'node:http';
import { createApifyRunner } from './apify-runner.js';
import { PRIVACY_NOTICE } from './constants.js';
import { createHttpApp } from './http.js';
import { searchTenders } from './tools.js';
import type { SearchTendersInput } from './types.js';

await Actor.init();

log.info(PRIVACY_NOTICE);

const origin = process.env.APIFY_META_ORIGIN ?? '';
const rawInput = (await Actor.getInput<Record<string, unknown>>()) ?? {};
const input = rawInput as unknown as SearchTendersInput;
const isStandby = origin.toUpperCase() === 'STANDBY';
const hasBatchSearch =
    typeof input.region === 'string' &&
    input.region.trim().length > 0 &&
    (
        (Array.isArray(input.keywords) && input.keywords.length > 0) ||
        (typeof input.keywords === 'string' && input.keywords.trim().length > 0) ||
        (Array.isArray(input.cpvCodes) && input.cpvCodes.length > 0) ||
        (typeof input.cpvCodes === 'string' && input.cpvCodes.trim().length > 0) ||
        (Array.isArray(input.naicsCodes) && input.naicsCodes.length > 0) ||
        (typeof input.naicsCodes === 'string' && input.naicsCodes.trim().length > 0) ||
        Boolean(input.publishedFrom) ||
        Boolean(input.publishedTo)
    );

// Optional batch/smoke path: when this Actor is started from the Input tab or
// `apify call` (not Standby) with a real search, run one search_tenders and exit.
// Empty input does not start a paid wrapped run.
if (!isStandby && hasBatchSearch) {
    try {
        const result = await searchTenders(input, { runner: createApifyRunner() });
        await Actor.pushData({
            event: 'search_tenders',
            region: result.region,
            actor: result.actor,
            runId: result.runId,
            itemCount: result.count,
            tenders: result.tenders,
            privacy: result.privacy,
            at: new Date().toISOString(),
        });
        await Actor.exit();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        log.warning(`Batch search failed: ${message}`);
        await Actor.pushData({
            event: 'search_tenders_error',
            error: message,
            privacy: PRIVACY_NOTICE,
            at: new Date().toISOString(),
        });
        await Actor.fail(message);
    }
}

const app = createHttpApp({ runner: createApifyRunner() });

function listenPort(): number {
    const envPort = Actor.getEnv().containerPort;
    if (typeof envPort === 'number' && Number.isFinite(envPort) && envPort > 0) {
        return envPort;
    }
    for (const key of ['ACTOR_WEB_SERVER_PORT', 'APIFY_CONTAINER_PORT']) {
        const raw = process.env[key];
        if (!raw) continue;
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) return n;
    }
    return 3000;
}

const port = listenPort();
const host = '0.0.0.0';

const server: Server = app.listen(port, host, () => {
    log.info(`Tender Radar MCP server listening on ${host}:${port}/mcp`);
    log.info(PRIVACY_NOTICE);
});

const shutdown = (signal: string) => {
    log.info(`Received ${signal}, shutting down MCP server`);
    server.close(() => {
        process.exit(0);
    });
    // Do not hang if a client keeps a connection open.
    setTimeout(() => process.exit(0), 5_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
