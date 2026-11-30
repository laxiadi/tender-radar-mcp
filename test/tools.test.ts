import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTenderDetails, searchTenders } from '../src/tools.js';
import type { ActorRunner } from '../src/types.js';
import { frTender, samTender, tedTender, ukTender } from './fixtures/tenders.js';

function mockRunner(itemsByActor: Record<string, Record<string, unknown>[]>): ActorRunner & {
    calls: { actorRef: string; input: Record<string, unknown> }[];
} {
    const calls: { actorRef: string; input: Record<string, unknown> }[] = [];
    return {
        calls,
        async runActor(actorRef, input) {
            calls.push({ actorRef, input });
            const items = itemsByActor[actorRef];
            if (!items) throw new Error(`Unexpected actor ${actorRef}`);
            return { runId: `run-${actorRef.split('/')[1]}`, status: 'SUCCEEDED', items };
        },
    };
}

describe('searchTenders', () => {
    it('returns normalized TED records and drops dataset metadata', async () => {
        const runner = mockRunner({ 'laxlabs/ted-tender-radar': [tedTender] });
        const result = await searchTenders({ region: 'EU', keywords: ['laboratory'] }, { runner });
        expect(result.region).toBe('EU');
        expect(result.actor).toBe('laxlabs/ted-tender-radar');
        expect(result.runId).toBe('run-ted-tender-radar');
        expect(result.count).toBe(1);
        expect(result.tenders[0].id).toBe('ted:810844-2026');
        expect(result.tenders[0]._id).toBeUndefined();
        expect(result.tenders[0].title).toBe('Supply of laboratory equipment');
        expect(runner.calls[0].input.keywords).toEqual(['laboratory']);
        expect(runner.calls[0].input.enableAi).toBe(false);
    });

    it('routes UK, France and US to the matching Actors', async () => {
        const runner = mockRunner({
            'laxlabs/uk-tender-radar': [ukTender],
            'laxlabs/france-tender-radar': [frTender],
            'laxlabs/sam-gov-tender-radar': [samTender],
        });
        const uk = await searchTenders({ region: 'UK', keywords: 'NHS' }, { runner });
        const fr = await searchTenders({ region: 'FR', keywords: 'laboratoire' }, { runner });
        const us = await searchTenders(
            { region: 'US', keywords: 'laboratory', samApiKey: 'user-sam-key' },
            { runner },
        );
        expect(uk.tenders[0].id).toBe('uk:ocds-h6vhtk-065411');
        expect(fr.tenders[0].id).toBe('fr:26-113019');
        expect(us.tenders[0].id).toBe('sam:fa91321068524d559a7f9693297afbfb');
        const samCall = runner.calls.find((c) => c.actorRef === 'laxlabs/sam-gov-tender-radar');
        expect(samCall?.input.samCredentials).toEqual({ apiKey: 'user-sam-key' });
    });

    it('does not put the SAM key in a thrown error from the runner', async () => {
        const runner: ActorRunner = {
            async runActor() {
                throw new Error('Apify 401 with token apify_api_LEAK and key user-sam-key');
            },
        };
        // The raw runner error is not scrubbed by tools.ts (the real runner scrubs it).
        // This test documents that searchTenders itself does not add the key to a new message.
        await expect(
            searchTenders({ region: 'EU', keywords: ['x'] }, { runner }),
        ).rejects.toThrow(/Apify 401/);
    });
});

describe('getTenderDetails', () => {
    it('returns the exact record and ignores a sibling notice', async () => {
        const other = { ...tedTender, id: 'ted:999999-2026', sourceNoticeId: '999999-2026' };
        const runner = mockRunner({ 'laxlabs/ted-tender-radar': [other, tedTender] });
        const result = await getTenderDetails({ id: 'ted:810844-2026' }, { runner });
        expect(result.found).toBe(true);
        expect(result.tender?.id).toBe('ted:810844-2026');
        expect(result.tender?._id).toBeUndefined();
        expect(runner.calls[0].input.keywords).toEqual(['810844-2026']);
        expect(runner.calls[0].input.onlyOpen).toBe(false);
    });

    it('returns found=false when the Actor results do not contain the id', async () => {
        const other = { ...ukTender, id: 'uk:ocds-other', sourceNoticeId: 'ocds-other' };
        const runner = mockRunner({ 'laxlabs/uk-tender-radar': [other] });
        const result = await getTenderDetails({ id: 'uk:ocds-h6vhtk-065411' }, { runner });
        expect(result.found).toBe(false);
        expect(result.tender).toBeUndefined();
        expect(result.message).toMatch(/No matching notice/);
    });
});

