// Builds request options for any OpenAI-compatible API.
// Set OPENAI_BASE_URL (for example https://www.freeai.com/api/v1) to change the
// provider without touching the controllers. Defaults to the OpenAI API.

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

const getOpenAIBaseUrl = () =>
    String(process.env.OPENAI_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');

// apiPath is relative to the base URL, for example '/chat/completions'.
// A legacy '/v1/...' path is accepted: its '/v1' prefix is dropped so the path
// never repeats the base URL version.
const getOpenAIEndpoint = (apiPath) => {
    const base = new URL(getOpenAIBaseUrl());
    const cleanPath = String(apiPath || '').replace(/^\/v1(?=\/)/, '');
    return {
        protocol: base.protocol,
        hostname: base.hostname,
        port: base.port || undefined,
        path: `${base.pathname.replace(/\/+$/, '')}${cleanPath}`,
    };
};

module.exports = { getOpenAIBaseUrl, getOpenAIEndpoint };
