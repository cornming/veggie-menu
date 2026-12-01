import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { jsonResponse } from './_lib/http.js';

const ProxyRequestSchema = z.object({
  endpoint: z.string().url(),
  method: z.enum(['GET', 'POST']).optional(),
  apiKey: z.string().max(500).optional(),
  useAzureHeader: z.boolean().optional(),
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

  // 阻擋 IPv4 私人與保留網段（避免 SSRF）
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const parts = host.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 192 && b === 168) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
  }

  // 阻擋 IPv6 ULA / link-local
  if (host.startsWith('[fc') || host.startsWith('[fd') || host.startsWith('[fe80')) {
    return false;
  }

  return true;
}

export default async function handler(req: Request, _context: Context): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: '不支援的請求方法' });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: '請求 JSON 格式不正確' });
  }

  const parsed = ProxyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, { error: 'AI 轉發請求參數不正確' });
  }

  const { endpoint, method = 'POST', apiKey, useAzureHeader, payload } = parsed.data;
  if (!isAllowedExternalAiUrl(endpoint)) {
    return jsonResponse(400, { error: '僅支援轉發至安全的公開 HTTPS AI 端點' });
  }

  const headers: Record<string, string> = {};
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }
  if (apiKey?.trim()) {
    if (useAzureHeader) {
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
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '未知網路錯誤';
    return jsonResponse(502, { error: `中繼連線至 AI 服務失敗：${message}` });
  }
}
