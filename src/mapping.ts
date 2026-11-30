import { normalizeRegion, parseTenderId, regionOf, type RegionConfig } from './regions.js';
import {
    assertIsoDate,
    asStringList,
    parseLimit,
} from './normalize.js';
import {
    DEFAULT_LIMIT,
    MAX_LIMIT,
    type GetTenderDetailsInput,
    type SearchTendersInput,
} from './types.js';

export interface MappedActorCall {
    region: RegionConfig;
    actorRef: string;
    input: Record<string, unknown>;
    limit: number;
}

const FILTER_REQUIRED_MESSAGE =
    'search_tenders requires at least one filter: keywords, classification codes (cpvCodes for EU/UK/FR, or naicsCodes for US), or a publication date range (publishedFrom / publishedTo). An unfiltered search still starts a paid Actor run, so it is not allowed.';

const SAM_KEY_REQUIRED_SEARCH =
    'A SAM.gov API key is required for the US (SAM.gov) region. Set the SAM_API_KEY environment variable in your MCP client or shell. Do not paste the key into chat or into a tool argument. LAX Labs does not provide or store this key.';

const SAM_KEY_REQUIRED_DETAILS =
    'A SAM.gov API key is required for SAM.gov notices (id prefix sam:). Set the SAM_API_KEY environment variable in your MCP client or shell. Do not paste the key into chat or into a tool argument.';

/** Prefer SAM_API_KEY from the environment. An explicit argument is accepted as a fallback but is discouraged because it can appear in the conversation. */
export function resolveSamApiKey(explicit?: string): string | undefined {
    const fromEnv = process.env.SAM_API_KEY?.trim();
    if (fromEnv) return fromEnv;
    const fromArg = explicit?.trim();
    return fromArg || undefined;
}

export function assertSearchHasFilter(
    raw: SearchTendersInput,
    region: RegionConfig,
    publishedFrom?: string,
    publishedTo?: string,
): void {
    const keywords = asStringList(raw.keywords);
    const codes =
        region.classificationField === 'cpvCodes'
            ? asStringList(raw.cpvCodes)
            : asStringList(raw.naicsCodes);
    if (!keywords && !codes && !publishedFrom && !publishedTo) {
        throw new Error(FILTER_REQUIRED_MESSAGE);
    }
}

export function mapSearchToActor(raw: SearchTendersInput): MappedActorCall {
    const region = regionOf(normalizeRegion(raw.region));
    const limit = parseLimit(raw.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const keywords = asStringList(raw.keywords);
    const publishedFrom = assertIsoDate('publishedFrom', raw.publishedFrom);
    const publishedTo = assertIsoDate('publishedTo', raw.publishedTo);

    if (publishedFrom && publishedTo && publishedFrom > publishedTo) {
        throw new Error('publishedFrom must be on or before publishedTo.');
    }

    assertSearchHasFilter(raw, region, publishedFrom, publishedTo);

    const input: Record<string, unknown> = {
        maxResults: limit,
        onlyOpen: raw.onlyOpen ?? true,
        enableAi: false,
    };
    if (keywords) input.keywords = keywords;
    if (publishedFrom) input.publishedFrom = publishedFrom;
    if (publishedTo) input.publishedTo = publishedTo;

    if (region.classificationField === 'cpvCodes') {
        const cpv = asStringList(raw.cpvCodes);
        if (cpv) input.cpvCodes = cpv;
    } else {
        const naics = asStringList(raw.naicsCodes);
        if (naics) input.naicsCodes = naics;
    }

    if (region.requiresSamApiKey) {
        const key = resolveSamApiKey(raw.samApiKey);
        if (!key) {
            throw new Error(SAM_KEY_REQUIRED_SEARCH);
        }
        input.samCredentials = { apiKey: key };
    }

    return {
        region,
        actorRef: region.actorName,
        input,
        limit,
    };
}

export function mapDetailsToActor(raw: GetTenderDetailsInput): MappedActorCall & {
    canonicalId: string;
    sourceNoticeId: string;
} {
    const parsed = parseTenderId(raw.id);
    const region = parsed.region;
    const input: Record<string, unknown> = {
        keywords: [parsed.sourceNoticeId],
        maxResults: 10,
        onlyOpen: false,
        enableAi: false,
    };
    if (region.requiresSamApiKey) {
        const key = resolveSamApiKey(raw.samApiKey);
        if (!key) {
            throw new Error(SAM_KEY_REQUIRED_DETAILS);
        }
        input.samCredentials = { apiKey: key };
    }
    return {
        region,
        actorRef: region.actorName,
        input,
        limit: 10,
        canonicalId: parsed.canonicalId,
        sourceNoticeId: parsed.sourceNoticeId,
    };
}
