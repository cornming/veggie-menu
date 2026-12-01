import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { MenuDataSchema } from '../../src/lib/schemas.js';
import { getSupabaseAdmin } from './_lib/supabase.js';
import {
  assertBodySize,
  buildSearchText,
  enforceRateLimit,
  escapeIlikePattern,
  hashIp,
  hashSecret,
  stripDatesFromMenu,
} from './_lib/security.js';
import { getClientIp, handleFunctionError, jsonResponse } from './_lib/http.js';

const CreatePostSchema = z.object({
  nickname: z.string().trim().min(1, '請填寫暱稱').max(30, '暱稱最多 30 字'),
  title: z.string().trim().min(1, '請填寫標題').max(80, '標題最多 80 字'),
  description: z.string().trim().max(500, '心得說明最多 500 字').default(''),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  promptPublic: z.boolean().default(false),
  managePassword: z.string().min(4, '管理密碼至少 4 個字元').max(64),
  content: MenuDataSchema,
});

export default async function handler(req: Request, context: Context): Promise<Response> {
  try {
    const supabase = getSupabaseAdmin();

    if (req.method === 'GET') {
      const url = new URL(req.url);
      const dietType = url.searchParams.get('dietType')?.trim() || '';
      const daysRange = url.searchParams.get('daysRange')?.trim() || '';
      const tag = url.searchParams.get('tag')?.trim() || '';
      const q = url.searchParams.get('q')?.trim() || '';
      const sort = url.searchParams.get('sort') === 'likes' ? 'likes' : 'latest';
      const deviceId = url.searchParams.get('deviceId')?.trim() || '';
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const pageSize = 12;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('posts')
        .select(
          'id, nickname, title, description, diet_type, days, meals, servings, tags, prompt_public, like_count, report_count, created_at, updated_at',
          { count: 'exact' },
        )
        .eq('hidden', false);

      if (dietType) {
        query = query.eq('diet_type', dietType);
      }
      if (daysRange === '1') {
        query = query.eq('days', 1);
      } else if (daysRange === 'week') {
        query = query.gte('days', 2).lte('days', 7);
      } else if (daysRange === 'month') {
        query = query.gte('days', 8);
      }
      if (tag) {
        query = query.contains('tags', [tag]);
      }
      if (q) {
        query = query.ilike('search_text', `%${escapeIlikePattern(q.slice(0, 80))}%`);
      }

      query =
        sort === 'likes'
          ? query.order('like_count', { ascending: false }).order('created_at', { ascending: false })
          : query.order('created_at', { ascending: false });

      const { data: posts, count, error } = await query.range(from, to);
      if (error) {
        throw new Error(`讀取佈告欄失敗：${error.message}`);
      }

      const postList = posts ?? [];
      let likedSet = new Set<string>();
      if (deviceId && postList.length > 0) {
        const ids = postList.map((p) => p.id);
        const { data: likesData } = await supabase
          .from('likes')
          .select('post_id')
          .eq('device_id', deviceId)
          .in('post_id', ids);
        likedSet = new Set((likesData ?? []).map((row) => row.post_id));
      }

      return jsonResponse(200, {
        posts: postList.map((p) => ({
          ...p,
          liked_by_me: likedSet.has(p.id),
        })),
        total: count ?? postList.length,
      });
    }

    if (req.method === 'POST') {
      const rawBody = await req.text();
      assertBodySize(rawBody);

      const ipHash = hashIp(getClientIp(req, context));
      await enforceRateLimit(supabase, ipHash, 'create_post', 10);

      let parsedBody: unknown;
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        return jsonResponse(400, { error: 'JSON 格式不正確' });
      }

      const parsed = CreatePostSchema.safeParse(parsedBody);
      if (!parsed.success) {
        return jsonResponse(400, {
          error: parsed.error.issues[0]?.message || '輸入欄位格式錯誤',
        });
      }

      const input = parsed.data;
      const contentInput = input.content;
      const sanitizedContent = stripDatesFromMenu({
        ...contentInput,
        days: contentInput.days ?? [],
      });
      const tags = Array.from(new Set(input.tags.map((t) => t.trim()).filter(Boolean)));
      const searchText = buildSearchText(
        input.title,
        input.description,
        tags,
        sanitizedContent,
      );

      const { data: inserted, error } = await supabase
        .from('posts')
        .insert({
          nickname: input.nickname,
          title: input.title,
          description: input.description,
          diet_type: contentInput.settings.dietType,
          days: sanitizedContent.days.length,
          meals: contentInput.settings.meals,
          servings: contentInput.settings.servings,
          tags,
          prompt_public: input.promptPublic,
          prompt: input.promptPublic ? contentInput.settings.prompt : '',
          content: sanitizedContent,
          search_text: searchText,
          manage_password_hash: hashSecret(input.managePassword),
        })
        .select('id')
        .single();

      if (error || !inserted) {
        throw new Error(`建立貼文失敗：${error?.message || '未知錯誤'}`);
      }

      return jsonResponse(201, { id: inserted.id });
    }

    return jsonResponse(405, { error: '不支援的請求方法' });
  } catch (err) {
    return handleFunctionError(err);
  }
}
