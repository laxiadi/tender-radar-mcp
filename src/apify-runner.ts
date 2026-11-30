import { ApifyClient } from 'apify-client';
import { errorMessage, collectSecretValues, scrubSecrets } from './privacy.js';
import type { ActorRunner, ActorRunResult } from './types.js';
import { DEFAULT_RUN_TIMEOUT_SECS } from './types.js';

export interface ApifyClientLike {
    actor(id: string): {
        call(
            input: Record<string, unknown>,
            options?: Record<string, unknown>,
        ): Promise<{ id?: string; status?: string; defaultDatasetId?: string }>;
    };
    dataset(id: string): {
        listItems(options?: Record<string, unknown>): Promise<{ items: unknown[] }>;
    };
}

function readTimeoutSecs(): number {
    const raw = process.env.TENDER_MCP_RUN_TIMEOUT_SECS;
    if (!raw) return DEFAULT_RUN_TIMEOUT_SECS;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 10) return DEFAULT_RUN_TIMEOUT_SECS;
    return Math.min(Math.floor(n), 300);
}

export function getApifyToken(): string {
    const token = process.env.APIFY_TOKEN;
    if (!token) {
        throw new Error(
            'APIFY_TOKEN is not set. The hosted MCP server uses the token you send as a Bearer token (single-tenant Standby). For the local stdio server, set APIFY_TOKEN in the environment. Never put a token in chat or in a tool argument.',
        );
    }
    return token;
}

export function createApifyRunner(options?: {
    token?: string;
    client?: ApifyClientLike;
    timeoutSecs?: number;
    memoryMbytes?: number;
}): ActorRunner {
    const timeoutSecs = options?.timeoutSecs ?? readTimeoutSecs();
    const memory = options?.memoryMbytes ?? 256;
    const token = options?.token;
    const client: ApifyClientLike =
        options?.client ??
        new ApifyClient({
            token: token ?? getApifyToken(),
        });

    return {
        async runActor(actorRef: string, input: Record<string, unknown>): Promise<ActorRunResult> {
            // Always include process.env.APIFY_TOKEN, not only options.token.
            const secrets = collectSecretValues(input, token ? [token] : []);
            try {
                const run = await client.actor(actorRef).call(input, {
                    waitSecs: timeoutSecs,
                    // Stop the wrapped run when the tool gives up, otherwise it
                    // keeps running (and billing) under the wrapped Actor timeout.
                    timeout: timeoutSecs,
                    memory,
                });
                const status = String(run.status ?? 'UNKNOWN');
                const runId = String(run.id ?? '');
                if (status !== 'SUCCEEDED') {
                    throw new Error(
                        `Wrapped Actor ${actorRef} run ${runId || '(unknown)'} ended with status ${status}.`,
                    );
                }
                if (!run.defaultDatasetId) {
                    return { runId, status, items: [] };
                }
                const { items } = await client.dataset(run.defaultDatasetId).listItems({
                    limit: 1000,
                    clean: true,
                });
                return {
                    runId,
                    status,
                    items: (items ?? []) as Record<string, unknown>[],
                };
            } catch (error) {
                throw new Error(errorMessage(error, secrets));
            }
        },
    };
}

/** For log lines only. */
export function safeActorRef(actorRef: string): string {
    return scrubSecrets(actorRef, collectSecretValues(undefined));
}
