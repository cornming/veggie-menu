import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { MenuDataSchema } from '../../src/lib/schemas.js';
import { getSupabaseAdmin } from './_lib/supabase.js';
import {
  assertBodySize,
  enforceRateLimit,
  generateRandomBase64UrlId,
  hashIp,
} from './_lib/security.js';
import {
  extractLastPathSegment,
  getClientIp,
  handleFunctionError,
  jsonResponse,
} from './_lib/http.js';

const CreatePrivateLinkSchema = z.object({
  content: MenuDataSchema,
});

export default async function handler(req: Request, context: Context): Promise<Response> {
  try {
    const supabase = getSupabaseAdmin();

    if (req.method === 'GET') {
      const id = extractLastPathSegment(req.url);
      if (!id || id === 'private-links') {
        return jsonResponse(400, { error: '缺少私人連結代碼' });
      }

      const { data, error } = await supabase
        .from('private_links')
        .select('id, content, created_at')
        .eq('id', id)
        .maybeSingle();

      if (error) throw new Error(`讀取私人連結失敗：${error.message}`);
      if (!data) return jsonResponse(404, { error: '找不到此私人連結，可能已失效或不存在' });

      return jsonResponse(200, data);
    }

    if (req.method === 'POST') {
      const rawBody = await req.text();
      assertBodySize(rawBody);

      const ipHash = hashIp(getClientIp(req, context));
      await enforceRateLimit(supabase, ipHash, 'create_private_link', 20);

      let parsedBody: unknown;
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        return jsonResponse(400, { error: 'JSON 格式不正確' });
      }

      const parsed = CreatePrivateLinkSchema.safeParse(parsedBody);
      if (!parsed.success) {
        return jsonResponse(400, { error: '菜單格式不正確' });
      }

      // 16 bytes -> 22 字元 base64url 隨機 ID
      const id = generateRandomBase64UrlId(16);
      const { error } = await supabase.from('private_links').insert({
        id,
        content: parsed.data.content,
      });

      if (error) throw new Error(`建立私人連結失敗：${error.message}`);

      return jsonResponse(201, {
        id,
        url: `/m/${id}`,
      });
    }

    return jsonResponse(405, { error: '不支援的請求方法' });
  } catch (err) {
    return handleFunctionError(err);
  }
}
