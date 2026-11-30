/** Public store URL of this Actor. */
export const ACTOR_URL = 'https://apify.com/laxlabs/tender-radar-mcp';

/**
 * Public privacy / removal-request address, approved 30/11/2026.
 * Appears in the README Privacy note only, never in notices, logs or MCP output.
 */
export const PUBLIC_PRIVACY_EMAIL = 'whitesqualll+privacy@gmail.com';

/** Link used in notices, logs and MCP output (same pattern as Crossref). */
export const PRIVACY_NOTICE_URL = `${ACTOR_URL}#privacy-note`;

/** One-line privacy pointer for notices and logs. No e-mail, no Issues tab. */
export const PRIVACY_NOTICE = `Privacy: ${PRIVACY_NOTICE_URL}`;
