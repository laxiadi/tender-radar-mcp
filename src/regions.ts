/**
 * Maps a unified MCP region (or a Tender Radar record id) to a wrapped Actor.
 */

export type RegionCode = 'EU' | 'UK' | 'FR' | 'US';

export interface RegionConfig {
    code: RegionCode;
    /** Store name, used when starting a run. */
    actorName: string;
    /** Stable Actor id, fallback if the name changes. */
    actorId: string;
    /** Prefix of UnifiedTender.id, lower case. */
    idPrefix: string;
    /** UnifiedTender.source values produced by this Actor. */
    sources: string[];
    /** Classification field on the Actor input. */
    classificationField: 'cpvCodes' | 'naicsCodes';
    /** Official source, for tool descriptions and errors. */
    officialName: string;
    requiresSamApiKey: boolean;
}

export const REGIONS: Record<RegionCode, RegionConfig> = {
    EU: {
        code: 'EU',
        actorName: 'laxlabs/ted-tender-radar',
        actorId: '0o2S2k0fq0GlOAw9N',
        idPrefix: 'ted',
        sources: ['TED'],
        classificationField: 'cpvCodes',
        officialName: 'TED (Tenders Electronic Daily)',
        requiresSamApiKey: false,
    },
    UK: {
        code: 'UK',
        actorName: 'laxlabs/uk-tender-radar',
        actorId: 'eRrVN0fkhAiQSgd2x',
        idPrefix: 'uk',
        sources: ['UK_FTS', 'UK_CF'],
        classificationField: 'cpvCodes',
        officialName: 'UK Find a Tender and Contracts Finder',
        requiresSamApiKey: false,
    },
    FR: {
        code: 'FR',
        actorName: 'laxlabs/france-tender-radar',
        actorId: '4e8DRvZ517src6axC',
        idPrefix: 'fr',
        sources: ['FR_BOAMP'],
        classificationField: 'cpvCodes',
        officialName: 'France BOAMP',
        requiresSamApiKey: false,
    },
    US: {
        code: 'US',
        actorName: 'laxlabs/sam-gov-tender-radar',
        actorId: 'lcTT7uqgPArTL6Y5m',
        idPrefix: 'sam',
        sources: ['SAM'],
        classificationField: 'naicsCodes',
        officialName: 'SAM.gov Contract Opportunities',
        requiresSamApiKey: true,
    },
};

const REGION_ALIASES: Record<string, RegionCode> = {
    EU: 'EU',
    TED: 'EU',
    EUROPE: 'EU',
    'TED-EU': 'EU',
    UK: 'UK',
    GB: 'UK',
    'UNITED-KINGDOM': 'UK',
    'UNITED_KINGDOM': 'UK',
    FR: 'FR',
    FRANCE: 'FR',
    BOAMP: 'FR',
    'FR-BOAMP': 'FR',
    US: 'US',
    USA: 'US',
    SAM: 'US',
    SAMGOV: 'US',
    'SAM.GOV': 'US',
    'SAM-GOV': 'US',
};

export function normalizeRegion(value: string): RegionCode {
    const key = value.trim().toUpperCase().replace(/\s+/g, '-');
    const code = REGION_ALIASES[key];
    if (!code) {
        throw new Error(
            `Unknown region "${value}". Use one of: EU (TED), UK, FR (BOAMP), US (SAM.gov).`,
        );
    }
    return code;
}

export function regionOf(code: RegionCode): RegionConfig {
    return REGIONS[code];
}

export interface ParsedTenderId {
    region: RegionConfig;
    sourceNoticeId: string;
    canonicalId: string;
}

/**
 * Parse a UnifiedTender id such as ted:810844-2026, uk:ocds-h6vhtk-065411,
 * fr:26-113019, or sam:<noticeId>.
 */
export function parseTenderId(raw: string): ParsedTenderId {
    const trimmed = raw.trim();
    const sep = trimmed.indexOf(':');
    if (sep <= 0 || sep === trimmed.length - 1) {
        throw new Error(
            `Invalid tender id "${trimmed}". Expected a UnifiedTender id such as ted:810844-2026, uk:<ocid>, fr:<idweb>, or sam:<noticeId>.`,
        );
    }
    const prefix = trimmed.slice(0, sep).toLowerCase();
    const sourceNoticeId = trimmed.slice(sep + 1).trim();
    if (!sourceNoticeId) {
        throw new Error(`Invalid tender id "${trimmed}": missing the notice id after the colon.`);
    }
    const region = Object.values(REGIONS).find((item) => item.idPrefix === prefix);
    if (!region) {
        throw new Error(
            `Unknown tender id prefix "${prefix}". Supported prefixes: ted, uk, fr, sam.`,
        );
    }
    return {
        region,
        sourceNoticeId,
        canonicalId: `${region.idPrefix}:${sourceNoticeId}`,
    };
}
