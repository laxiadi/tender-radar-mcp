import type { RegionCode } from './regions.js';

export interface SearchTendersInput {
    region: string;
    keywords?: string | string[];
    /** CPV codes (EU, UK, France). Ignored for US. */
    cpvCodes?: string | string[];
    /** NAICS codes (US / SAM.gov). Ignored for EU, UK, France. */
    naicsCodes?: string | string[];
    /** Inclusive publication date, YYYY-MM-DD. */
    publishedFrom?: string;
    /** Inclusive publication date, YYYY-MM-DD. */
    publishedTo?: string;
    /** Maximum results to return (1–100). Default 20. */
    limit?: number;
    /** Only tenders still open. Default true. */
    onlyOpen?: boolean;
    /**
     * Your own SAM.gov API key. Required when region is US.
     * Never logged. LAX Labs does not receive or store this key.
     */
    samApiKey?: string;
}

export interface GetTenderDetailsInput {
    /** Unified Tender Radar id, e.g. ted:810844-2026. */
    id: string;
    /** Required when the id is a SAM.gov notice (prefix sam:). */
    samApiKey?: string;
}

export interface ActorRunResult {
    runId: string;
    status: string;
    items: Record<string, unknown>[];
}

export interface ActorRunner {
    runActor(actorRef: string, input: Record<string, unknown>): Promise<ActorRunResult>;
}

/** Compact MCP view of a UnifiedTender record. Extra dataset fields are dropped. */
export const TENDER_FIELDS = [
    'schemaVersion',
    'id',
    'source',
    'sourceNoticeId',
    'noticeType',
    'stage',
    'title',
    'titleOriginal',
    'originalLanguage',
    'description',
    'buyerName',
    'buyerCity',
    'buyerCountry',
    'buyerProfileUrl',
    'cpvCodes',
    'mainCpv',
    'contractNature',
    'procedureType',
    'placeOfPerformance',
    'naicsCodes',
    'pscCode',
    'setAside',
    'setAsideCode',
    'solicitationNumber',
    'estimatedValue',
    'currency',
    'publicationDate',
    'submissionDeadline',
    'deadlines',
    'isOpen',
    'award',
    'dnb_attribution',
    'noticeUrl',
    'pdfUrl',
    'relevanceScore',
    'relevanceReasons',
    'matchedKeywords',
    'matchedCpv',
    'matchedNaics',
    'ai_summary',
    'ai_relevanceScore',
    'ai_relevanceReason',
    'ai_keyRequirements',
    'ai_generated',
    'ai_model',
    'ai_generated_at',
    'source_attribution',
    'scrapedAt',
] as const;

export type TenderField = (typeof TENDER_FIELDS)[number];

export interface SearchTendersResult {
    region: RegionCode;
    actor: string;
    runId: string;
    count: number;
    tenders: Record<string, unknown>[];
    /** Always the public #privacy-note link. Never an e-mail. */
    privacy: string;
}

export interface GetTenderDetailsResult {
    found: boolean;
    id: string;
    region?: RegionCode;
    actor?: string;
    runId?: string;
    tender?: Record<string, unknown>;
    message?: string;
    /** Always the public #privacy-note link. Never an e-mail. */
    privacy: string;
}

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;
export const DEFAULT_RUN_TIMEOUT_SECS = 240;
