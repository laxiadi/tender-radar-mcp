import { PRIVACY_NOTICE } from './constants.js';
import { collectSecretValues } from './privacy.js';
import { mapDetailsToActor, mapSearchToActor } from './mapping.js';
import { normalizeTender, pickExactTender } from './normalize.js';
import type {
    ActorRunner,
    GetTenderDetailsInput,
    GetTenderDetailsResult,
    SearchTendersInput,
    SearchTendersResult,
} from './types.js';

export interface ToolDeps {
    runner: ActorRunner;
}

export async function searchTenders(
    raw: SearchTendersInput,
    deps: ToolDeps,
): Promise<SearchTendersResult> {
    const mapped = mapSearchToActor(raw);
    // Collect secrets so a later log or error cannot leak the SAM key.
    collectSecretValues(mapped.input);
    const result = await deps.runner.runActor(mapped.actorRef, mapped.input);
    const tenders = result.items.map((item) => normalizeTender(item)).slice(0, mapped.limit);
    return {
        region: mapped.region.code,
        actor: mapped.region.actorName,
        runId: result.runId,
        count: tenders.length,
        tenders,
        privacy: PRIVACY_NOTICE,
    };
}

export async function getTenderDetails(
    raw: GetTenderDetailsInput,
    deps: ToolDeps,
): Promise<GetTenderDetailsResult> {
    const mapped = mapDetailsToActor(raw);
    const result = await deps.runner.runActor(mapped.actorRef, mapped.input);
    const tender = pickExactTender(result.items, mapped.canonicalId, mapped.sourceNoticeId);
    if (!tender) {
        return {
            found: false,
            id: mapped.canonicalId,
            region: mapped.region.code,
            actor: mapped.region.actorName,
            runId: result.runId,
            message:
                'No matching notice was returned by the wrapped Actor. The id may be wrong, the notice may have been removed, or a keyword lookup may not have found it. Try search_tenders with a date range.',
            privacy: PRIVACY_NOTICE,
        };
    }
    return {
        found: true,
        id: String(tender.id ?? mapped.canonicalId),
        region: mapped.region.code,
        actor: mapped.region.actorName,
        runId: result.runId,
        tender,
        privacy: PRIVACY_NOTICE,
    };
}
