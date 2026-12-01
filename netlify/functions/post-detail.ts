import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import {
  buildSearchText,
  isValidUuid,
  sanitizePostForPublicResponse,
  verifySecret,
} from './_lib/security.js';
import { extractLastPathSegment, handleFunctionError, jsonResponse } from './_lib/http.js';

const UpdatePostSchema = z.object({
  managePassword: z.string().min(1, '請輸入管理密碼'),
  title: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).optional(),
  promptPublic: z.boolean().optional(),
});

const DeletePostSchema = z.object({
  managePassword: z.string().min(1, '請輸入管理密碼'),
});

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    const supabase = getSupabaseAdmin();
    const id = extractLastPathSegment(req.url);
    if (!id) {
      return jsonResponse(400, { error: '缺少貼文 ID' });
    }
    if (!isValidUuid(id)) {
      return jsonResponse(400, { error: 'ID 格式不正確' });
    }

    if (req.method === 'GET') {
      const url = new URL(req.url);
      const deviceId = url.searchParams.get('deviceId')?.trim() || '';

      const { data: post, error } = await supabase
        .from('posts')
        .select(
          'id, nickname, title, description, diet_type, days, meals, servings, tags, prompt_public, prompt, content, like_count, report_count, hidden, created_at, updated_at',
        )
        .eq('id', id)
        .maybeSingle();

      if (error) throw new Error(`讀取貼文失敗：${error.message}`);
      if (!post || post.hidden) {
        return jsonResponse(404, { error: '找不到此貼文，或貼文已被隱藏' });
      }

      let likedByMe = false;
      if (deviceId) {
        const { data: likeRow } = await supabase
          .from('likes')
          .select('post_id')
          .eq('post_id', id)
          .eq('device_id', deviceId)
          .maybeSingle();
        likedByMe = Boolean(likeRow);
      }

      const sanitizedPost = sanitizePostForPublicResponse(
        post as typeof post & {
          prompt_public: boolean;
          prompt: string;
          content?: { settings?: { prompt?: string } };
        },
      );

      return jsonResponse(200, {
        post: {
          ...sanitizedPost,
          liked_by_me: likedByMe,
        },
      });
    }

    if (req.method === 'PATCH') {
      const parsed = UpdatePostSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return jsonResponse(400, { error: parsed.error.issues[0]?.message || '格式錯誤' });
      }

      const { data: existing, error: fetchErr } = await supabase
        .from('posts')
        .select('id, title, description, tags, content, prompt_public, manage_password_hash')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw new Error(fetchErr.message);
      if (!existing) return jsonResponse(404, { error: '找不到此貼文' });

      if (!verifySecret(parsed.data.managePassword, existing.manage_password_hash)) {
        return jsonResponse(403, { error: '管理密碼不正確' });
      }

      const nextTitle = parsed.data.title ?? existing.title;
      const nextDesc = parsed.data.description ?? existing.description;
      const nextTags = parsed.data.tags
        ? Array.from(new Set(parsed.data.tags.map((t) => t.trim()).filter(Boolean)))
        : existing.tags;
      const nextPromptPublic = parsed.data.promptPublic ?? existing.prompt_public;
      const contentObj = existing.content as {
        settings?: { prompt?: string };
        days?: Array<{ meals?: Array<{ dishes?: Array<{ name?: string; desc?: string; ingredients?: string[] }> }> }>;
      };

      const { error: updateErr } = await supabase
        .from('posts')
        .update({
          title: nextTitle,
          description: nextDesc,
          tags: nextTags,
          prompt_public: nextPromptPublic,
          prompt: nextPromptPublic ? contentObj.settings?.prompt ?? '' : '',
          search_text: buildSearchText(nextTitle, nextDesc, nextTags, contentObj),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (updateErr) throw new Error(`更新貼文失敗：${updateErr.message}`);
      return jsonResponse(200, { ok: true });
    }

    if (req.method === 'DELETE') {
      const parsed = DeletePostSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return jsonResponse(400, { error: parsed.error.issues[0]?.message || '請提供管理密碼' });
      }

      const { data: existing, error: fetchErr } = await supabase
        .from('posts')
        .select('id, manage_password_hash')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw new Error(fetchErr.message);
      if (!existing) return jsonResponse(404, { error: '找不到此貼文' });

      if (!verifySecret(parsed.data.managePassword, existing.manage_password_hash)) {
        return jsonResponse(403, { error: '管理密碼不正確' });
      }

      const { error: delErr } = await supabase.from('posts').delete().eq('id', id);
      if (delErr) throw new Error(`刪除貼文失敗：${delErr.message}`);
      return jsonResponse(200, { ok: true });
    }

    return jsonResponse(405, { error: '不支援的請求方法' });
  } catch (err) {
    return handleFunctionError(err);
  }
}
