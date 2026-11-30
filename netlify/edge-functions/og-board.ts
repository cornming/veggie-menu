// Netlify Edge Function：為 /board/:id 動態注入 LINE / 社群分享的 OG 預覽標籤

const DIET_LABELS: Record<string, string> = {
  vegan: '全素（純素）',
  ovo: '蛋素',
  lacto: '奶素',
  ovo_lacto: '蛋奶素',
  five_pungent: '植物五辛素',
};

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface EdgeContext {
  next: () => Promise<Response>;
}

declare const Deno: {
  env: { get: (key: string) => string | undefined };
};

export default async function handler(request: Request, context: EdgeContext): Promise<Response> {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const url = new URL(request.url);
  const match = url.pathname.match(/^\/board\/([0-9a-f-]{36})$/i);
  if (!match) {
    return response;
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return response;
  }

  const postId = match[1];
  try {
    const apiRes = await fetch(
      `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/posts?id=eq.${postId}&hidden=eq.false&select=title,description,diet_type,days,nickname`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      },
    );
    if (!apiRes.ok) {
      return response;
    }

    const rows = (await apiRes.json()) as Array<{
      title: string;
      description: string;
      diet_type: string;
      days: number;
      nickname: string;
    }>;
    const post = rows[0];
    if (!post) {
      return response;
    }

    const dietLabel = DIET_LABELS[post.diet_type] || '素食';
    const ogTitle = escapeHtmlAttr(`${post.title}｜${dietLabel} ${post.days} 天菜單`);
    const rawDesc =
      post.description?.trim() ||
      `由 ${post.nickname} 分享的 ${post.days} 天${dietLabel}菜單，歡迎一鍵套用到自己的日曆！`;
    const ogDesc = escapeHtmlAttr(rawDesc.slice(0, 140));
    const ogImage = escapeHtmlAttr(`${url.origin}/og-cover.png`);

    let html = await response.text();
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

    return new Response(html, {
      status: response.status,
      headers: response.headers,
    });
  } catch {
    return response;
  }
}
