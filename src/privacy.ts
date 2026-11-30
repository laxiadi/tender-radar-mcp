/**
 * Secret handling for the MCP server.
 * Never log tokens, API keys, or Authorization headers.
 * Values passed in are compared as exact substrings and replaced with [secret].
 * process.env.APIFY_TOKEN and process.env.SAM_API_KEY are always treated as secrets,
 * even when they were not passed in options or tool arguments.
 */

const SECRET_KEYS = new Set([
    'token',
    'apify_token',
    'authorization',
    'samapikey',
    'samcredentials',
    'x-api-key',
    'api_key',
    'apikey',
    'secret',
    'password',
    'bearer',
]);

/** Environment variable names whose values must never appear in logs or errors. */
const ENV_SECRET_NAMES = ['APIFY_TOKEN', 'SAM_API_KEY'] as const;

export function collectProcessEnvSecrets(): string[] {
    const found: string[] = [];
    for (const name of ENV_SECRET_NAMES) {
        const value = process.env[name];
        if (typeof value === 'string' && value.length > 0) {
            found.push(value);
        }
    }
    return found;
}

export function collectSecretValues(input: unknown, extras: string[] = []): string[] {
    const found: string[] = [
        ...collectProcessEnvSecrets(),
        ...extras.filter((v) => typeof v === 'string' && v.length > 0),
    ];
    const visit = (value: unknown, key?: string): void => {
        if (value == null) return;
        if (typeof value === 'string') {
            if (key && SECRET_KEYS.has(key.toLowerCase()) && value.length > 0) {
                found.push(value);
                // Also scrub a Bearer-prefixed form.
                if (value.toLowerCase().startsWith('bearer ')) {
                    found.push(value.slice(7).trim());
                }
            }
            return;
        }
        if (Array.isArray(value)) {
            for (const item of value) visit(item, key);
            return;
        }
        if (typeof value === 'object') {
            for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
                visit(v, k);
            }
        }
    };
    visit(input);
    // Longest first so a token is not left partially visible inside a longer string.
    return [...new Set(found)].sort((a, b) => b.length - a.length);
}

export function scrubSecrets(text: string, secretValues: string[] = []): string {
    let out = text;
    for (const secret of secretValues) {
        if (!secret) continue;
        if (out.includes(secret)) {
            out = out.split(secret).join('[secret]');
        }
    }
    // Belt and braces for common header / env typo leaks.
    out = out.replace(/Bearer\s+[A-Za-z0-9._\-~+/=]+/gi, 'Bearer [secret]');
    out = out.replace(/apify_api_[A-Za-z0-9]+/gi, '[secret]');
    return out;
}

export function errorMessage(error: unknown, secretValues: string[] = []): string {
    const secrets = collectSecretValues(undefined, secretValues);
    if (error instanceof Error) return scrubSecrets(error.message, secrets);
    return scrubSecrets(String(error), secrets);
}
