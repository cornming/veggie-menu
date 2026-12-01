import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import { isValidUuid } from './_lib/security.js';
import { extractPostIdFromSubroute, handleFunctionError, jsonResponse } from './_lib/http.js';

const LikeBodySchema = z.object({
  deviceId: z.string().trim().min(6).max(120),
});

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return jsonResponse(405, { error: '不支援的請求方法' });
    }

    const postId = extractPostIdFromSubroute(req.url);
    if (!postId) return jsonResponse(400, { error: '缺少貼文 ID' });
    if (!isValidUuid(postId)) return jsonResponse(400, { error: 'ID 格式不正確' });

    const parsed = LikeBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonResponse(400, { error: '裝置識別碼格式錯誤' });
    }

    const supabase = getSupabaseAdmin();
    const { deviceId } = parsed.data;

    const { data: postExists } = await supabase
      .from('posts')
      .select('id, hidden')
      .eq('id', postId)
      .maybeSingle();

    if (!postExists || postExists.hidden) {
      return jsonResponse(404, { error: '找不到此貼文' });
    }

    const { data: existingLike } = await supabase
      .from('likes')
      .select('post_id')
      .eq('post_id', postId)
      .eq('device_id', deviceId)
      .maybeSingle();

    let liked = false;
    if (existingLike) {
      await supabase.from('likes').delete().eq('post_id', postId).eq('device_id', deviceId);
      liked = false;
    } else {
      await supabase.from('likes').insert({ post_id: postId, device_id: deviceId });
      liked = true;
    }

    const { count } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);

    const likeCount = count ?? 0;
    await supabase.from('posts').update({ like_count: likeCount }).eq('id', postId);

    return jsonResponse(200, { liked, like_count: likeCount });
  } catch (err) {
    return handleFunctionError(err);
  }
}
