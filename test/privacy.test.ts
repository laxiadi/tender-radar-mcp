import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectProcessEnvSecrets, collectSecretValues, errorMessage, scrubSecrets } from '../src/privacy.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('privacy scrubbing', () => {
    it('collects nested API keys and tokens', () => {
        const secrets = collectSecretValues(
            { samCredentials: { apiKey: 'super-secret-sam' }, other: 'ok' },
            ['apify_api_ABCDEF'],
        );
        expect(secrets).toContain('super-secret-sam');
        expect(secrets).toContain('apify_api_ABCDEF');
        expect(secrets).not.toContain('ok');
    });

    it('replaces secret values and Bearer tokens in error text', () => {
        const text = scrubSecrets(
            'Authorization: Bearer apify_api_ABCDEF failed for key super-secret-sam',
            ['apify_api_ABCDEF', 'super-secret-sam'],
        );
        expect(text).not.toContain('apify_api_ABCDEF');
        expect(text).not.toContain('super-secret-sam');
        expect(text).toContain('[secret]');
    });

    it('scrubs even when the value was not collected, if it looks like an Apify token', () => {
        const message = errorMessage(new Error('status 401 token=apify_api_XYZ999'));
        expect(message).not.toContain('apify_api_XYZ999');
        expect(message).toContain('[secret]');
    });

    it('always treats APIFY_TOKEN from the environment as a secret, even with no extras', () => {
        vi.stubEnv('APIFY_TOKEN', 'apify_api_ENVTOKENONLY');
        const collected = collectProcessEnvSecrets();
        expect(collected).toContain('apify_api_ENVTOKENONLY');
        const secrets = collectSecretValues({ keywords: ['lab'] }, []);
        expect(secrets).toContain('apify_api_ENVTOKENONLY');
        const message = errorMessage(new Error('failed with apify_api_ENVTOKENONLY in the body'));
        expect(message).not.toContain('apify_api_ENVTOKENONLY');
        expect(message).toContain('[secret]');
    });

    it('also scrubs SAM_API_KEY from the environment', () => {
        vi.stubEnv('SAM_API_KEY', 'env-sam-key-value');
        const message = errorMessage(new Error('upstream rejected key env-sam-key-value'));
        expect(message).not.toContain('env-sam-key-value');
        expect(message).toContain('[secret]');
    });
});