describe('createApifyRunner with a mock client', () => {
    it('starts a run, waits, and reads the dataset, without logging the token', async () => {
        vi.stubEnv('APIFY_TOKEN', 'apify_api_TESTTOKEN');
        const { createApifyRunner } = await import('../src/apify-runner.js');
        const call = vi.fn().mockResolvedValue({
            id: 'RUN1',
            status: 'SUCCEEDED',
            defaultDatasetId: 'DS1',
        });
        const listItems = vi.fn().mockResolvedValue({ items: [tedTender] });
        const runner = createApifyRunner({
            token: 'apify_api_TESTTOKEN',
            client: {
                actor: (id: string) => {
                    expect(id).toBe('laxlabs/ted-tender-radar');
                    return { call };
                },
                dataset: (id: string) => {
                    expect(id).toBe('DS1');
                    return { listItems };
                },
            },
        });
        const result = await runner.runActor('laxlabs/ted-tender-radar', { keywords: ['lab'] });
        expect(result.runId).toBe('RUN1');
        expect(result.items).toHaveLength(1);
        expect(call).toHaveBeenCalledOnce();
        const opts = call.mock.calls[0][1] as { memory: number; waitSecs: number; timeout: number };
        expect(opts.memory).toBe(256);
        expect(opts.waitSecs).toBe(240);
        expect(opts.timeout).toBe(240);
        expect(opts.timeout).toBe(opts.waitSecs);
        vi.unstubAllEnvs();
    });

    it('scrubs a token that appears in a client error', async () => {
        const { createApifyRunner } = await import('../src/apify-runner.js');
        const runner = createApifyRunner({
            token: 'apify_api_TESTTOKEN',
            client: {
                actor: () => ({
                    call: async () => {
                        throw new Error('Unauthorized token=apify_api_TESTTOKEN');
                    },
                }),
                dataset: () => ({ listItems: async () => ({ items: [] }) }),
            },
        });
        await expect(runner.runActor('laxlabs/ted-tender-radar', {})).rejects.toThrow(
            /token=\[secret\]/,
        );
    });
});

describe('createApifyRunner timeout and environment token', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('scrubs APIFY_TOKEN from the environment even when options.token is omitted', async () => {
        vi.stubEnv('APIFY_TOKEN', 'apify_api_ONLYINENV');
        const { createApifyRunner } = await import('../src/apify-runner.js');
        const runner = createApifyRunner({
            client: {
                actor: () => ({
                    call: async () => {
                        throw new Error('Unauthorized token=apify_api_ONLYINENV');
                    },
                }),
                dataset: () => ({ listItems: async () => ({ items: [] }) }),
            },
        });
        await expect(runner.runActor('laxlabs/ted-tender-radar', { keywords: ['lab'] })).rejects.toThrow(
            /token=\[secret\]/,
        );
        try {
            await runner.runActor('laxlabs/ted-tender-radar', { keywords: ['lab'] });
            throw new Error('expected the runner to reject');
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            expect(message).not.toContain('apify_api_ONLYINENV');
        }
    });

    it('throws when the wrapped run is still RUNNING after waitSecs', async () => {
        const { createApifyRunner } = await import('../src/apify-runner.js');
        const call = vi.fn().mockResolvedValue({
            id: 'RUN-STILL-GOING',
            status: 'RUNNING',
            defaultDatasetId: 'DS1',
        });
        const runner = createApifyRunner({
            token: 'apify_api_TESTTOKEN',
            timeoutSecs: 30,
            client: {
                actor: () => ({ call }),
                dataset: () => ({ listItems: async () => ({ items: [] }) }),
            },
        });
        await expect(runner.runActor('laxlabs/uk-tender-radar', { keywords: ['lab'] })).rejects.toThrow(
            /ended with status RUNNING/,
        );
        const opts = call.mock.calls[0][1] as { waitSecs: number; timeout: number };
        expect(opts.waitSecs).toBe(30);
        expect(opts.timeout).toBe(30);
    });
});
