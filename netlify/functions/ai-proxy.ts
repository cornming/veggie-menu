import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getClientIp, jsonResponse } from './_lib/http.js';
import { RateLimitError, assertBodySize, enforceRateLimit, hashIp } from './_lib/security.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

const MAX_AI_PROXY_BODY_BYTES = 4 * 1024 * 1024;
const AI_PROXY_TIMEOUT_MS = 90_000;

const ProxyRequestSchema = z.object({
  endpoint: z.string().url(),
  method: z.enum(['GET', 'POST']).optional(),
  apiKey: z.string().max(500).optional(),
  useAzureHeader: z.boolean().optional(),
  useGoogleKeyHeader: z.boolean().optional(),
  payload: z.record(z.unknown()).optional(),
});

export function isAllowedExternalAiUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;

  const host = url.hostname.toLowerCase();
  if (!host) return false;

  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }

  // 阻擋 IPv4 私人、CGNAT 與保留網段（避免 SSRF）
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const parts = host.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 192 && b === 168) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
  }

  // 阻擋 IPv6 ULA / link-local / IPv4-mapped
  if (
    host.startsWith('[fc') ||
    host.startsWith('[fd') ||
    host.startsWith('[fe80') ||
    host.includes('::ffff:')
  ) {
    return false;
  }

  // 僅允許 OpenAI 相容與 Gemini 原生 AI 端點路徑，避免成為任意網站公開代理
  const isAllowedPath =
    url.pathname.includes('/chat/completions') ||
    url.pathname.endsWith('/models') ||
    url.pathname.includes('/images/generations') ||
    (host === 'generativelanguage.googleapis.com' && url.pathname.endsWith(':generateContent'));
  if (!isAllowedPath) {
    return false;
  }

  return true;
}

export function isAllowedProxyOrigin(req: Request): boolean {
  let selfOrigin: string;
  let selfHost: string;
  try {
    const selfUrl = new URL(req.url);
    selfOrigin = selfUrl.origin;
    selfHost = selfUrl.hostname.toLowerCase();
  } catch {
    return false;
  }

  const origin = req.headers.get('origin')?.trim();
  if (origin) {
    return origin === selfOrigin;
  }

  const referer = req.headers.get('referer')?.trim();
  if (referer) {
    try {
      return new URL(referer).origin === selfOrigin;
    } catch {
      return false;
    }
  }

  return selfHost === 'localhost' || selfHost === '127.0.0.1';
}

export default async function handler(req: Request, context: Context): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: '不支援的請求方法' });
  }

  if (!isAllowedProxyOrigin(req)) {
    return jsonResponse(403, { error: '禁止跨站呼叫 AI 中繼端點' });
  }

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = getSupabaseAdmin();
      await enforceRateLimit(supabase, hashIp(getClientIp(req, context)), 'ai_proxy', 120);
    } catch (err) {
      if (err instanceof RateLimitError) {
        return jsonResponse(429, { error: err.message });
      }
      // 資料庫暫時無法連線時不阻斷即時轉發
    }
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
    assertBodySize(rawBody, MAX_AI_PROXY_BODY_BYTES);
  } catch (err) {
    const message = err instanceof Error ? err.message : '請求內容過大';
    return jsonResponse(413, { error: message });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: '請求 JSON 格式不正確' });
  }

  const parsed = ProxyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, { error: 'AI 轉發請求參數不正確' });
  }

  const { endpoint, method = 'POST', apiKey, useAzureHeader, useGoogleKeyHeader, payload } =
    parsed.data;
  if (!isAllowedExternalAiUrl(endpoint)) {
    return jsonResponse(400, { error: '僅支援轉發至安全的公開 HTTPS AI 端點' });
  }

  const headers: Record<string, string> = {};
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }
  if (apiKey?.trim()) {
    if (useGoogleKeyHeader) {
      headers['x-goog-api-key'] = apiKey.trim();
    } else if (useAzureHeader) {
      headers['api-key'] = apiKey.trim();
    } else {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }
  }

  try {
    const upstream = await fetch(endpoint, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(payload ?? {}) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(AI_PROXY_TIMEOUT_MS),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      return jsonResponse(502, { error: 'AI 端點不允許重導向' });
    }

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '未知網路錯誤';
    return jsonResponse(502, { error: `中繼連線至 AI 服務失敗：${message}` });
  }
}
