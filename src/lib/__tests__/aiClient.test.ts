import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AI_PRESETS,
  callChatCompletion,
  fetchAvailableModels,
  generateDishIllustration,
  generateMenuBatch,
  getSuggestedImageModelForConfig,
  groupModelOptions,
  isLikelyImageCapableModel,
  resolveChatEndpoint,
  resolveImageEndpoint,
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

  it('groups models into deterministic categories for optgroup rendering', () => {
    const groups = groupModelOptions(
      [
        { id: 'custom-deployment', label: 'custom-deployment' },
        { id: 'gpt-4o-mini', label: 'gpt-4o-mini' },
        { id: 'gemma-3-27b-it', label: 'gemma-3-27b-it' },
        { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash' },
        { id: 'gemini-4-neon', label: 'gemini-4-neon' },
        { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（推薦）' },
        { id: 'gemini-4-hydrogen', label: 'duplicate-should-be-ignored' },
      ],
      ['gemini-4-hydrogen'],
    );

    expect(groups.map((g) => g.label)).toEqual([
      '推薦模型',
      'Gemini 4 系列',
      'Gemini 3 系列',
      'Gemma 系列',
      'OpenAI / GPT 系列',
      '其他模型',
    ]);
    expect(groups[0].models.map((m) => m.id)).toEqual(['gemini-4-hydrogen']);
    expect(groups[1].models.map((m) => m.id)).toEqual(['gemini-4-neon']);
    expect(groups[2].models.map((m) => m.id)).toEqual(['gemini-3.8-flash']);
    expect(groups[3].models.map((m) => m.id)).toEqual(['gemma-3-27b-it']);
    expect(groups[4].models.map((m) => m.id)).toEqual(['gpt-4o-mini']);
    expect(groups[5].models.map((m) => m.id)).toEqual(['custom-deployment']);
  });

  it('aborts AI menu batch generation immediately without retrying when signal aborts', async () => {
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const sig = init?.signal;
        if (sig?.aborted) {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
          return;
        }
        sig?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const promise = generateMenuBatch(
      {
        presetId: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: 'AIza-test-key',
        model: 'gemini-4-hydrogen',
      },
      {
        dietType: 'vegan',
        meals: ['lunch'],
        servings: 2,
        avoid: [],
        prompt: '',
        timeLimit: 0,
        budget: 'normal',
        goals: [],
        dishesPerMeal: 'auto',
      },
      1,
      1,
      '2026-12-01',
      { signal: controller.signal },
    );

    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('detects image-capable models and suggests provider-specific image models', () => {
    expect(isLikelyImageCapableModel('gemini-3.1-flash-image')).toBe(true);
    expect(isLikelyImageCapableModel('gpt-image-1-mini')).toBe(true);
    expect(isLikelyImageCapableModel('black-forest-labs/flux.2-pro')).toBe(true);
    expect(isLikelyImageCapableModel('gemini-4-hydrogen')).toBe(false);
    expect(isLikelyImageCapableModel('gpt-4o-mini')).toBe(false);

    expect(
      getSuggestedImageModelForConfig({
        presetId: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: '',
        model: 'gemini-4-hydrogen',
      }),
    ).toBe('gemini-3.1-flash-image');

    expect(
      getSuggestedImageModelForConfig({
        presetId: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: '',
        model: 'google/gemini-4-hydrogen',
      }),
    ).toBe('google/gemini-3.1-flash-image');

    expect(
      getSuggestedImageModelForConfig({
        presetId: 'ollama',
        baseUrl: 'http://localhost:11434/v1',
        apiKey: '',
        model: 'qwen2.5:7b',
      }),
    ).toBe('');
  });

  it('resolves image endpoints for Gemini native, OpenRouter chat, and OpenAI images', () => {
    expect(
      resolveImageEndpoint(
        'https://generativelanguage.googleapis.com/v1beta/openai',
        'gemini-3.1-flash-image',
      ),
    ).toEqual({
      kind: 'gemini_native',
      endpoint:
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent',
      useGoogleKeyHeader: true,
    });

    expect(
      resolveImageEndpoint('https://openrouter.ai/api/v1', 'google/gemini-3.1-flash-image'),
    ).toEqual({
      kind: 'openrouter_chat',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      useGoogleKeyHeader: false,
    });

    expect(resolveImageEndpoint('https://api.openai.com/v1', 'gpt-image-1-mini')).toEqual({
      kind: 'openai_images',
      endpoint: 'https://api.openai.com/v1/images/generations',
      useGoogleKeyHeader: false,
    });
  });

  it('generates dish illustrations across Gemini, OpenRouter, and OpenAI and surfaces guidance on error', async () => {
    const sampleDish = {
      name: '香煎板豆腐',
      desc: '外酥內嫩',
      ingredients: ['板豆腐 1塊', '醬油 1大匙'],
    };

    const geminiFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', geminiFetch);

    const geminiUrl = await generateDishIllustration(
      {
        presetId: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: 'AIza-key',
        model: 'gemini-4-hydrogen',
        imageModel: 'gemini-3.1-flash-image',
      },
      sampleDish,
      'vegan',
    );
    expect(geminiUrl).toBe('data:image/png;base64,QUJD');
    const [gUrl, gInit] = geminiFetch.mock.calls[0] as [string, RequestInit];
    expect(gUrl).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent',
    );
    expect((gInit.headers as Record<string, string>)['x-goog-api-key']).toBe('AIza-key');

    const orFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              images: [{ image_url: { url: 'data:image/jpeg;base64,WVlZ' } }],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', orFetch);

    const orUrl = await generateDishIllustration(
      {
        presetId: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: 'sk-or-test',
        model: 'google/gemini-4-hydrogen',
        imageModel: 'google/gemini-3.1-flash-image',
      },
      sampleDish,
      'vegan',
    );
    expect(orUrl).toBe('data:image/jpeg;base64,WVlZ');

    const oaFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [{ b64_json: 'T0FB' }],
      }),
    });
    vi.stubGlobal('fetch', oaFetch);

    const oaUrl = await generateDishIllustration(
      {
        presetId: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-openai-test',
        model: 'gpt-4o-mini',
        imageModel: 'gpt-image-1-mini',
      },
      sampleDish,
      'vegan',
    );
    expect(oaUrl).toBe('data:image/png;base64,T0FB');

    await expect(
      generateDishIllustration(
        {
          presetId: 'gemini',
          baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
          apiKey: 'AIza-key',
          model: 'gemini-4-hydrogen',
          imageModel: '',
        },
        sampleDish,
        'vegan',
      ),
    ).rejects.toThrow('尚未設定「料理示意圖生圖模型」');

    const noImageFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: 'text only' } }] }),
    });
    vi.stubGlobal('fetch', noImageFetch);

    await expect(
      generateDishIllustration(
        {
          presetId: 'openrouter',
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: 'sk-or-test',
          model: 'google/gemini-4-hydrogen',
          imageModel: 'openai/gpt-4o-mini',
        },
        sampleDish,
        'vegan',
      ),
    ).rejects.toThrow('可能不支援產生圖片');
  });
});
