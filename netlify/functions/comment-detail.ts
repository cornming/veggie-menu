import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import { isValidUuid, verifySecret } from './_lib/security.js';
import { extractLastPathSegment, handleFunctionError, jsonResponse } from './_lib/http.js';

const DeleteCommentSchema = z.object({
  deleteToken: z.string().min(1, '缺少刪除憑證'),
});

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    if (req.method !== 'DELETE') {
      return jsonResponse(405, { error: '不支援的請求方法' });
    }

    const commentId = extractLastPathSegment(req.url);
    if (!commentId) return jsonResponse(400, { error: '缺少留言 ID' });
    if (!isValidUuid(commentId)) return jsonResponse(400, { error: 'ID 格式不正確' });

    const parsed = DeleteCommentSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonResponse(400, { error: parsed.error.issues[0]?.message || '格式錯誤' });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase
      .from('comments')
      .select('id, delete_token_hash')
      .eq('id', commentId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!existing) return jsonResponse(404, { error: '找不到此留言' });

    if (!verifySecret(parsed.data.deleteToken, existing.delete_token_hash)) {
      return jsonResponse(403, { error: '無權限刪除此留言（僅能刪除本機發表的留言）' });
    }

    const { error: delErr } = await supabase.from('comments').delete().eq('id', commentId);
    if (delErr) throw new Error(`刪除留言失敗：${delErr.message}`);

    return jsonResponse(200, { ok: true });
  } catch (err) {
    return handleFunctionError(err);
  }
}
