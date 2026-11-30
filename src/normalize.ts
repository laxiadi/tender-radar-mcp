import { TENDER_FIELDS } from './types.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function asStringList(value: string | string[] | undefined): string[] | undefined {
    if (value == null) return undefined;
    if (Array.isArray(value)) {
        const items = value.map((item) => String(item).trim()).filter(Boolean);
        return items.length ? items : undefined;
    }
    const single = value.trim();
    return single ? [single] : undefined;
}

export function parseLimit(value: number | undefined, fallback: number, max: number): number {
    if (value == null || Number.isNaN(value)) return fallback;
    const n = Math.floor(Number(value));
    if (n < 1) {
        throw new Error(`limit must be between 1 and ${max}.`);
    }
    return Math.min(n, max);
}

export function assertIsoDate(name: string, value: string | undefined): string | undefined {
    if (value == null || value === '') return undefined;
    const trimmed = value.trim();
    if (!ISO_DATE.test(trimmed)) {
        throw new Error(`${name} must be an ISO date (YYYY-MM-DD).`);
    }
    return trimmed;
}

/** Keep UnifiedTender fields only; drop Apify dataset metadata such as _id. */
export function normalizeTender(item: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const field of TENDER_FIELDS) {
        if (field in item) out[field] = item[field];
    }
    return out;
}

export function pickExactTender(
    items: Record<string, unknown>[],
    canonicalId: string,
    sourceNoticeId: string,
): Record<string, unknown> | undefined {
    const exact = items.find((item) => String(item.id ?? '') === canonicalId);
    if (exact) return normalizeTender(exact);
    const byNotice = items.find((item) => String(item.sourceNoticeId ?? '') === sourceNoticeId);
    if (byNotice) return normalizeTender(byNotice);
    return undefined;
}
