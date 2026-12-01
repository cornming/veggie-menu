import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export const MAX_POST_BODY_BYTES = 200 * 1024;
export const REPORT_HIDE_THRESHOLD = 3;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_RE.test(id.trim());
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function sanitizePostForPublicResponse<
  T extends {
    prompt_public: boolean;
    prompt: string;
    content?: {
      settings?: {
        prompt?: string;
        [key: string]: unknown;
      };
      [key: string]: unknown;
    };
  },
>(post: T): T {
  if (post.prompt_public) {
    return post;
  }
  const sanitizedContent =
    post.content && post.content.settings
      ? {
          ...post.content,
          settings: {
            ...post.content.settings,
            prompt: '',
          },
        }
      : post.content;

  return {
    ...post,
    prompt: '',
    ...(sanitizedContent !== undefined ? { content: sanitizedContent } : {}),
  };
}

export function hashSecret(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(plain, salt, 64);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export function hashIp(ip: string, salt = process.env.RATE_LIMIT_SALT || 'veggie-menu-default-salt'): string {
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export function assertBodySize(rawBody: string, maxBytes = MAX_POST_BODY_BYTES): void {
  const byteLength = Buffer.byteLength(rawBody, 'utf8');
  if (byteLength > maxBytes) {
    throw new PayloadTooLargeError(`內容大小（${Math.ceil(byteLength / 1024)} KB）超過上限 ${Math.floor(maxBytes / 1024)} KB。`);
  }
}

export class PayloadTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export function getHourWindowStart(now = new Date()): string {
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

export async function enforceRateLimit(
  supabase: SupabaseClient,
  ipHash: string,
  action: string,
  maxPerHour: number,
): Promise<void> {
  const windowStart = getHourWindowStart();
  const { data: existing, error: selectErr } = await supabase
    .from('rate_limits')
    .select('count')
    .eq('ip_hash', ipHash)
    .eq('action', action)
    .eq('window_start', windowStart)
    .maybeSingle();

  if (selectErr) {
    throw new Error(`限流檢查失敗：${selectErr.message}`);
  }

  const currentCount = existing?.count ?? 0;
  if (currentCount >= maxPerHour) {
    throw new RateLimitError('操作過於頻繁，請於下個小時後再試。');
  }

  const { error: upsertErr } = await supabase.from('rate_limits').upsert(
    {
      ip_hash: ipHash,
      action,
      window_start: windowStart,
      count: currentCount + 1,
    },
    { onConflict: 'ip_hash,action,window_start' },
  );

  if (upsertErr) {
    throw new Error(`更新限流計數失敗：${upsertErr.message}`);
  }

  // 偶發清理超過 48 小時的過期限流紀錄，避免長期累積佔用資料庫空間
  if (Math.random() < 0.05) {
    const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    void supabase.from('rate_limits').delete().lt('window_start', cutoff).then(
      () => {},
      () => {},
    );
  }
}

export function buildSearchText(
  title: string,
  description: string,
  tags: string[],
  content: {
    days?: Array<{
      meals?: Array<{
        dishes?: Array<{ name?: string; desc?: string; ingredients?: string[] }>;
      }>;
    }>;
  },
): string {
  const parts: string[] = [title, description, ...tags];
  for (const day of content.days ?? []) {
    for (const meal of day.meals ?? []) {
      for (const dish of meal.dishes ?? []) {
        if (dish.name) parts.push(dish.name);
        if (dish.desc) parts.push(dish.desc);
        for (const ing of dish.ingredients ?? []) {
          parts.push(ing);
        }
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function stripDatesFromMenu<
  T extends {
    days: Array<{ dayIndex?: number; date?: string; meals?: unknown[]; tip?: string }>;
  },
>(content: T): T {
  return {
    ...content,
    days: content.days.map((day, index) => {
      const { date: _omitted, ...rest } = day;
      return {
        ...rest,
        dayIndex: index + 1,
      };
    }),
  };
}

export function verifyAdminPassword(
  provided: string,
  expectedEnv = process.env.ADMIN_PASSWORD || '',
): boolean {
  if (!expectedEnv || !provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedEnv, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function generateRandomBase64UrlId(bytes = 16): string {
  return randomBytes(bytes).toString('base64url');
}
