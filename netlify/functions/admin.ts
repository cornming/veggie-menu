import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import { enforceRateLimit, hashIp, verifyAdminPassword } from './_lib/security.js';
import {
  extractLastPathSegment,
  getClientIp,
  handleFunctionError,
  jsonResponse,
} from './_lib/http.js';

const AdminActionSchema = z.object({
  targetType: z.enum(['post', 'comment']),
  targetId: z.string().uuid('目標 ID 格式不正確'),
  action: z.enum(['unhide', 'hide', 'delete']),
});

export default async function handler(req: Request, context: Context): Promise<Response> {
  try {
    if (!process.env.ADMIN_PASSWORD) {
      return jsonResponse(503, { error: '尚未於伺服器環境變數設定 ADMIN_PASSWORD。' });
    }

    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const supabaseForLimit = getSupabaseAdmin();
      await enforceRateLimit(
        supabaseForLimit,
        hashIp(getClientIp(req, context)),
        'admin_auth',
        30,
      );
    }

    const password = req.headers.get('x-admin-password') || '';
    if (!verifyAdminPassword(password)) {
      return jsonResponse(401, { error: '管理員密碼錯誤' });
    }

    const supabase = getSupabaseAdmin();
    const segment = extractLastPathSegment(req.url);

    if (req.method === 'GET' && segment === 'overview') {
      const [{ data: posts, error: pErr }, { data: comments, error: cErr }] = await Promise.all([
        supabase
          .from('posts')
          .select(
            'id, nickname, title, description, diet_type, days, meals, servings, tags, prompt_public, like_count, report_count, hidden, created_at, updated_at',
          )
          .or('hidden.eq.true,report_count.gt.0')
          .order('report_count', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('comments')
          .select('id, post_id, nickname, body, report_count, hidden, created_at')
          .or('hidden.eq.true,report_count.gt.0')
          .order('report_count', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (pErr) throw new Error(pErr.message);
      if (cErr) throw new Error(cErr.message);

      return jsonResponse(200, {
        posts: posts ?? [],
        comments: comments ?? [],
      });
    }

    if (req.method === 'POST' && segment === 'action') {
      const parsed = AdminActionSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return jsonResponse(400, { error: parsed.error.issues[0]?.message || '請求格式錯誤' });
      }

      const { targetType, targetId, action } = parsed.data;
      const table = targetType === 'post' ? 'posts' : 'comments';

      if (action === 'delete') {
        const { error } = await supabase.from(table).delete().eq('id', targetId);
        if (error) throw new Error(error.message);
      } else {
        const hidden = action === 'hide';
        const { error } = await supabase
          .from(table)
          .update({
            hidden,
            ...(action === 'unhide' ? { report_count: 0 } : {}),
          })
          .eq('id', targetId);
        if (error) throw new Error(error.message);
        if (action === 'unhide') {
          await supabase
            .from('reports')
            .delete()
            .eq('target_type', targetType)
            .eq('target_id', targetId);
        }
      }

      return jsonResponse(200, { ok: true });
    }

    return jsonResponse(404, { error: '未知的管理員操作路徑' });
  } catch (err) {
    return handleFunctionError(err);
  }
}
