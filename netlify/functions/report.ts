import type { Context } from '@netlify/functions';
import { z } from 'zod';
import { getSupabaseAdmin } from './_lib/supabase.js';
import { enforceRateLimit, hashIp, REPORT_HIDE_THRESHOLD } from './_lib/security.js';
import { getClientIp, handleFunctionError, jsonResponse } from './_lib/http.js';

const ReportSchema = z.object({
  targetType: z.enum(['post', 'comment']),
  targetId: z.string().uuid('目標 ID 格式不正確'),
  deviceId: z.string().trim().min(6).max(120),
  reason: z.string().trim().max(200).default(''),
});

export default async function handler(req: Request, context: Context): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return jsonResponse(405, { error: '不支援的請求方法' });
    }

    const parsed = ReportSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonResponse(400, { error: parsed.error.issues[0]?.message || '檢舉資料不正確' });
    }

    const supabase = getSupabaseAdmin();
    await enforceRateLimit(supabase, hashIp(getClientIp(req, context)), 'submit_report', 20);
    const { targetType, targetId, deviceId, reason } = parsed.data;
    const tableName = targetType === 'post' ? 'posts' : 'comments';

    const { data: targetRow } = await supabase
      .from(tableName)
      .select('id')
      .eq('id', targetId)
      .maybeSingle();

    if (!targetRow) {
      return jsonResponse(404, { error: '找不到檢舉目標' });
    }

    const { error: insertErr } = await supabase.from('reports').upsert(
      {
        target_type: targetType,
        target_id: targetId,
        device_id: deviceId,
        reason,
      },
      { onConflict: 'target_type,target_id,device_id', ignoreDuplicates: true },
    );

    if (insertErr) {
      throw new Error(`記錄檢舉失敗：${insertErr.message}`);
    }

    const { count } = await supabase
      .from('reports')
      .select('*', { count: 'exact', head: true })
      .eq('target_type', targetType)
      .eq('target_id', targetId);

    const reportCount = count ?? 0;
    const shouldHide = reportCount >= REPORT_HIDE_THRESHOLD;

    await supabase
      .from(tableName)
      .update({
        report_count: reportCount,
        ...(shouldHide ? { hidden: true } : {}),
      })
      .eq('id', targetId);

    return jsonResponse(200, {
      ok: true,
      report_count: reportCount,
      hidden: shouldHide,
    });
  } catch (err) {
    return handleFunctionError(err);
  }
}
