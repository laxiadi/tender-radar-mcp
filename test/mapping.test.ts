import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapDetailsToActor, mapSearchToActor } from '../src/mapping.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('mapSearchToActor', () => {
    it('maps an EU search onto the TED Actor with CPV and dates', () => {
        const mapped = mapSearchToActor({
            region: 'TED',
            keywords: 'laboratory equipment',
            cpvCodes: ['38000000'],
            naicsCodes: ['334516'],
            publishedFrom: '2026-11-01',
            publishedTo: '2026-11-29',
            limit: 5,
        });
        expect(mapped.region.code).toBe('EU');
        expect(mapped.actorRef).toBe('laxlabs/ted-tender-radar');
        expect(mapped.input).toEqual({
            keywords: ['laboratory equipment'],
            cpvCodes: ['38000000'],
            publishedFrom: '2026-11-01',
            publishedTo: '2026-11-29',
            maxResults: 5,
            onlyOpen: true,
            enableAi: false,
        });
        expect(mapped.input.naicsCodes).toBeUndefined();
    });

    it('requires a SAM.gov API key for the US region and maps NAICS, not CPV', () => {
        expect(() => mapSearchToActor({ region: 'US', keywords: ['lab'] })).toThrow(/SAM_API_KEY environment variable/);
        expect(() => mapSearchToActor({ region: 'US', keywords: ['lab'] })).toThrow(/Do not paste the key into chat/);

        const mapped = mapSearchToActor({
            region: 'US',
            keywords: ['lab'],
            cpvCodes: ['38000000'],
            naicsCodes: '334516',
            samApiKey: 'user-sam-key',
            onlyOpen: false,
        });
        expect(mapped.actorRef).toBe('laxlabs/sam-gov-tender-radar');
        expect(mapped.input.naicsCodes).toEqual(['334516']);
        expect(mapped.input.cpvCodes).toBeUndefined();
        expect(mapped.input.samCredentials).toEqual({ apiKey: 'user-sam-key' });
        expect(mapped.input.onlyOpen).toBe(false);
        expect(mapped.input.maxResults).toBe(20);
    });

    it('caps the limit at 100 and rejects inverted dates', () => {
        expect(mapSearchToActor({ region: 'UK', keywords: ['x'], limit: 500 }).input.maxResults).toBe(100);
        expect(() =>
            mapSearchToActor({ region: 'FR', publishedFrom: '2026-12-01', publishedTo: '2026-11-01' }),
        ).toThrow(/publishedFrom must be on or before publishedTo/);
        expect(() => mapSearchToActor({ region: 'EU', publishedFrom: '01-11-2026' })).toThrow(/ISO date/);
    });
});

describe('mapDetailsToActor', () => {
    it('looks up a TED id with onlyOpen disabled', () => {
        const mapped = mapDetailsToActor({ id: 'ted:810844-2026' });
        expect(mapped.actorRef).toBe('laxlabs/ted-tender-radar');
        expect(mapped.canonicalId).toBe('ted:810844-2026');
        expect(mapped.input).toMatchObject({
            keywords: ['810844-2026'],
            maxResults: 10,
            onlyOpen: false,
            enableAi: false,
        });
    });

    it('requires a SAM key for sam: ids', () => {
        expect(() => mapDetailsToActor({ id: 'sam:abc' })).toThrow(/SAM_API_KEY environment variable/);
    });
});

describe('search filters and SAM_API_KEY from the environment', () => {
    it('rejects a search with no keywords, codes, or dates before any Actor run', () => {
        expect(() => mapSearchToActor({ region: 'EU' })).toThrow(/requires at least one filter/);
        expect(() => mapSearchToActor({ region: 'UK', keywords: '   ' })).toThrow(/requires at least one filter/);
        expect(() => mapSearchToActor({ region: 'FR', limit: 20 })).toThrow(/requires at least one filter/);
    });

    it('accepts classification codes or a date range as the required filter', () => {
        const byCpv = mapSearchToActor({ region: 'EU', cpvCodes: ['38000000'] });
        expect(byCpv.input.cpvCodes).toEqual(['38000000']);
        expect(byCpv.input.keywords).toBeUndefined();
        const byDate = mapSearchToActor({ region: 'UK', publishedFrom: '2026-11-01' });
        expect(byDate.input.publishedFrom).toBe('2026-11-01');
        const byNaics = mapSearchToActor({
            region: 'US',
            naicsCodes: ['334516'],
            samApiKey: 'user-sam-key',
        });
        expect(byNaics.input.naicsCodes).toEqual(['334516']);
    });

    it('reads the SAM.gov key from SAM_API_KEY when no tool argument is given', () => {
        vi.stubEnv('SAM_API_KEY', 'env-sam-key');
        const search = mapSearchToActor({ region: 'US', keywords: ['lab'] });
        expect(search.input.samCredentials).toEqual({ apiKey: 'env-sam-key' });
        const details = mapDetailsToActor({ id: 'sam:abc' });
        expect(details.input.samCredentials).toEqual({ apiKey: 'env-sam-key' });
    });

    it('prefers SAM_API_KEY from the environment over a tool argument', () => {
        vi.stubEnv('SAM_API_KEY', 'env-sam-key');
        const search = mapSearchToActor({
            region: 'US',
            keywords: ['lab'],
            samApiKey: 'argument-sam-key',
        });
        expect(search.input.samCredentials).toEqual({ apiKey: 'env-sam-key' });
    });
});
