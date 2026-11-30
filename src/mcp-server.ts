import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult, ReadResourceResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { PRIVACY_NOTICE } from './constants.js';
import { errorMessage, collectSecretValues } from './privacy.js';
import { getTenderDetails, searchTenders, type ToolDeps } from './tools.js';

export const SERVER_NAME = 'laxlabs-tender-radar-mcp';
export const SERVER_VERSION = '0.1.2';

const regionSchema = z
    .string()
    .min(2)
    .describe('Region to search: EU (TED), UK, FR (BOAMP), or US (SAM.gov). Aliases such as TED, BOAMP, SAM are accepted.');

const keywordsSchema = z
    .union([z.string(), z.array(z.string())])
    .optional()
    .describe('Keywords to match in the title or description. A single string or a list.');

const codesSchema = z
    .union([z.string(), z.array(z.string())])
    .optional();

function jsonResult(payload: unknown): CallToolResult {
    const text = JSON.stringify(payload, null, 2);
    return {
        content: [{ type: 'text', text }],
    };
}

function errorResult(error: unknown, secrets: string[]): CallToolResult {
    const message = errorMessage(error, secrets);
    return {
        isError: true,
        content: [{ type: 'text', text: message }],
    };
}

export function createMcpServer(deps: ToolDeps): McpServer {
    const server = new McpServer(
        { name: SERVER_NAME, version: SERVER_VERSION },
        { capabilities: { logging: {} } },
    );

    server.registerTool(
        'search_tenders',
        {
            description:
                'Search public procurement notices in one region and return a normalized Tender Radar schema. ' +
                'EU uses TED (Tenders Electronic Daily), UK uses Find a Tender and Contracts Finder, ' +
                'FR uses BOAMP, US uses SAM.gov (set SAM_API_KEY in the environment; do not paste the key into chat). ' +
                'At least one filter is required: keywords, classification codes, or a publication date range. ' +
                'An unfiltered search is rejected because it still starts a paid Actor run. ' +
                'This starts a run of the matching LAX Labs Actor in your Apify account; you pay for that run. ' +
                'The wrapped run is stopped when the tool wait (default 240 seconds) ends. ' +
                'Unofficial; not affiliated with the official sources. Personal names and contact details are filtered (best effort).',
            inputSchema: {
                region: regionSchema,
                keywords: keywordsSchema,
                cpvCodes: codesSchema.describe('CPV codes for EU, UK or France. Ignored for US.'),
                naicsCodes: codesSchema.describe('NAICS codes for US / SAM.gov. Ignored for other regions.'),
                publishedFrom: z.string().optional().describe('Inclusive publication start date (YYYY-MM-DD).'),
                publishedTo: z.string().optional().describe('Inclusive publication end date (YYYY-MM-DD).'),
                limit: z.number().int().optional().describe('Maximum results to return (1–100). Default 20.'),
                onlyOpen: z.boolean().optional().describe('If true (default), only tenders still open for submission.'),
                samApiKey: z
                    .string()
                    .optional()
                    .describe(
                        'Discouraged. A SAM.gov API key passed here can appear in the conversation. ' +
                            'Set SAM_API_KEY in the MCP client environment instead. Accepted only as a fallback when the environment variable is unset.',
                    ),
            },
        },
        async (args): Promise<CallToolResult> => {
            const secrets = collectSecretValues(args);
            try {
                const result = await searchTenders(args, deps);
                return jsonResult(result);
            } catch (error) {
                return errorResult(error, secrets);
            }
        },
    );

    server.registerTool(
        'get_tender_details',
        {
            description:
                'Fetch one public tender by its Tender Radar id (ted:…, uk:…, fr:…, or sam:…). ' +
                'Starts a short run of the matching LAX Labs Actor in your Apify account. ' +
                'The wrapped run is stopped when the tool wait (default 240 seconds) ends. ' +
                'For SAM.gov notices, set SAM_API_KEY in the MCP client environment. Do not paste the key into chat.',
            inputSchema: {
                id: z
                    .string()
                    .min(4)
                    .describe('Unified Tender Radar id, for example ted:810844-2026, uk:ocds-h6vhtk-065411, fr:26-113019, or sam:<noticeId>.'),
                samApiKey: z
                    .string()
                    .optional()
                    .describe(
                        'Discouraged. A SAM.gov API key passed here can appear in the conversation. ' +
                            'Set SAM_API_KEY in the MCP client environment instead. Accepted only as a fallback when the environment variable is unset.',
                    ),
            },
        },
        async (args): Promise<CallToolResult> => {
            const secrets = collectSecretValues(args);
            try {
                const result = await getTenderDetails(args, deps);
                return jsonResult(result);
            } catch (error) {
                return errorResult(error, secrets);
            }
        },
    );

    server.registerResource(
        'tender-radar-info',
        'tender-radar://info',
        { mimeType: 'text/plain' },
        async (): Promise<ReadResourceResult> => {
            return {
                contents: [
                    {
                        uri: 'tender-radar://info',
                        text:
                            'LAX Labs Tender Radar MCP. Unofficial tools for public procurement notices from TED, ' +
                            'UK Find a Tender / Contracts Finder, France BOAMP, and SAM.gov. ' +
                            'Not affiliated with or endorsed by those official sources. ' +
                            'Tools: search_tenders, get_tender_details. ' +
                            'Personal names and contact details are filtered (best effort). ' +
                            PRIVACY_NOTICE,
                    },
                ],
            };
        },
    );

    return server;
}
