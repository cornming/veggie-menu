import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import {
  enforceRateLimit,
  generateRandomBase64UrlId,
  hashIp,
  hashSecret,
  isValidUuid,
} from './_lib/security.js';
import {
  extractPostIdFromSubroute,
  getClientIp,
  handleFunctionError,
  jsonResponse,
} from './_lib/http.js';

const CreateCommentSchema = z.object({
  nickname: z.string().trim().min(1, '請填寫暱稱').max(30),
  body: z.string().trim().min(1, '請填寫留言內容').max(500, '留言最多 500 字'),
  dishId: z.string().trim().max(120).optional(),
});

export default async function handler(req: Request, context: Context): Promise<Response> {
  try {
    const supabase = getSupabaseAdmin();
    const postId = extractPostIdFromSubroute(req.url);
    if (!postId) return jsonResponse(400, { error: '缺少貼文 ID' });
    if (!isValidUuid(postId)) return jsonResponse(400, { error: 'ID 格式不正確' });

    if (req.method === 'GET') {
      const { data: comments, error } = await supabase
        .from('comments')
        .select('id, post_id, dish_id, nickname, body, report_count, created_at')
        .eq('post_id', postId)
        .eq('hidden', false)
        .order('created_at', { ascending: true });

      if (error) throw new Error(`讀取留言失敗：${error.message}`);
      return jsonResponse(200, { comments: comments ?? [] });
    }

    if (req.method === 'POST') {
      const ipHash = hashIp(getClientIp(req, context));
      await enforceRateLimit(supabase, ipHash, 'create_comment', 30);

      const parsed = CreateCommentSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return jsonResponse(400, { error: parsed.error.issues[0]?.message || '留言格式錯誤' });
      }

      const { data: post } = await supabase
        .from('posts')
        .select('id, hidden')
        .eq('id', postId)
        .maybeSingle();

      if (!post || post.hidden) {
        return jsonResponse(404, { error: '找不到此貼文' });
      }

      const deleteToken = generateRandomBase64UrlId(18);
      const { data: inserted, error } = await supabase
        .from('comments')
        .insert({
          post_id: postId,
          dish_id: parsed.data.dishId || null,
          nickname: parsed.data.nickname,
          body: parsed.data.body,
          delete_token_hash: hashSecret(deleteToken),
        })
        .select('id, post_id, dish_id, nickname, body, report_count, created_at')
        .single();

      if (error || !inserted) {
        throw new Error(`新增留言失敗：${error?.message || '未知錯誤'}`);
      }

      return jsonResponse(201, { comment: inserted, deleteToken });
    }

    return jsonResponse(405, { error: '不支援的請求方法' });
  } catch (err) {
    return handleFunctionError(err);
  }
}
