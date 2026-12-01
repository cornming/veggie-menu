import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, Search, Tag } from 'lucide-react';
import { fetchPosts, togglePostLike } from '../lib/apiClient';
import { DIET_RULES, MEAL_LABELS } from '../lib/dietRules';
import type { BoardPostSummary, DietType } from '../lib/types';

const POPULAR_TAGS = ['快速', '便當', '省錢', '高蛋白', '學生', '電鍋料理'];
const VALID_DIETS = new Set<string>(['vegan', 'ovo', 'lacto', 'ovo_lacto', 'five_pungent']);
const VALID_DAYS = new Set<string>(['1', 'week', 'month']);

export function BoardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<BoardPostSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const rawDiet = searchParams.get('diet') || '';
  const dietType: DietType | '' = VALID_DIETS.has(rawDiet) ? (rawDiet as DietType) : '';
  const rawDays = searchParams.get('days') || '';
  const daysRange: '1' | 'week' | 'month' | '' = VALID_DAYS.has(rawDays)
    ? (rawDays as '1' | 'week' | 'month')
    : '';
  const tag = searchParams.get('tag') || '';
  const q = searchParams.get('q') || '';
  const sort: 'latest' | 'likes' = searchParams.get('sort') === 'likes' ? 'likes' : 'latest';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [qDraft, setQDraft] = useState(q);

  useEffect(() => {
    setQDraft(q);
  }, [q]);

  const updateQuery = (
    updates: Partial<{
      diet: string;
      days: string;
      tag: string;
      q: string;
      sort: string;
      page: number;
    }>,
  ) => {
    const next = new URLSearchParams(searchParams);
    const entries: Array<[string, string | number | undefined]> = [
      ['diet', updates.diet],
      ['days', updates.days],
      ['tag', updates.tag],
      ['q', updates.q],
      ['sort', updates.sort],
      ['page', updates.page !== undefined ? (updates.page > 1 ? String(updates.page) : '') : undefined],
    ];
    for (const [k, v] of entries) {
      if (v === undefined) continue;
      const str = String(v).trim();
      if (str) {
        next.set(k, str);
      } else {
        next.delete(k);
      }
    }
    setSearchParams(next);
  };

  useEffect(() => {
    let active = true;
    const loadList = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchPosts({
          dietType,
          daysRange,
          tag,
          q,
          sort,
          page,
        });
        if (!active) return;
        setPosts(res.posts);
        setTotal(res.total);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : '無法讀取佈告欄資料');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadList();
    return () => {
      active = false;
    };
  }, [dietType, daysRange, tag, q, sort, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateQuery({ q: qDraft, page: 1 });
  };

  const handleToggleLike = async (postId: string) => {
    try {
      const res = await togglePostLike(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, liked_by_me: res.liked, like_count: res.like_count } : p,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '按讚失敗');
    }
  };

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="row-between">
          <div>
            <h1 style={{ fontSize: '1.35rem' }}>菜單分享佈告欄</h1>
            <p className="help-text" style={{ margin: '0.2rem 0 0' }}>
              看看素友們規劃的菜單，喜歡的可以直接一鍵套用到你的本機日曆！
            </p>
          </div>
          <Link to="/" className="btn btn-primary btn-sm">
            規劃並分享我的菜單
          </Link>
        </div>

        <form className="row-wrap" onSubmit={handleSearchSubmit}>
          <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
            <input
              className="input"
              placeholder="搜尋菜名、食材、標題或關鍵字…"
              value={qDraft}
              onChange={(e) => {
                const val = e.target.value;
                setQDraft(val);
                if (!val.trim() && q) {
                  updateQuery({ q: '', page: 1 });
                }
              }}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            <Search size={15} /> 搜尋
          </button>
        </form>

        <div className="grid-3">
          <div>
            <label className="label" htmlFor="filter-diet">素食類型</label>
            <select
              id="filter-diet"
              className="select"
              value={dietType}
              onChange={(e) => {
                updateQuery({ diet: e.target.value, page: 1 });
              }}
            >
              <option value="">全部素食類型</option>
              {(Object.keys(DIET_RULES) as DietType[]).map((k) => (
                <option key={k} value={k}>
                  {DIET_RULES[k].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="filter-days">菜單天數</label>
            <select
              id="filter-days"
              className="select"
              value={daysRange}
              onChange={(e) => {
                updateQuery({ days: e.target.value, page: 1 });
              }}
            >
              <option value="">全部天數</option>
              <option value="1">一天（1 天）</option>
              <option value="week">一週（2–7 天）</option>
              <option value="month">一個月（8–31 天）</option>
            </select>
          </div>

          <div>
            <label className="label" htmlFor="filter-sort">排序方式</label>
            <select
              id="filter-sort"
              className="select"
              value={sort}
              onChange={(e) => {
                updateQuery({ sort: e.target.value, page: 1 });
              }}
            >
              <option value="latest">最新發布</option>
              <option value="likes">最多讚</option>
            </select>
          </div>
        </div>

        <div className="row-wrap">
          <Tag size={15} color="var(--text-muted)" />
          <button
            type="button"
            className={`pill ${tag === '' ? 'selected' : ''}`}
            onClick={() => {
              updateQuery({ tag: '', page: 1 });
            }}
          >
            全部標籤
          </button>
          {POPULAR_TAGS.map((t) => (
            <button
              key={t}
              type="button"
              className={`pill ${tag === t ? 'selected' : ''}`}
              onClick={() => {
                updateQuery({ tag: tag === t ? '' : t, page: 1 });
              }}
            >
              #{t}
            </button>
          ))}
        </div>
      </section>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="card">載入菜單佈告欄中…</div>
      ) : posts.length === 0 ? (
        <div className="card stack-sm">
          <p style={{ margin: 0 }}>目前沒有符合條件的分享菜單。</p>
          <span className="help-text">
            你可以試著放寬篩選條件，或成為第一位分享這類菜單的人！
          </span>
        </div>
      ) : (
        <div className="grid-2">
          {posts.map((post) => (
            <article key={post.id} className="card stack-sm">
              <div className="row-between">
                <span className="badge">{DIET_RULES[post.diet_type]?.label ?? post.diet_type}</span>
                <span className="help-text">
                  {new Date(post.created_at).toLocaleDateString('zh-TW')}
                </span>
              </div>

              <Link
                to={`/board/${post.id}`}
                style={{ fontSize: '1.12rem', fontWeight: 700, color: 'var(--text)' }}
              >
                {post.title}
              </Link>

              {post.description && (
                <p className="help-text" style={{ margin: 0 }}>
                  {post.description}
                </p>
              )}

              <div className="row-wrap" style={{ gap: '0.35rem' }}>
                <span className="badge badge-accent">{post.days} 天</span>
                <span className="ingredient-chip">{post.servings} 人份</span>
                <span className="ingredient-chip">
                  {post.meals.map((m) => MEAL_LABELS[m] ?? m).join(' / ')}
                </span>
                {post.tags.map((t) => (
                  <span key={t} className="ingredient-chip">
                    #{t}
                  </span>
                ))}
              </div>

              <div className="row-between" style={{ marginTop: 'auto', paddingTop: '0.35rem' }}>
                <span className="help-text">分享者：{post.nickname}</span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className={`btn btn-sm ${post.liked_by_me ? 'btn-accent' : ''}`}
                    onClick={() => handleToggleLike(post.id)}
                  >
                    <Heart size={14} fill={post.liked_by_me ? 'currentColor' : 'none'} />
                    {post.like_count}
                  </button>
                  <Link to={`/board/${post.id}`} className="btn btn-sm btn-primary">
                    查看與套用
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {total > 12 && (
        <div className="row-wrap" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={page <= 1}
            onClick={() => updateQuery({ page: page - 1 })}
          >
            上一頁
          </button>
          <span className="help-text">
            第 {page} 頁（共 {Math.ceil(total / 12)} 頁）
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={page >= Math.ceil(total / 12)}
            onClick={() => updateQuery({ page: page + 1 })}
          >
            下一頁
          </button>
        </div>
      )}
    </div>
  );
}
