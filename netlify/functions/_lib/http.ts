import type { Context } from '@netlify/functions';
import { MissingEnvError } from './supabase.js';
import { PayloadTooLargeError, RateLimitError } from './security.js';

export function jsonResponse(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getClientIp(req: Request, context?: Context): string {
  if (context?.ip) return context.ip;
  const vercelFwd = req.headers.get('x-vercel-forwarded-for');
  if (vercelFwd) return vercelFwd.split(',')[0]?.trim() || '127.0.0.1';
  const nfIp = req.headers.get('x-nf-client-connection-ip');
  if (nfIp) return nfIp;
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || '127.0.0.1';
  return '127.0.0.1';
}

export function extractLastPathSegment(urlString: string): string {
  const url = new URL(urlString);
  const parts = url.pathname.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

export function extractPostIdFromSubroute(urlString: string): string {
  const url = new URL(urlString);
  const parts = url.pathname.split('/').filter(Boolean);
  // /api/posts/:id/like or /api/posts/:id/comments -> index -2
  if (parts.length >= 2) {
    return parts[parts.length - 2] ?? '';
  }
  return '';
}

export function handleFunctionError(err: unknown): Response {
  if (err instanceof MissingEnvError) {
    return jsonResponse(503, { error: err.message });
  }
  if (err instanceof PayloadTooLargeError) {
    return jsonResponse(413, { error: err.message });
  }
  if (err instanceof RateLimitError) {
    return jsonResponse(429, { error: err.message });
  }
  const message = err instanceof Error ? err.message : '伺服器發生未預期錯誤';
  return jsonResponse(500, { error: message });
}
