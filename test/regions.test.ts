import { describe, expect, it } from 'vitest';
import { normalizeRegion, parseTenderId } from '../src/regions.js';

describe('normalizeRegion', () => {
    it('accepts aliases', () => {
        expect(normalizeRegion('ted')).toBe('EU');
        expect(normalizeRegion('Europe')).toBe('EU');
        expect(normalizeRegion('GB')).toBe('UK');
        expect(normalizeRegion('boamp')).toBe('FR');
        expect(normalizeRegion('SAM.gov')).toBe('US');
    });

    it('rejects unknown regions', () => {
        expect(() => normalizeRegion('DE')).toThrow(/Unknown region/);
    });
});

describe('parseTenderId', () => {
    it('parses each supported prefix', () => {
        expect(parseTenderId('ted:810844-2026')).toMatchObject({
            sourceNoticeId: '810844-2026',
            canonicalId: 'ted:810844-2026',
        });
        expect(parseTenderId('ted:810844-2026').region.code).toBe('EU');
        expect(parseTenderId('UK:ocds-h6vhtk-065411').region.code).toBe('UK');
        expect(parseTenderId('fr:26-113019').region.code).toBe('FR');
        expect(parseTenderId('sam:fa91321068524d559a7f9693297afbfb').region.code).toBe('US');
    });

    it('rejects a bare notice number', () => {
        expect(() => parseTenderId('810844-2026')).toThrow(/Invalid tender id/);
    });

    it('rejects an unknown prefix', () => {
        expect(() => parseTenderId('nl:123')).toThrow(/Unknown tender id prefix/);
    });
});
