import { getSupabaseAdmin } from '../netlify/functions/_lib/supabase.js';

const DIET_LABELS: Record<string, string> = {
  vegan: '全素（純素）',
  ovo: '蛋素',
  lacto: '奶素',
  ovo_lacto: '蛋奶素',
  five_pungent: '植物五辛素',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const indexRes = await fetch(`${url.origin}/index.html`);
  let html = await indexRes.text();

  const postId = url.searchParams.get('id')?.trim() || '';
  if (!UUID_REGEX.test(postId) || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response(html, {
      status: indexRes.status,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: post } = await supabase
      .from('posts')
      .select('title, description, diet_type, days, nickname')
      .eq('id', postId)
      .eq('hidden', false)
      .maybeSingle();

    if (post) {
      const dietLabel = DIET_LABELS[post.diet_type] || '素食';
      const ogTitle = escapeHtmlAttr(`${post.title}｜${dietLabel} ${post.days} 天菜單`);
      const rawDesc =
        post.description?.trim() ||
        `由 ${post.nickname} 分享的 ${post.days} 天${dietLabel}菜單，歡迎一鍵套用到自己的日曆！`;
      const ogDesc = escapeHtmlAttr(rawDesc.slice(0, 140));
      const ogImage = escapeHtmlAttr(`${url.origin}/og-cover.png`);

      html = html
        .replace(/<title>.*?<\/title>/i, `<title>${ogTitle}</title>`)
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:title" content="${ogTitle}" />`,
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:description" content="${ogDesc}" />`,
        )
        .replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:image" content="${ogImage}" />`,
        );
    }
  } catch {
    // 查詢失敗時安全降級回傳原始 index.html
  }

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
