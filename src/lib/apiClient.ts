import { getDeviceId } from './storage';
import type { BoardComment, BoardPostDetail, BoardPostSummary, DietType, MenuData } from './types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`伺服器回應格式錯誤（HTTP ${res.status}）`);
    }
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `請求失敗（HTTP ${res.status}）`;
    throw new Error(message);
  }

  return data as T;
}

export interface PostsQuery {
  dietType?: DietType | '';
  daysRange?: '1' | 'week' | 'month' | '';
  tag?: string;
  q?: string;
  sort?: 'latest' | 'likes';
  page?: number;
}

export async function fetchPosts(query: PostsQuery): Promise<{
  posts: BoardPostSummary[];
  total: number;
}> {
  const params = new URLSearchParams();
  if (query.dietType) params.set('dietType', query.dietType);
  if (query.daysRange) params.set('daysRange', query.daysRange);
  if (query.tag) params.set('tag', query.tag);
  if (query.q) params.set('q', query.q);
  if (query.sort) params.set('sort', query.sort);
  if (query.page) params.set('page', String(query.page));
  params.set('deviceId', getDeviceId());

  return requestJson(`/api/posts?${params.toString()}`);
}

export async function createPost(payload: {
  nickname: string;
  title: string;
  description: string;
  tags: string[];
  promptPublic: boolean;
  managePassword: string;
  content: MenuData;
}): Promise<{ id: string }> {
  return requestJson('/api/posts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPostDetail(id: string): Promise<{ post: BoardPostDetail }> {
  const params = new URLSearchParams({ deviceId: getDeviceId() });
  return requestJson(`/api/posts/${encodeURIComponent(id)}?${params.toString()}`);
}

export async function updatePost(
  id: string,
  payload: {
    managePassword: string;
    title?: string;
    description?: string;
    tags?: string[];
    promptPublic?: boolean;
  },
): Promise<{ ok: boolean }> {
  return requestJson(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deletePost(
  id: string,
  managePassword: string,
): Promise<{ ok: boolean }> {
  return requestJson(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify({ managePassword }),
  });
}

export async function togglePostLike(
  id: string,
): Promise<{ liked: boolean; like_count: number }> {
  return requestJson(`/api/posts/${encodeURIComponent(id)}/like`, {
    method: 'POST',
    body: JSON.stringify({ deviceId: getDeviceId() }),
  });
}

export async function fetchComments(
  postId: string,
): Promise<{ comments: BoardComment[] }> {
  return requestJson(`/api/posts/${encodeURIComponent(postId)}/comments`);
}

export async function createComment(
  postId: string,
  payload: { nickname: string; body: string; dishId?: string },
): Promise<{ comment: BoardComment; deleteToken: string }> {
  return requestJson(`/api/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteComment(
  commentId: string,
  deleteToken: string,
): Promise<{ ok: boolean }> {
  return requestJson(`/api/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
    body: JSON.stringify({ deleteToken }),
  });
}

export async function submitReport(payload: {
  targetType: 'post' | 'comment';
  targetId: string;
  reason?: string;
}): Promise<{ ok: boolean; report_count: number; hidden: boolean }> {
  return requestJson('/api/report', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      deviceId: getDeviceId(),
    }),
  });
}

export async function createPrivateLink(
  content: MenuData,
): Promise<{ id: string; url: string }> {
  return requestJson('/api/private-links', {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function fetchPrivateLink(
  id: string,
): Promise<{ id: string; content: MenuData; created_at: string }> {
  return requestJson(`/api/private-links/${encodeURIComponent(id)}`);
}

export interface AdminOverview {
  posts: Array<BoardPostSummary & { hidden: boolean }>;
  comments: Array<BoardComment & { hidden: boolean }>;
}

export async function fetchAdminOverview(adminPassword: string): Promise<AdminOverview> {
  return requestJson('/api/admin/overview', {
    headers: {
      'x-admin-password': adminPassword,
    },
  });
}

export async function adminAction(
  adminPassword: string,
  payload: {
    targetType: 'post' | 'comment';
    targetId: string;
    action: 'unhide' | 'hide' | 'delete';
  },
): Promise<{ ok: boolean }> {
  return requestJson('/api/admin/action', {
    method: 'POST',
    headers: {
      'x-admin-password': adminPassword,
    },
    body: JSON.stringify(payload),
  });
}
