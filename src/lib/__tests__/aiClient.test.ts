import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_PRESETS, callChatCompletion } from '../aiClient';

describe('aiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('includes Azure AI Foundry / Azure OpenAI preset', () => {
    const azure = AI_PRESETS.find((p) => p.id === 'azure');
    expect(azure).toBeDefined();
    expect(azure?.suggestedModel).toBe('gpt-4.1');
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
});
