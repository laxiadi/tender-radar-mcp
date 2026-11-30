import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ACTOR_URL, PRIVACY_NOTICE, PRIVACY_NOTICE_URL, PUBLIC_PRIVACY_EMAIL } from '../src/constants.js';
import { getTenderDetails, searchTenders } from '../src/tools.js';
import type { ActorRunner } from '../src/types.js';
import { tedTender } from './fixtures/tenders.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NOTICE_URL = 'https://apify.com/laxlabs/tender-radar-mcp#privacy-note';
const retiredPlaceholder = ['PRIVACY', 'CONTACT', 'PLACEHOLDER'].join('_');
const ORIT_24F =
    'For privacy questions, objections or removal requests, e-mail whitesqualll+privacy@gmail.com. We reply within one month at the latest. Please do not post personal data in the Issues tab; it is public and is for non-personal topics only.';

const runner: ActorRunner = {
    async runActor() {
        return { runId: 'run-privacy', status: 'SUCCEEDED', items: [tedTender] };
    },
};

describe('privacy contact pattern (אורית 2.4(ו), 30/11/2026)', () => {
    it('F1: notices and tool results point at #privacy-note, have no e-mail, and do not refer to the Issues tab', () => {
        expect(ACTOR_URL).toBe('https://apify.com/laxlabs/tender-radar-mcp');
        expect(PRIVACY_NOTICE_URL).toBe(NOTICE_URL);
        expect(PRIVACY_NOTICE).toBe(`Privacy: ${NOTICE_URL}`);
        expect(PRIVACY_NOTICE).not.toContain('@');
        expect(PRIVACY_NOTICE).not.toContain(PUBLIC_PRIVACY_EMAIL);
        expect(PRIVACY_NOTICE).not.toMatch(/Issues tab/i);
        expect(PRIVACY_NOTICE).not.toContain('/issues');
        expect(PUBLIC_PRIVACY_EMAIL).toBe('whitesqualll+privacy@gmail.com');
    });

    it('search_tenders and get_tender_details attach the same privacy line, never an e-mail', async () => {
        const search = await searchTenders({ region: 'EU', keywords: ['laboratory'] }, { runner });
        expect(search.privacy).toBe(PRIVACY_NOTICE);
        expect(JSON.stringify(search)).not.toContain('@');
        expect(JSON.stringify(search)).not.toMatch(/Issues tab/i);

        const details = await getTenderDetails({ id: 'ted:810844-2026' }, { runner });
        expect(details.privacy).toBe(PRIVACY_NOTICE);
        expect(JSON.stringify(details)).not.toContain(PUBLIC_PRIVACY_EMAIL);
    });

    it('F2: README uses Orit 2.4(f) wording, the #privacy-note heading, and keeps Issues for support only', () => {
        const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
        expect(readme).toContain('<a id="privacy-note"></a>');
        expect(readme).toMatch(/## Privacy note/);
        expect(readme).toContain(ORIT_24F);
        expect(readme).toContain(PUBLIC_PRIVACY_EMAIL);
        expect(readme).toContain(PRIVACY_NOTICE_URL);
        expect(readme).toContain(`Privacy: ${PRIVACY_NOTICE_URL}`);
        expect(readme).toMatch(/Questions, bugs or feature requests: open an issue on the Actor's \*\*Issues\*\* tab/);
        expect(readme).not.toMatch(/removal requests, open an issue on the Actor's \*\*Issues\*\* tab/i);
        expect(readme).not.toMatch(/open an issue on this Actor's \*\*Issues\*\* tab; we will remove/i);
        expect(readme).not.toContain('https://apify.com/laxlabs/tender-radar-mcp/issues');
        expect(readme).not.toContain(retiredPlaceholder);
        expect(readme).not.toContain('example.invalid');
        expect(readme).not.toContain('laxiadi@');
        expect(readme).toContain('Unofficial MCP server by **LAX Labs**. Not affiliated with or endorsed by');
        const privacyLine = readme.split('\n').find((line) => line.includes('"privacy": "Privacy:')) ?? '';
        expect(privacyLine).toContain(PRIVACY_NOTICE_URL);
        expect(privacyLine).not.toContain(PUBLIC_PRIVACY_EMAIL);
        expect(privacyLine).not.toContain('/issues');
        const emailOccurrences = readme.split(PUBLIC_PRIVACY_EMAIL).length - 1;
        expect(emailOccurrences).toBe(1);
    });

    it('src notices do not contain the public e-mail or an Issues-tab referral', () => {
        const constants = readFileSync(join(ROOT, 'src/constants.ts'), 'utf8');
        expect(constants).toContain(`export const PUBLIC_PRIVACY_EMAIL = '${PUBLIC_PRIVACY_EMAIL}'`);
        expect(constants).toContain("Appears in the README Privacy note only");
        expect(PRIVACY_NOTICE).not.toContain(PUBLIC_PRIVACY_EMAIL);
        for (const rel of ['src/mcp-server.ts', 'src/main.ts', 'src/http.ts', 'src/tools.ts']) {
            const text = readFileSync(join(ROOT, rel), 'utf8');
            expect(text, rel).not.toContain(PUBLIC_PRIVACY_EMAIL);
            expect(text, rel).not.toMatch(/Actor Issues tab/i);
            expect(text, rel).not.toContain(retiredPlaceholder);
        }
    });
});
