import {
  AiBatchResponseSchema,
  AiFridgeResponseSchema,
  AiFridgeVisionResponseSchema,
  AiRecipeResponseSchema,
  AiSingleDishResponseSchema,
} from './schemas';
import { DIET_RULES, MEAL_LABELS } from './dietRules';
import { VEGETARIAN_DIET_GUIDELINES } from './healthGuidelines';
import { compressDataUrlToJpeg } from './imageUtils';
import type {
  AiConfig,
  DietType,
  Dish,
  DishRecipe,
  FridgeMenuResult,
  FridgeScope,
  FridgeStrictMode,
  MealType,
  MenuDay,
  MenuSettings,
} from './types';

export interface AiPresetModel {
  id: string;
  label: string;
}

export interface AiModelGroup {
  label: string;
  models: AiPresetModel[];
}

export interface AiPreset {
  id: string;
  label: string;
  baseUrl: string;
  suggestedModel: string;
  models: AiPresetModel[];
  note: string;
  suggestedImageModel: string;
  imageModels: AiPresetModel[];
  imageNote: string;
}

export const AI_PRESETS: AiPreset[] = [
  {
    id: 'gemini',
    label: 'Google Gemini（免費額度優先）',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    suggestedModel: 'gemini-4-hydrogen',
    models: [
      { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（推薦・快速支援圖片）' },
      { id: 'gemini-4-neon', label: 'gemini-4-neon（高階快速）' },
      { id: 'gemini-4-carbon', label: 'gemini-4-carbon（旗艦推理）' },
      { id: 'gemini-4-argon', label: 'gemini-4-argon（深度推理）' },
      { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash（輕量快速）' },
    ],
    note: '可於 Google AI Studio 申請 API Key，支援瀏覽器直連；亦可點「讀取可用模型」載入最新清單。',
    suggestedImageModel: 'gemini-3.1-flash-image',
    imageModels: [
      { id: 'gemini-3.1-flash-image', label: 'gemini-3.1-flash-image（推薦・快速產圖）' },
      { id: 'gemini-2.5-flash-image', label: 'gemini-2.5-flash-image（輕量快速產圖）' },
      { id: 'gemini-3-pro-image', label: 'gemini-3-pro-image（高畫質精緻產圖）' },
    ],
    imageNote: '使用原生 Gemini 產圖模型，共用同一組 Gemini API Key 即可生成料理示意圖。',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    suggestedModel: 'gpt-4o-mini',
    models: [
      { id: 'gpt-4o-mini', label: 'gpt-4o-mini（平價・支援圖片）' },
      { id: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
      { id: 'gpt-4.1', label: 'gpt-4.1' },
    ],
    note: '需有 OpenAI API 儲值額度。',
    suggestedImageModel: 'gpt-image-1-mini',
    imageModels: [
      { id: 'gpt-image-1-mini', label: 'gpt-image-1-mini（推薦・平價產圖）' },
      { id: 'gpt-image-1', label: 'gpt-image-1（高畫質產圖）' },
    ],
    imageNote: '透過 OpenAI Images API 產生料理示意圖（依張數計費）。',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    suggestedModel: 'google/gemini-4-hydrogen',
    models: [
      { id: 'google/gemini-4-hydrogen', label: 'google/gemini-4-hydrogen（推薦）' },
      { id: 'google/gemini-3.8-flash', label: 'google/gemini-3.8-flash' },
      { id: 'openai/gpt-4o-mini', label: 'openai/gpt-4o-mini' },
    ],
    note: '單一 Key 可切換多種模型，支援瀏覽器直接呼叫。',
    suggestedImageModel: 'google/gemini-3.1-flash-image',
    imageModels: [
      { id: 'google/gemini-3.1-flash-image', label: 'google/gemini-3.1-flash-image（推薦）' },
      { id: 'google/gemini-2.5-flash-image', label: 'google/gemini-2.5-flash-image（平價快速）' },
      { id: 'openai/gpt-image-1-mini', label: 'openai/gpt-image-1-mini' },
    ],
    imageNote: '透過 OpenRouter 多模態端點產圖，請選擇支援圖片輸出的模型。',
  },
  {
    id: 'azure',
    label: 'Azure AI Foundry / Azure OpenAI',
    baseUrl: 'https://<資源名稱>.openai.azure.com/openai/v1',
    suggestedModel: 'gpt-4.1',
    models: [
      { id: 'gpt-4.1', label: 'gpt-4.1' },
      { id: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
      { id: 'gpt-4o-mini', label: 'gpt-4o-mini' },
    ],
    note: '請將 <資源名稱> 改為你的 Azure AI Foundry 資源名稱，模型請選或輸入你的 Deployment 名稱。',
    suggestedImageModel: 'gpt-image-1',
    imageModels: [
      { id: 'gpt-image-1', label: 'gpt-image-1（請改為您的生圖 Deployment 名稱）' },
    ],
    imageNote: '需先於 Azure AI Foundry 部署生圖模型（如 gpt-image-1）並填入對應 Deployment 名稱。',
  },
  {
    id: 'ollama',
    label: 'Ollama 本機模型',
    baseUrl: 'http://localhost:11434/v1',
    suggestedModel: 'qwen2.5:7b',
    models: [
      { id: 'qwen2.5:7b', label: 'qwen2.5:7b' },
      { id: 'llama3.2-vision', label: 'llama3.2-vision（支援圖片）' },
      { id: 'gemma3:12b', label: 'gemma3:12b' },
    ],
    note: '完全免費離線，需於本機啟動 Ollama 並允許 CORS（OLLAMA_ORIGINS=*）。',
    suggestedImageModel: '',
    imageModels: [],
    imageNote:
      'Ollama 本機目前以文字／視覺理解為主，大多不支援產圖；如需生成料理示意圖，建議切換為 Google Gemini、OpenAI 或 OpenRouter。',
  },
];

export const DEFAULT_AI_CONFIG: AiConfig = {
  presetId: 'gemini',
  baseUrl: AI_PRESETS[0].baseUrl,
  apiKey: '',
  model: AI_PRESETS[0].suggestedModel,
  imageModel: AI_PRESETS[0].suggestedImageModel,
};

type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail?: 'auto' | 'low' | 'high' } };

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ChatContentPart[];
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function resolveChatEndpoint(rawBaseUrl: string): string {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  if (!baseUrl) return '';
  if (baseUrl.includes('/chat/completions')) return baseUrl;
  if (
    baseUrl === 'https://generativelanguage.googleapis.com' ||
    baseUrl === 'https://generativelanguage.googleapis.com/v1beta'
  ) {
    return 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  }
  return `${baseUrl}/chat/completions`;
}

export function resolveModelsEndpoint(rawBaseUrl: string): string {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  if (!baseUrl) return '';
  if (
    baseUrl === 'https://generativelanguage.googleapis.com' ||
    baseUrl === 'https://generativelanguage.googleapis.com/v1beta'
  ) {
    return 'https://generativelanguage.googleapis.com/v1beta/openai/models';
  }
  if (baseUrl.endsWith('/chat/completions')) {
    return `${baseUrl.slice(0, -'/chat/completions'.length)}/models`;
  }
  if (baseUrl.endsWith('/models')) return baseUrl;
  return `${baseUrl}/models`;
}

const NON_CHAT_MODEL_RE =
  /embedding|imagen|veo|tts|whisper|dall-e|moderation|aqa|bison|gecko|text-embedding/i;

const IMAGE_CAPABLE_MODEL_RE =
  /image|banana|imagen|flux|dall-e|ideogram|seedream|recraft|stable-diffusion|sdxl/i;

export function isLikelyImageCapableModel(modelId: string): boolean {
  return IMAGE_CAPABLE_MODEL_RE.test(modelId.trim());
}

export function getSuggestedImageModelForConfig(config: AiConfig): string {
  const lowerUrl = normalizeBaseUrl(config.baseUrl).toLowerCase();
  if (lowerUrl.includes('localhost') || lowerUrl.includes('127.0.0.1') || config.presetId === 'ollama') {
    return '';
  }
  if (lowerUrl.includes('generativelanguage.googleapis.com')) {
    return 'gemini-3.1-flash-image';
  }
  if (lowerUrl.includes('openrouter.ai')) {
    return 'google/gemini-3.1-flash-image';
  }
  if (lowerUrl.includes('.azure.com')) {
    return 'gpt-image-1';
  }
  if (lowerUrl.includes('api.openai.com')) {
    return 'gpt-image-1-mini';
  }
  const preset = AI_PRESETS.find((p) => p.id === config.presetId);
  return preset?.suggestedImageModel ?? '';
}

export interface ResolvedImageEndpoint {
  kind: 'gemini_native' | 'openrouter_chat' | 'openai_images';
  endpoint: string;
  useGoogleKeyHeader: boolean;
}

export function resolveImageEndpoint(
  rawBaseUrl: string,
  imageModel: string,
): ResolvedImageEndpoint {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  const cleanModel = imageModel.trim().replace(/^models\//, '');
  const lowerUrl = baseUrl.toLowerCase();

  if (lowerUrl.includes('generativelanguage.googleapis.com')) {
    if (!cleanModel.toLowerCase().includes('imagen')) {
      return {
        kind: 'gemini_native',
        endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
        useGoogleKeyHeader: true,
      };
    }
    return {
      kind: 'openai_images',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/images/generations',
      useGoogleKeyHeader: false,
    };
  }

  if (lowerUrl.includes('openrouter.ai')) {
    return {
      kind: 'openrouter_chat',
      endpoint: resolveChatEndpoint(baseUrl),
      useGoogleKeyHeader: false,
    };
  }

  let endpoint = `${baseUrl}/images/generations`;
  if (baseUrl.includes('/images/generations')) {
    endpoint = baseUrl;
  } else if (baseUrl.endsWith('/chat/completions')) {
    endpoint = `${baseUrl.slice(0, -'/chat/completions'.length)}/images/generations`;
  }
  return {
    kind: 'openai_images',
    endpoint,
    useGoogleKeyHeader: false,
  };
}

function isLocalEndpoint(baseUrl: string): boolean {
  return baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
}

function buildAuthHeaders(
  apiKey: string,
  useAzureHeader: boolean,
  includeJsonContentType: boolean,
  useGoogleKeyHeader = false,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const trimmedKey = apiKey.trim();
  if (trimmedKey) {
    if (useGoogleKeyHeader) {
      headers['x-goog-api-key'] = trimmedKey;
    } else if (useAzureHeader) {
      headers['api-key'] = trimmedKey;
    } else {
      headers.Authorization = `Bearer ${trimmedKey}`;
    }
  }
  return headers;
}

async function fetchAiEndpointWithProxyFallback(params: {
  endpoint: string;
  method: 'GET' | 'POST';
  apiKey: string;
  isLocal: boolean;
  useAzureHeader: boolean;
  useGoogleKeyHeader?: boolean;
  payload?: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<Response> {
  const {
    endpoint,
    method,
    apiKey,
    isLocal,
    useAzureHeader,
    useGoogleKeyHeader = false,
    payload,
    signal,
  } = params;
  const headers = buildAuthHeaders(
    apiKey,
    useAzureHeader,
    method === 'POST',
    useGoogleKeyHeader,
  );
  try {
    return await fetch(endpoint, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(payload ?? {}) : undefined,
      signal,
    });
  } catch (directErr) {
    if (signal?.aborted || (directErr instanceof Error && directErr.name === 'AbortError')) {
      throw directErr;
    }
    // 若瀏覽器直連遭 CORS 阻擋且目標為公開 HTTPS，自動透過無狀態 /api/ai-proxy 備援轉發（不儲存金鑰）
    if (!isLocal && endpoint.startsWith('https://')) {
      try {
        return await fetch('/api/ai-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint,
            method,
            apiKey: apiKey.trim(),
            useAzureHeader,
            useGoogleKeyHeader,
            payload,
          }),
          signal,
        });
      } catch (proxyErr) {
        if (signal?.aborted || (proxyErr instanceof Error && proxyErr.name === 'AbortError')) {
          throw proxyErr;
        }
        const msg = proxyErr instanceof Error ? proxyErr.message : String(proxyErr);
        throw new Error(`無法連線至 AI 服務與中繼轉發端點：${msg}`);
      }
    }
    const msg = directErr instanceof Error ? directErr.message : String(directErr);
    throw new Error(
      `無法連線至本機 AI 服務（${msg}）。若使用本機 Ollama，請確認服務已啟動並設定 OLLAMA_ORIGINS=*。`,
    );
  }
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function makeDishId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createAbortError(message = '已取消生成'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export interface ChatCompletionOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function callChatCompletion(
  config: AiConfig,
  messages: ChatMessage[],
  expectJson: boolean,
  options?: ChatCompletionOptions,
): Promise<string> {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  if (!baseUrl) {
    throw new Error('請先至「AI 設定」填寫 API Base URL。');
  }
  if (!config.model.trim()) {
    throw new Error('請先至「AI 設定」選擇或填寫模型名稱。');
  }
  const isLocal = isLocalEndpoint(baseUrl);
  if (!config.apiKey.trim() && !isLocal) {
    throw new Error('請先至「AI 設定」填入 API Key（本機 Ollama 除外）。');
  }

  if (options?.signal?.aborted) {
    throw createAbortError();
  }

  const endpoint = resolveChatEndpoint(baseUrl);
  const useAzureHeader = baseUrl.includes('.azure.com');
  const timeoutMs = options?.timeoutMs ?? 90_000;

  const controller = new AbortController();
  let abortReason: 'user' | 'timeout' | null = null;

  const onExternalAbort = () => {
    abortReason = 'user';
    controller.abort();
  };
  options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    if (!abortReason) {
      abortReason = 'timeout';
      controller.abort();
    }
  }, timeoutMs);

  const doRequest = async (useJsonFormat: boolean): Promise<Response> => {
    const payload: Record<string, unknown> = {
      model: config.model.trim(),
      messages,
      temperature: 0.7,
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }
    return fetchAiEndpointWithProxyFallback({
      endpoint,
      method: 'POST',
      apiKey: config.apiKey,
      isLocal,
      useAzureHeader,
      payload,
      signal: controller.signal,
    });
  };

  try {
    let res = await doRequest(expectJson);
    if (expectJson && res.status === 400) {
      // 部分 OpenAI 相容端點不支援 response_format: json_object，自動降級重試
      res = await doRequest(false);
    }

    if (res.status === 401 || res.status === 403) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `API Key 驗證失敗（HTTP ${res.status}），請檢查 Key 是否正確、未設定網域限制或仍有權限。${errText ? `（${errText.slice(0, 120)}）` : ''}`,
      );
    }
    if (res.status === 429) {
      throw new Error('已達 AI 服務頻率或額度上限（429），請稍候再試或更換模型／API Key。');
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (
        res.status === 400 &&
        /image|vision|multimodal|content/i.test(errText)
      ) {
        throw new Error(
          '目前設定的模型可能不支援圖片辨識（HTTP 400），建議到「AI 設定」改用支援視覺的模型（如 gpt-4.1、gpt-4o-mini 或 gemini-4-hydrogen）。',
        );
      }
      throw new Error(`AI 服務回應錯誤（HTTP ${res.status}）：${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
      throw new Error('AI 回傳格式異常，找不到回覆內容。');
    }
    return content;
  } catch (err) {
    if (abortReason === 'user' || options?.signal?.aborted) {
      throw createAbortError();
    }
    if (abortReason === 'timeout') {
      throw new Error('AI 回應逾時，請稍後重試或減少單批天數。');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function fetchRawModelIds(config: AiConfig): Promise<string[]> {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  if (!baseUrl) {
    throw new Error('請先至「AI 設定」填寫 API Base URL。');
  }
  const isLocal = isLocalEndpoint(baseUrl);
  if (!config.apiKey.trim() && !isLocal) {
    throw new Error('請先填入 API Key 才能讀取可用模型清單（本機 Ollama 除外）。');
  }

  const endpoint = resolveModelsEndpoint(baseUrl);
  const useAzureHeader = baseUrl.includes('.azure.com');
  const res = await fetchAiEndpointWithProxyFallback({
    endpoint,
    method: 'GET',
    apiKey: config.apiKey,
    isLocal,
    useAzureHeader,
  });

  if (res.status === 401 || res.status === 403) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `API Key 驗證失敗（HTTP ${res.status}），無法讀取模型清單。${errText ? `（${errText.slice(0, 120)}）` : ''}`,
    );
  }
  if (!res.ok) {
    throw new Error(`讀取模型清單失敗（HTTP ${res.status}）`);
  }

  const data = (await res.json()) as {
    data?: Array<{ id?: string }>;
    models?: Array<{ id?: string; name?: string }>;
  };

  const rawItems: string[] = [];
  if (Array.isArray(data.data)) {
    for (const item of data.data) {
      if (typeof item?.id === 'string') rawItems.push(item.id);
    }
  }
  if (Array.isArray(data.models)) {
    for (const item of data.models) {
      const candidate = typeof item?.id === 'string' ? item.id : item?.name;
      if (typeof candidate === 'string') rawItems.push(candidate);
    }
  }

  const unique = Array.from(
    new Set(
      rawItems
        .map((id) => id.trim().replace(/^models\//, ''))
        .filter(Boolean),
    ),
  );
  if (unique.length === 0) {
    throw new Error('此 AI 服務未回傳任何可用模型。');
  }
  return unique;
}

export async function fetchAvailableModels(config: AiConfig): Promise<string[]> {
  const unique = await fetchRawModelIds(config);
  const filtered = unique.filter((id) => !NON_CHAT_MODEL_RE.test(id));
  const pool = filtered.length > 0 ? filtered : unique;

  return pool.sort((a, b) => {
    const rank = (id: string) => {
      if (id === 'gemini-4-hydrogen') return 0;
      if (id.startsWith('gemini-4')) return 1;
      return 2;
    };
    const diff = rank(a) - rank(b);
    return diff !== 0 ? diff : a.localeCompare(b);
  });
}

export async function fetchAvailableImageModels(config: AiConfig): Promise<string[]> {
  const unique = await fetchRawModelIds(config);
  return unique
    .filter((id) => isLikelyImageCapableModel(id))
    .sort((a, b) => a.localeCompare(b));
}

const MODEL_GROUP_ORDER = [
  '推薦模型',
  'Gemini 4 系列',
  'Gemini 3 系列',
  'Gemini 其他系列',
  'Gemma 系列',
  'OpenAI / GPT 系列',
  'Claude 系列',
  '開源模型（Llama / Qwen 等）',
  '其他模型',
] as const;

function classifyModelGroup(id: string, recommendedSet: Set<string>): string {
  if (recommendedSet.has(id)) return '推薦模型';
  const lower = id.toLowerCase();
  const slashIdx = lower.indexOf('/');
  const bare = slashIdx >= 0 ? lower.slice(slashIdx + 1) : lower;

  if (bare.startsWith('gemini-4')) return 'Gemini 4 系列';
  if (bare.startsWith('gemini-3')) return 'Gemini 3 系列';
  if (bare.startsWith('gemini-')) return 'Gemini 其他系列';
  if (bare.startsWith('gemma')) return 'Gemma 系列';
  if (lower.startsWith('openai/') || /^(gpt-|o1|o3|o4|chatgpt)/i.test(bare)) {
    return 'OpenAI / GPT 系列';
  }
  if (lower.startsWith('anthropic/') || bare.startsWith('claude')) {
    return 'Claude 系列';
  }
  if (
    lower.startsWith('meta-llama/') ||
    lower.startsWith('qwen/') ||
    lower.startsWith('deepseek/') ||
    /^(llama|qwen|deepseek|mistral|phi)/i.test(bare)
  ) {
    return '開源模型（Llama / Qwen 等）';
  }
  return '其他模型';
}

export function groupModelOptions(
  options: AiPresetModel[],
  recommendedIds: string[] = [],
): AiModelGroup[] {
  const recommendedSet = new Set(recommendedIds);
  const seen = new Set<string>();
  const buckets = new Map<string, AiPresetModel[]>();

  for (const opt of options) {
    if (seen.has(opt.id)) continue;
    seen.add(opt.id);
    const groupLabel = classifyModelGroup(opt.id, recommendedSet);
    const list = buckets.get(groupLabel);
    if (list) {
      list.push(opt);
    } else {
      buckets.set(groupLabel, [opt]);
    }
  }

  return MODEL_GROUP_ORDER.flatMap((label) => {
    const models = buckets.get(label);
    return models && models.length > 0 ? [{ label, models }] : [];
  });
}

export async function testAiConnection(config: AiConfig): Promise<string> {
  const reply = await callChatCompletion(
    config,
    [
      {
        role: 'user',
        content: '請只回覆「連線成功」四個字。',
      },
    ],
    false,
  );
  return reply.trim();
}

function buildDietAndHealthSystemPrompt(settings: MenuSettings): string {
  const dietRule = DIET_RULES[settings.dietType];
  const guidelinesText = VEGETARIAN_DIET_GUIDELINES.map(
    (g) => `${g.number}. ${g.title}：${g.detail}`,
  ).join('\n');

  const budgetLabels = {
    budget: '省錢平價（善用豆腐、豆干、高麗菜、當季平價蔬果）',
    normal: '一般家常',
    generous: '寬裕精緻（可搭配特色菇類、堅果、植物蛋白食材）',
  };

  const goalText = settings.goals.length > 0 ? settings.goals.join('、') : '均衡營養';
  const avoidText = settings.avoid.length > 0 ? settings.avoid.join('、') : '無特別忌口';
  const timeText = settings.timeLimit > 0 ? `每餐烹調盡量在 ${settings.timeLimit} 分鐘內完成` : '不限烹調時間';
  const dishesRule =
    settings.dishesPerMeal === 'auto'
      ? '自動分配（早餐約 1-2 道，午晚餐約 3-4 道，點心 1 道）'
      : `每餐固定 ${settings.dishesPerMeal} 道菜`;

  return `你是台灣專業素食營養師與家常主廚，請全程使用正體中文（台灣常用詞彙）規劃素食菜單。

【嚴格素食規定】
${dietRule.promptRule}
所有菜名、簡介、食材與「今日小建議」都必須 100% 遵守上述素食類型！例如全素絕對不可以出現蛋、奶或建議吃水煮蛋；非五辛素絕對不可出現蔥、蒜、韭、洋蔥、米酒、料理酒、味醂。

【健康飲食指導原則（衛福部國民健康署素食飲食指標 8 項）】
${guidelinesText}

【規劃參數】
- 素食類型：${dietRule.label}
- 用餐人數：${settings.servings} 人份
- 忌口／過敏食材：${avoidText}
- 料理時間：${timeText}
- 預算等級：${budgetLabels[settings.budget]}
- 營養目標：${goalText}
- 每餐道數：${dishesRule}
${settings.prompt.trim() ? `- 使用者特別要求：${settings.prompt.trim()}` : '- 模式：交由 AI 自由搭配營養均衡且不單調的家常菜單'}

請務必只回傳純 JSON，不要附加任何 markdown 說明文字。`;
}

function addDaysToIso(startDate: string, offset: number): string {
  const base = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return startDate;
  base.setDate(base.getDate() + offset);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface GenerateMenuBatchOptions {
  signal?: AbortSignal;
  previousDishNames?: string[];
}

export async function generateMenuBatch(
  config: AiConfig,
  settings: MenuSettings,
  startDayIndex: number,
  batchCount: number,
  startDate?: string,
  options?: GenerateMenuBatchOptions,
): Promise<MenuDay[]> {
  const mealsDesc = settings.meals.map((m) => `${m}(${MEAL_LABELS[m]})`).join('、');
  const systemPrompt = buildDietAndHealthSystemPrompt(settings);
  const recentDishNames = Array.from(
    new Set((options?.previousDishNames ?? []).map((s) => s.trim()).filter(Boolean)),
  ).slice(-30);
  const diversityNote =
    recentDishNames.length > 0
      ? `\n前幾批已安排過以下菜色，請盡量變換不同主菜與烹調方式，減少重複：${recentDishNames.join('、')}。`
      : '';
  const userPrompt = `請規劃第 ${startDayIndex} 天到第 ${startDayIndex + batchCount - 1} 天（共 ${batchCount} 天）的素食菜單。
每天包含餐次：${mealsDesc}。${diversityNote}

請嚴格依照以下 JSON 格式輸出：
{
  "days": [
    {
      "dayIndex": ${startDayIndex},
      "meals": [
        {
          "type": "${settings.meals[0]}",
          "dishes": [
            {
              "name": "菜名",
              "desc": "一句簡短誘人的菜色說明",
              "ingredients": ["板豆腐 1塊", "高麗菜 200g", "香菇 4朵"]
            }
          ]
        }
      ],
      "tip": "今日小建議（1-2 句）：依當天菜色指出可能偏少或可強化的營養重點，並給出符合「${DIET_RULES[settings.dietType].label}」的具體補充方式（例如蛋白質搭配、深色蔬菜、堅果或當季水果）"
    }
  ]
}
注意：ingredients 中每項主要食材都必須依「${settings.servings} 人份」標註大約採買數量與台灣常用單位（例如 "板豆腐 1塊"、"高麗菜 200g"、"胡蘿蔔 0.5條"、"無糖豆漿 300ml"），方便採買清單加總。`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callChatCompletion(
        config,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        true,
        { signal: options?.signal },
      );
      const parsedJson = JSON.parse(extractJsonText(raw));
      const validated = AiBatchResponseSchema.parse(parsedJson);

      return validated.days.map((d, idx) => {
        const dayIndex = startDayIndex + idx;
        return {
          dayIndex,
          date: startDate ? addDaysToIso(startDate, dayIndex - 1) : undefined,
          meals: d.meals.map((m) => ({
            type: m.type,
            dishes: m.dishes.map((dish) => ({
              id: makeDishId(),
              name: dish.name.trim(),
              desc: dish.desc.trim(),
              ingredients: dish.ingredients.map((s) => s.trim()).filter(Boolean),
            })),
          })),
          tip: d.tip.trim(),
        };
      });
    } catch (err) {
      if (options?.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
        throw err;
      }
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? new Error(`菜單 JSON 解析或驗證失敗：${lastError.message}`)
    : new Error('菜單 JSON 解析失敗');
}

export async function generateMenuSummary(
  config: AiConfig,
  settings: MenuSettings,
  days: MenuDay[],
  options?: { signal?: AbortSignal },
): Promise<string> {
  const dishNames = days
    .map(
      (d) =>
        `第${d.dayIndex}天：${d.meals
          .flatMap((m) => m.dishes.map((dish) => dish.name))
          .join('、')}`,
    )
    .join('\n');

  const dietLabel = DIET_RULES[settings.dietType].label;
  const reply = await callChatCompletion(
    config,
    [
      {
        role: 'system',
        content: `你是台灣素食營養師，請使用正體中文，依據衛福部國民健康署「素食飲食指標 8 項」，針對這份「${dietLabel}」菜單給予 3–4 句整體營養評估與實用總結建議。建議補充的食材必須完全符合「${dietLabel}」。`,
      },
      {
        role: 'user',
        content: `以下是本次規劃共 ${days.length} 天的菜名清單：\n${dishNames}\n\n請寫出一段精簡溫暖的整體飲食建議總結（純文字即可，不需 JSON）。`,
      },
    ],
    false,
    { signal: options?.signal },
  );
  return reply.trim();
}

export async function regenerateDish(
  config: AiConfig,
  settings: MenuSettings,
  mealType: MealType,
  currentDish: Dish,
  existingNames: string[],
  reason?: string,
): Promise<Dish> {
  const systemPrompt = buildDietAndHealthSystemPrompt(settings);
  const reasonLine = reason?.trim()
    ? `\n- 使用者希望換菜的原因／偏好：${reason.trim()}`
    : '';
  const userPrompt = `請幫「${MEAL_LABELS[mealType]}」更換一道新的素食菜色，取代原本的「${currentDish.name}」。
請避開以下同日／同餐已有菜色：${existingNames.join('、') || '無'}。${reasonLine}
ingredients 每項主要食材都必須依「${settings.servings} 人份」標註大約採買數量與台灣常用單位（例如 "板豆腐 1塊"、"高麗菜 200g"）。
回傳純 JSON：
{
  "name": "新菜名",
  "desc": "一句簡介",
  "ingredients": ["板豆腐 1塊", "青江菜 150g"]
}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callChatCompletion(
        config,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        true,
      );
      const parsed = AiSingleDishResponseSchema.parse(JSON.parse(extractJsonText(raw)));
      return {
        id: makeDishId(),
        name: parsed.name.trim(),
        desc: parsed.desc.trim(),
        ingredients: parsed.ingredients.map((s) => s.trim()).filter(Boolean),
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('更換菜色失敗');
}

export async function generateDishRecipe(
  config: AiConfig,
  settings: MenuSettings,
  dish: Dish,
): Promise<DishRecipe> {
  const systemPrompt = buildDietAndHealthSystemPrompt(settings);
  const userPrompt = `請為「${dish.name}」設計詳細素食做法（供 ${settings.servings} 人份）。
參考食材：${dish.ingredients.join('、') || '依菜名自行搭配'}。
${dish.desc ? `菜色說明：${dish.desc}` : ''}
請務必確保所有調味料與步驟皆符合「${DIET_RULES[settings.dietType].label}」。
回傳純 JSON：
{
  "servings": ${settings.servings},
  "timeMinutes": 20,
  "steps": ["步驟1（含建議食材份量）", "步驟2", "步驟3"]
}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callChatCompletion(
        config,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        true,
      );
      const parsed = AiRecipeResponseSchema.parse(JSON.parse(extractJsonText(raw)));
      return {
        servings: parsed.servings ?? settings.servings,
        timeMinutes: parsed.timeMinutes,
        steps: parsed.steps.map((s) => s.trim()).filter(Boolean),
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('產生食譜失敗');
}

export interface GenerateFridgeMenuParams {
  ingredients: string[];
  dietType: DietType;
  scope: FridgeScope;
  mealType: MealType;
  servings: number;
  timeLimit: number;
  strictMode: FridgeStrictMode;
  avoid?: string[];
  prompt: string;
}

export async function generateFridgeMenu(
  config: AiConfig,
  params: GenerateFridgeMenuParams,
): Promise<FridgeMenuResult> {
  const meals: MealType[] =
    params.scope === 'single_meal' ? [params.mealType] : ['breakfast', 'lunch', 'dinner'];
  const totalDays = params.scope === 'three_days' ? 3 : 1;

  const settings: MenuSettings = {
    dietType: params.dietType,
    meals,
    servings: params.servings,
    avoid: params.avoid ?? [],
    prompt: params.prompt.trim(),
    timeLimit: params.timeLimit,
    budget: 'normal',
    goals: [],
    dishesPerMeal: 'auto',
  };

  const systemPrompt = buildDietAndHealthSystemPrompt(settings);
  const strictText =
    params.strictMode === 'fridge_only'
      ? '盡量只使用「冰箱現有食材」加上台灣家庭常備基本調味料（鹽、糖、醬油、食用油、白胡椒、香油等，且須符合所選素食類型），不要額外要求買新主菜食材。'
      : '以「冰箱現有食材」為主軸，若有需要可建議少量補買 1–2 樣平價配料來提升均衡度。';

  const scopeText =
    params.scope === 'single_meal'
      ? `規劃「這一餐（${MEAL_LABELS[params.mealType]}）」共 1 天、1 餐，包含 2–4 道菜，並且每一道菜都必須直接附帶詳細的 recipe（timeMinutes 與分步驟 steps）。`
      : `規劃共 ${totalDays} 天（每天包含 ${meals.map((m) => `${m}(${MEAL_LABELS[m]})`).join('、')}），將冰箱食材妥善分配運用。`;

  const recipeShape =
    params.scope === 'single_meal'
      ? `,
              "recipe": {
                "servings": ${params.servings},
                "timeMinutes": 15,
                "steps": ["步驟1（含實際用量與火候）", "步驟2", "步驟3"]
              }`
      : '';

  const userPrompt = `使用者冰箱裡現有食材如下：
${params.ingredients.map((item) => `- ${item}`).join('\n')}

規劃需求：
- ${scopeText}
- 食材規則：${strictText}
- 用餐人數：${params.servings} 人份
- 料理時間：${params.timeLimit > 0 ? `每餐盡量 ${params.timeLimit} 分鐘內` : '不限'}
${params.prompt.trim() ? `- 補充需求：${params.prompt.trim()}` : ''}

請嚴格輸出純 JSON：
{
  "usedIngredients": ["實際用到的冰箱食材1", "實際用到的冰箱食材2"],
  "extraIngredients": ["建議搭配的常備調味或少量補買項目"],
  "days": [
    {
      "dayIndex": 1,
      "meals": [
        {
          "type": "${meals[0]}",
          "dishes": [
            {
              "name": "菜名",
              "desc": "一句簡短說明",
              "ingredients": ["板豆腐 1塊", "高麗菜 200g"]${recipeShape}
            }
          ]
        }
      ],
      "tip": "今日小建議（1–2 句，必須符合「${DIET_RULES[params.dietType].label}」）"
    }
  ],
  "summary": "2–3 句冰箱清庫存總結與營養搭配提醒"
}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callChatCompletion(
        config,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        true,
      );
      const parsed = AiFridgeResponseSchema.parse(JSON.parse(extractJsonText(raw)));
      const days: MenuDay[] = parsed.days.map((d, idx) => ({
        dayIndex: idx + 1,
        meals: d.meals.map((m) => ({
          type: m.type,
          dishes: m.dishes.map((dish) => ({
            id: makeDishId(),
            name: dish.name.trim(),
            desc: dish.desc.trim(),
            ingredients: dish.ingredients.map((s) => s.trim()).filter(Boolean),
            recipe: dish.recipe
              ? {
                  servings: dish.recipe.servings ?? params.servings,
                  timeMinutes: dish.recipe.timeMinutes,
                  steps: dish.recipe.steps.map((s) => s.trim()).filter(Boolean),
                }
              : undefined,
          })),
        })),
        tip: d.tip.trim(),
      }));

      return {
        usedIngredients: parsed.usedIngredients.map((s) => s.trim()).filter(Boolean),
        extraIngredients: parsed.extraIngredients.map((s) => s.trim()).filter(Boolean),
        menu: {
          version: 1,
          settings,
          days,
          summary: parsed.summary.trim(),
        },
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? new Error(`冰箱菜單生成或解析失敗：${lastError.message}`)
    : new Error('冰箱菜單生成失敗');
}

export async function recognizeFridgeIngredients(
  config: AiConfig,
  imageDataUrls: string[],
): Promise<{ ingredients: string[]; note: string }> {
  if (imageDataUrls.length === 0) {
    throw new Error('請先拍照或選擇至少 1 張冰箱照片。');
  }

  const systemPrompt = `你是台灣家庭食材辨識小幫手，請全程使用正體中文（台灣常用食材名稱）。
請仔細觀察使用者上傳的冰箱或食材照片，列出所有看得出來的食材，並盡量估算大約數量或份量（例如「高麗菜 半顆」、「雞蛋 6顆」、「板豆腐 1盒」、「青蔥 1把」）。
看不清楚或裝在不透明容器／保鮮盒裡的內容不要硬猜，請在 note 欄位提醒使用者自行確認補填。
請只回傳純 JSON，格式如下：
{
  "ingredients": ["食材1 大約數量", "食材2 大約數量"],
  "note": "簡短一句補充說明（例如哪些角落較暗或盒裝物建議手動微調）"
}`;

  const userContent: ChatContentPart[] = [
    {
      type: 'text',
      text: `請辨識這 ${imageDataUrls.length} 張冰箱／食材照片中的主要食材與大約數量，回傳純 JSON。`,
    },
    ...imageDataUrls.map((url) => ({
      type: 'image_url' as const,
      image_url: { url, detail: 'auto' as const },
    })),
  ];

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callChatCompletion(
        config,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        true,
      );
      const parsed = AiFridgeVisionResponseSchema.parse(JSON.parse(extractJsonText(raw)));
      const unique = Array.from(
        new Set(parsed.ingredients.map((s) => s.trim()).filter(Boolean)),
      );
      return {
        ingredients: unique,
        note: parsed.note.trim(),
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? new Error(`冰箱照片辨識失敗：${lastError.message}`)
    : new Error('冰箱照片辨識失敗');
}

export function buildDishImagePrompt(
  dish: Pick<Dish, 'name' | 'desc' | 'ingredients'>,
  dietType: DietType,
): string {
  const rule = DIET_RULES[dietType];
  const restrictions: string[] = ['no meat, no poultry, no fish, no seafood'];
  if (!rule.allowEgg) restrictions.push('no eggs');
  if (!rule.allowDairy) restrictions.push('no cheese, no dairy cream, no butter');
  if (!rule.allowFivePungent) restrictions.push('no scallions, no green onions, no garlic, no onions');

  const ingText =
    dish.ingredients.length > 0 ? dish.ingredients.slice(0, 8).join('、') : '當季蔬菜與豆製品';
  const descText = dish.desc ? `特色：${dish.desc}。` : '';

  return [
    `一道台灣家常素食料理「${dish.name}」的美食攝影示意圖。`,
    descText,
    `主要食材包含：${ingText}。`,
    `飲食屬性：${rule.label}（嚴格遵守：${restrictions.join(', ')}）。`,
    '構圖風格：溫潤自然的日間窗光，盛裝於簡約陶瓷餐盤並置於淺色木質餐桌上，4:3 橫式美食攝影，食慾感佳、色澤自然真實。',
    '畫面中絕對不要出現任何文字、字幕、標籤、LOGO 或浮水印。',
  ]
    .filter(Boolean)
    .join(' ');
}

function extractImageUrlFromResponse(
  kind: ResolvedImageEndpoint['kind'],
  data: Record<string, unknown>,
): string | null {
  if (kind === 'gemini_native') {
    const candidates = data.candidates as
      | Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
              inline_data?: { mime_type?: string; data?: string };
            }>;
          };
        }>
      | undefined;
    const parts = candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      const inline = part.inlineData ?? part.inline_data;
      const b64 = inline?.data;
      if (typeof b64 === 'string' && b64.trim()) {
        const mime =
          (part.inlineData?.mimeType || part.inline_data?.mime_type || 'image/png').trim();
        return `data:${mime};base64,${b64.trim()}`;
      }
    }
    return null;
  }

  if (kind === 'openrouter_chat') {
    const choices = data.choices as
      | Array<{
          message?: {
            images?: Array<{ image_url?: { url?: string }; url?: string }>;
            content?: unknown;
          };
        }>
      | undefined;
    const msg = choices?.[0]?.message;
    const firstImg = msg?.images?.[0];
    const fromImages = firstImg?.image_url?.url ?? firstImg?.url;
    if (typeof fromImages === 'string' && fromImages.trim()) {
      return fromImages.trim();
    }
    if (Array.isArray(msg?.content)) {
      for (const part of msg.content as Array<{ type?: string; image_url?: { url?: string } }>) {
        if (part?.type === 'image_url' && typeof part.image_url?.url === 'string') {
          return part.image_url.url.trim();
        }
      }
    }
    return null;
  }

  const items = data.data as Array<{ b64_json?: string; url?: string }> | undefined;
  const first = items?.[0];
  if (typeof first?.b64_json === 'string' && first.b64_json.trim()) {
    return `data:image/png;base64,${first.b64_json.trim()}`;
  }
  if (typeof first?.url === 'string' && first.url.trim()) {
    return first.url.trim();
  }
  return null;
}

export async function generateDishIllustration(
  config: AiConfig,
  dish: Pick<Dish, 'name' | 'desc' | 'ingredients'>,
  dietType: DietType,
  options?: ChatCompletionOptions,
): Promise<string> {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  if (!baseUrl) {
    throw new Error('請先至「AI 設定」填寫 API Base URL。');
  }
  const isLocal = isLocalEndpoint(baseUrl);
  if (!config.apiKey.trim() && !isLocal) {
    throw new Error('請先至「AI 設定」填入 API Key（本機 Ollama 除外）。');
  }

  const imageModel = (config.imageModel ?? '').trim();
  if (!imageModel) {
    throw new Error(
      '尚未設定「料理示意圖生圖模型」，請先至「AI 設定」選擇支援產圖的模型（如 gemini-3.1-flash-image 或 gpt-image-1-mini）。',
    );
  }

  if (options?.signal?.aborted) {
    throw createAbortError();
  }

  const resolved = resolveImageEndpoint(baseUrl, imageModel);
  const useAzureHeader = baseUrl.includes('.azure.com');
  const prompt = buildDishImagePrompt(dish, dietType);
  const timeoutMs = options?.timeoutMs ?? 90_000;

  const controller = new AbortController();
  let abortReason: 'user' | 'timeout' | null = null;
  const onExternalAbort = () => {
    abortReason = 'user';
    controller.abort();
  };
  options?.signal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => {
    if (!abortReason) {
      abortReason = 'timeout';
      controller.abort();
    }
  }, timeoutMs);

  const sendImageRequest = async (includeResponseFormat: boolean): Promise<Response> => {
    let payload: Record<string, unknown>;
    if (resolved.kind === 'gemini_native') {
      payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT'],
          imageConfig: { aspectRatio: '4:3' },
        },
      };
    } else if (resolved.kind === 'openrouter_chat') {
      payload = {
        model: imageModel,
        modalities: ['image', 'text'],
        messages: [{ role: 'user', content: prompt }],
      };
    } else {
      payload = {
        model: imageModel,
        prompt,
        n: 1,
        size: '1024x1024',
        ...(includeResponseFormat ? { response_format: 'b64_json' } : {}),
      };
    }

    return fetchAiEndpointWithProxyFallback({
      endpoint: resolved.endpoint,
      method: 'POST',
      apiKey: config.apiKey,
      isLocal,
      useAzureHeader,
      useGoogleKeyHeader: resolved.useGoogleKeyHeader,
      payload,
      signal: controller.signal,
    });
  };

  try {
    const isGeminiImagen =
      resolved.kind === 'openai_images' &&
      baseUrl.toLowerCase().includes('generativelanguage.googleapis.com');
    let res = await sendImageRequest(isGeminiImagen);

    if (resolved.kind === 'openai_images' && res.status === 400) {
      res = await sendImageRequest(!isGeminiImagen);
    }

    if (res.status === 401 || res.status === 403) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `API Key 驗證失敗（HTTP ${res.status}），無法生成示意圖。${errText ? `（${errText.slice(0, 120)}）` : ''}`,
      );
    }
    if (res.status === 429) {
      throw new Error('已達 AI 生圖頻率或額度上限（429），請稍候再試或更換模型／API Key。');
    }

    const unsupportedMsg = `目前的生圖模型（${imageModel}）可能不支援產生圖片，請至「AI 設定 → 料理示意圖生圖模型」改選支援產圖的模型（例如 gemini-3.1-flash-image 或 gpt-image-1-mini）。`;

    if (res.status === 400 || res.status === 404) {
      const errText = await res.text().catch(() => '');
      throw new Error(`${unsupportedMsg}${errText ? `（${errText.slice(0, 120)}）` : ''}`);
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AI 生圖服務回應錯誤（HTTP ${res.status}）：${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const imageUrl = extractImageUrlFromResponse(resolved.kind, data);
    if (!imageUrl) {
      throw new Error(unsupportedMsg);
    }

    if (imageUrl.startsWith('data:image/')) {
      return compressDataUrlToJpeg(imageUrl, 640, 0.78);
    }
    return imageUrl;
  } catch (err) {
    if (abortReason === 'user' || options?.signal?.aborted) {
      throw createAbortError();
    }
    if (abortReason === 'timeout') {
      throw new Error('AI 生圖逾時，請稍後再試。');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onExternalAbort);
  }
}
