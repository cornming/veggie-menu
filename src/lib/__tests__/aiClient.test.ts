import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AI_PRESETS,
  callChatCompletion,
  fetchAvailableModels,
  resolveChatEndpoint,
  resolveModelsEndpoint,
} from '../aiClient';

describe('aiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('includes Gemini (gemini-4-hydrogen) and Azure presets with selectable model lists', () => {
    const gemini = AI_PRESETS.find((p) => p.id === 'gemini');
    expect(gemini).toBeDefined();
    expect(gemini?.suggestedModel).toBe('gemini-4-hydrogen');
    expect(gemini?.models.length).toBeGreaterThan(0);

    const azure = AI_PRESETS.find((p) => p.id === 'azure');
    expect(azure).toBeDefined();
    expect(azure?.suggestedModel).toBe('gpt-4.1');
    expect(azure?.models.length).toBeGreaterThan(0);
  });

  it('normalizes Gemini base URL shortcuts to OpenAI-compatible chat/completions and models endpoints', () => {
    expect(resolveChatEndpoint('https://generativelanguage.googleapis.com')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    );
    expect(resolveChatEndpoint('https://generativelanguage.googleapis.com/v1beta/openai/')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    );

    expect(resolveModelsEndpoint('https://generativelanguage.googleapis.com')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    );
    expect(resolveModelsEndpoint('https://generativelanguage.googleapis.com/v1beta')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    );
    expect(resolveModelsEndpoint('https://api.openai.com/v1/chat/completions')).toBe(
      'https://api.openai.com/v1/models',
    );
    expect(resolveModelsEndpoint('https://api.openai.com/v1/')).toBe(
      'https://api.openai.com/v1/models',
    );
  });

  it('sends api-key header instead of Authorization for Azure endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '連線成功' } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const reply = await callChatCompletion(
      {
        presetId: 'azure',
        baseUrl: 'https://demo-resource.openai.azure.com/openai/v1',
        apiKey: 'secret-azure-key',
        model: 'gpt-4.1',
      },
      [{ role: 'user', content: 'hi' }],
      false,
    );

    expect(reply).toBe('連線成功');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://demo-resource.openai.azure.com/openai/v1/chat/completions');
    const headers = init.headers as Record<string, string>;
    expect(headers['api-key']).toBe('secret-azure-key');
    expect(headers.Authorization).toBeUndefined();
  });

  it('falls back to /api/ai-proxy when browser fetch throws CORS error', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '連線成功' } }],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const reply = await callChatCompletion(
      {
        presetId: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: 'AIza-test-key',
        model: 'gemini-2.5-flash',
      },
      [{ role: 'user', content: 'hi' }],
      false,
    );

    expect(reply).toBe('連線成功');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [proxyUrl, proxyInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(proxyUrl).toBe('/api/ai-proxy');
    const body = JSON.parse(String(proxyInit.body)) as {
      endpoint: string;
      apiKey: string;
      useAzureHeader: boolean;
    };
    expect(body.endpoint).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    );
    expect(body.apiKey).toBe('AIza-test-key');
    expect(body.useAzureHeader).toBe(false);
  });

  it('fetches models, strips models/ prefix, filters non-chat models, and falls back to /api/ai-proxy GET on CORS', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: 'models/text-embedding-004' },
            { id: 'models/imagen-4.0-generate' },
            { id: 'models/gemini-3.8-flash' },
            { id: 'models/gemini-4-hydrogen' },
            { id: 'models/gemini-4-hydrogen' },
          ],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const models = await fetchAvailableModels({
      presetId: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      apiKey: 'AIza-test-key',
      model: 'gemini-4-hydrogen',
    });

    expect(models).toEqual(['gemini-4-hydrogen', 'gemini-3.8-flash']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [proxyUrl, proxyInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(proxyUrl).toBe('/api/ai-proxy');
    const body = JSON.parse(String(proxyInit.body)) as {
      endpoint: string;
      method: string;
      apiKey: string;
    };
    expect(body.endpoint).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    );
    expect(body.method).toBe('GET');
    expect(body.apiKey).toBe('AIza-test-key');
  });
});
