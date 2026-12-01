import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  Flag,
  Heart,
  MessageSquare,
  Pencil,
  Share2,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { DayCard } from '../components/DayCard';
import { ShoppingListModal } from '../components/ShoppingListModal';
import { generateDishRecipe } from '../lib/aiClient';
import {
  createComment,
  deleteComment,
  deletePost,
  fetchComments,
  fetchPostDetail,
  submitReport,
  togglePostLike,
  updatePost,
} from '../lib/apiClient';
import { DIET_RULES } from '../lib/dietRules';
import {
  createLocalMenuRecord,
  getCommentDeleteToken,
  getLocalTodayIso,
  getPostManagePassword,
  loadAiConfig,
  loadMenus,
  loadSavedNickname,
  saveCommentDeleteToken,
  saveMenus,
  saveNickname,
  setActiveMenuId,
} from '../lib/storage';
import type { BoardComment, BoardPostDetail, Dish, MealType } from '../lib/types';

export function BoardDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [post, setPost] = useState<BoardPostDetail | null>(null);
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // 套用至本機日期
  const [applyDate, setApplyDate] = useState(() => getLocalTodayIso());

  // 管理貼文
  const [manageMode, setManageMode] = useState<'none' | 'edit' | 'delete'>('none');
  const [managePassword, setManagePassword] = useState(() => getPostManagePassword(id));
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editCustomTag, setEditCustomTag] = useState('');
  const [editPromptPublic, setEditPromptPublic] = useState(false);

  // 留言與預覽採買清單
  const [commentNick, setCommentNick] = useState(() => loadSavedNickname());
  const [commentBody, setCommentBody] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [showShoppingPreview, setShowShoppingPreview] = useState(false);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      setError('');
      try {
        const [detailRes, commentsRes] = await Promise.all([
          fetchPostDetail(id),
          fetchComments(id),
        ]);
        if (!active) return;
        setPost(detailRes.post);
        setEditTitle(detailRes.post.title);
        setEditDesc(detailRes.post.description);
        setEditTags(detailRes.post.tags ?? []);
        setEditPromptPublic(detailRes.post.prompt_public);
        setComments(commentsRes.comments);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : '無法讀取貼文');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [id]);

  const handleApplyToMine = () => {
    if (!post) return;
    const rec = createLocalMenuRecord(post.title, applyDate, post.content);
    const existing = loadMenus();
    saveMenus([rec, ...existing]);
    setActiveMenuId(rec.id);
    navigate('/');
  };

  const handleLike = async () => {
    if (!post) return;
    try {
      const res = await togglePostLike(post.id);
      setPost({ ...post, liked_by_me: res.liked, like_count: res.like_count });
    } catch (err) {
      setError(err instanceof Error ? err.message : '按讚失敗');
    }
  };

  const handleShareSocial = async () => {
    if (!post) return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title,
          text: `${post.title}（${DIET_RULES[post.diet_type]?.label} ${post.days} 天）`,
          url: shareUrl,
        });
        return;
      } catch {
        // 使用者取消或系統不支援，改開 LINE 分享
      }
    }
    const lineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}`;
    window.open(lineUrl, '_blank', 'noopener,noreferrer');
  };

  const handleReportPost = async () => {
    if (!post) return;
    const reason = window.prompt('請簡述檢舉原因（選填）：') ?? '';
    try {
      const res = await submitReport({
        targetType: 'post',
        targetId: post.id,
        reason,
      });
      setStatusMsg(
        res.hidden ? '已收到檢舉，此貼文因累積檢舉次數已自動隱藏。' : '已收到您的檢舉，感謝回報。',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '檢舉失敗');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    try {
      await updatePost(post.id, {
        managePassword,
        title: editTitle,
        description: editDesc,
        tags: editTags,
        promptPublic: editPromptPublic,
      });
      setPost({
        ...post,
        title: editTitle,
        description: editDesc,
        tags: editTags,
        prompt_public: editPromptPublic,
      });
      setManageMode('none');
      setStatusMsg('貼文已更新！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失敗');
    }
  };

  const handleToggleEditTag = (t: string) => {
    setEditTags((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : prev.length < 8 ? [...prev, t] : prev,
    );
  };

  const handleAddEditCustomTag = () => {
    const t = editCustomTag.trim();
    if (t && !editTags.includes(t) && editTags.length < 8) {
      setEditTags((prev) => [...prev, t]);
      setEditCustomTag('');
    }
  };

  const handleDeletePost = async () => {
    if (!post) return;
    try {
      await deletePost(post.id, managePassword);
      navigate('/board');
    } catch (err) {
      setError(err instanceof Error ? err.message : '刪除失敗');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !commentNick.trim() || !commentBody.trim()) return;
    setCommentBusy(true);
    setError('');
    try {
      const res = await createComment(post.id, {
        nickname: commentNick.trim(),
        body: commentBody.trim(),
      });
      saveCommentDeleteToken(res.comment.id, res.deleteToken);
      saveNickname(commentNick);
      setComments((prev) => [...prev, res.comment]);
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '留言失敗');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const token = getCommentDeleteToken(commentId);
    if (!token) return;
    try {
      await deleteComment(commentId, token);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : '刪除留言失敗');
    }
  };

  const handleReportComment = async (commentId: string) => {
    try {
      const res = await submitReport({
        targetType: 'comment',
        targetId: commentId,
      });
      if (res.hidden) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
      setStatusMsg('已收到留言檢舉，感謝回報。');
    } catch (err) {
      setError(err instanceof Error ? err.message : '檢舉留言失敗');
    }
  };

  const handleAddDishComment = async (dishId: string, nickname: string, body: string) => {
    if (!post) return;
    const res = await createComment(post.id, { nickname, body, dishId });
    saveCommentDeleteToken(res.comment.id, res.deleteToken);
    setComments((prev) => [...prev, res.comment]);
  };

  const handleFetchDishRecipe = async (dayIndex: number, mealType: MealType, dish: Dish) => {
    if (!post) return;
    const aiConfig = loadAiConfig();
    const recipe = await generateDishRecipe(aiConfig, post.content.settings, dish);
    setPost((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        content: {
          ...prev.content,
          days: prev.content.days.map((d) =>
            d.dayIndex !== dayIndex
              ? d
              : {
                  ...d,
                  meals: d.meals.map((m) =>
                    m.type !== mealType
                      ? m
                      : {
                          ...m,
                          dishes: m.dishes.map((item) =>
                            item.id === dish.id ? { ...item, recipe } : item,
                          ),
                        },
                  ),
                },
          ),
        },
      };
    });
  };

  const generalComments = useMemo(
    () => comments.filter((c) => !c.dish_id),
    [comments],
  );

  const dishCommentsMap = useMemo(() => {
    const map = new Map<string, BoardComment[]>();
    for (const c of comments) {
      if (!c.dish_id) continue;
      const list = map.get(c.dish_id) ?? [];
      list.push(c);
      map.set(c.dish_id, list);
    }
    return map;
  }, [comments]);

  if (loading) return <div className="card">載入貼文中…</div>;
  if (!post) {
    return (
      <div className="card stack-sm">
        <div className="alert alert-danger">{error || '找不到此貼文'}</div>
        <Link to="/board" className="btn btn-sm" style={{ width: 'fit-content' }}>
          <ArrowLeft size={14} /> 返回佈告欄
        </Link>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div className="row-between">
        <Link to="/board" className="btn btn-sm">
          <ArrowLeft size={14} /> 返回佈告欄
        </Link>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setManageMode((m) => (m === 'edit' ? 'none' : 'edit'))}
          >
            <Pencil size={14} /> 修改貼文
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => setManageMode((m) => (m === 'delete' ? 'none' : 'delete'))}
          >
            <Trash2 size={14} /> 刪除貼文
          </button>
        </div>
      </div>

      {statusMsg && <div className="alert alert-success">{statusMsg}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {manageMode === 'edit' && (
        <form className="card stack-sm" onSubmit={handleSaveEdit}>
          <strong>修改貼文（需驗證發布時設定的管理密碼）</strong>
          <input
            className="input"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="標題"
          />
          <textarea
            className="textarea"
            rows={2}
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            placeholder="心得說明"
          />
          <div>
            <span className="label">標籤（最多 8 個）</span>
            <div className="pill-group" style={{ marginBottom: '0.45rem' }}>
              {['快速', '便當', '省錢', '高蛋白', '學生', '電鍋料理'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`pill ${editTags.includes(t) ? 'selected' : ''}`}
                  onClick={() => handleToggleEditTag(t)}
                >
                  #{t}
                </button>
              ))}
              {editTags
                .filter((t) => !['快速', '便當', '省錢', '高蛋白', '學生', '電鍋料理'].includes(t))
                .map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="pill selected"
                    onClick={() => handleToggleEditTag(t)}
                    title="點擊移除"
                  >
                    #{t} ×
                  </button>
                ))}
            </div>
            <div className="row-wrap">
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="自訂標籤"
                value={editCustomTag}
                onChange={(e) => setEditCustomTag(e.target.value)}
              />
              <button type="button" className="btn btn-sm" onClick={handleAddEditCustomTag}>
                新增標籤
              </button>
            </div>
          </div>
          <label className="row-wrap" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={editPromptPublic}
              onChange={(e) => setEditPromptPublic(e.target.checked)}
            />
            <span>公開我當初給 AI 的提示詞</span>
          </label>
          <input
            type="password"
            className="input"
            value={managePassword}
            onChange={(e) => setManagePassword(e.target.value)}
            placeholder="管理密碼"
          />
          <div className="row-wrap">
            <button type="submit" className="btn btn-primary btn-sm">
              儲存修改
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setManageMode('none')}>
              取消
            </button>
          </div>
        </form>
      )}

      {manageMode === 'delete' && (
        <div className="card stack-sm">
          <strong>刪除貼文（需驗證管理密碼）</strong>
          <input
            type="password"
            className="input"
            value={managePassword}
            onChange={(e) => setManagePassword(e.target.value)}
            placeholder="請輸入管理密碼"
          />
          <div className="row-wrap">
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeletePost}>
              確認永久刪除
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setManageMode('none')}>
              取消
            </button>
          </div>
        </div>
      )}

      <section className="card stack-md">
        <div className="row-between">
          <div className="row-wrap">
            <span className="badge">{DIET_RULES[post.diet_type]?.label}</span>
            <span className="badge badge-accent">{post.days} 天</span>
            <span className="ingredient-chip">{post.servings} 人份</span>
          </div>
          <span className="help-text">
            分享者：{post.nickname} · {new Date(post.created_at).toLocaleDateString('zh-TW')}
          </span>
        </div>

        <h1 style={{ fontSize: '1.45rem' }}>{post.title}</h1>
        {post.description && <p style={{ margin: 0 }}>{post.description}</p>}

        {post.tags.length > 0 && (
          <div className="row-wrap">
            {post.tags.map((t) => (
              <span key={t} className="ingredient-chip">
                #{t}
              </span>
            ))}
          </div>
        )}

        {post.prompt_public && post.prompt && (
          <div className="card-soft">
            <strong>公開的 AI 提示詞：</strong>
            <p className="help-text" style={{ margin: '0.25rem 0 0' }}>
              {post.prompt}
            </p>
          </div>
        )}

        <div className="card-soft row-between">
          <div className="row-wrap">
            <label className="row-wrap" style={{ fontSize: '0.88rem' }}>
              <span>開始日期：</span>
              <input
                type="date"
                className="input"
                style={{ width: 'auto', padding: '0.3rem 0.5rem' }}
                value={applyDate}
                onChange={(e) => setApplyDate(e.target.value)}
              />
            </label>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyToMine}>
              <CalendarPlus size={15} /> 一鍵套用到我的菜單
            </button>
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowShoppingPreview(true)}
            >
              <ShoppingBasket size={14} /> 預覽採買清單
            </button>
            <button
              type="button"
              className={`btn btn-sm ${post.liked_by_me ? 'btn-accent' : ''}`}
              onClick={handleLike}
            >
              <Heart size={14} fill={post.liked_by_me ? 'currentColor' : 'none'} />
              {post.like_count}
            </button>
            <button type="button" className="btn btn-sm" onClick={handleShareSocial}>
              <Share2 size={14} /> 分享到 LINE／社群
            </button>
            <button type="button" className="btn btn-sm" onClick={handleReportPost}>
              <Flag size={14} /> 檢舉
            </button>
          </div>
        </div>
      </section>

      {post.content.summary && (
        <div className="card">
          <strong style={{ color: 'var(--primary)' }}>菜單總結建議：</strong>
          <p style={{ margin: '0.35rem 0 0' }}>{post.content.summary}</p>
        </div>
      )}

      <div className="days-grid">
        {post.content.days.map((day) => (
          <DayCard
            key={day.dayIndex}
            day={day}
            dietType={post.diet_type}
            avoidList={post.content.settings.avoid}
            showDate={false}
            readOnly
            dishCommentsMap={dishCommentsMap}
            onAddDishComment={handleAddDishComment}
            onDeleteDishComment={handleDeleteComment}
            onReportDishComment={handleReportComment}
            onFetchRecipe={handleFetchDishRecipe}
          />
        ))}
      </div>

      {/* 整份菜單交流留言區 */}
      <section className="card stack-md">
        <div className="row-wrap">
          <MessageSquare size={18} color="var(--primary)" />
          <h2 style={{ fontSize: '1.15rem' }}>整份菜單討論區（{generalComments.length}）</h2>
        </div>

        <form className="stack-sm" onSubmit={handleAddComment}>
          <div className="grid-2">
            <input
              className="input"
              placeholder="你的暱稱 *"
              value={commentNick}
              onChange={(e) => setCommentNick(e.target.value)}
              maxLength={30}
            />
          </div>
          <textarea
            className="textarea"
            rows={2}
            placeholder="分享實作心得或給作者一點鼓勵…"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            maxLength={500}
          />
          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={commentBusy}>
              {commentBusy ? '送出中…' : '送出留言'}
            </button>
          </div>
        </form>

        <div className="stack-sm">
          {generalComments.map((c) => {
            const hasToken = Boolean(getCommentDeleteToken(c.id));
            return (
              <div key={c.id} className="card-soft stack-sm">
                <div className="row-between">
                  <strong>{c.nickname}</strong>
                  <div className="row-wrap">
                    <span className="help-text">
                      {new Date(c.created_at).toLocaleString('zh-TW')}
                    </span>
                    {hasToken && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDeleteComment(c.id)}
                      >
                        刪除
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleReportComment(c.id)}
                    >
                      檢舉
                    </button>
                  </div>
                </div>
                <p style={{ margin: 0 }}>{c.body}</p>
              </div>
            );
          })}
          {generalComments.length === 0 && (
            <span className="help-text">還沒有整體留言，也可以直接點每道菜的「建議／討論」針對單道菜討論！</span>
          )}
        </div>
      </section>

      {showShoppingPreview && (
        <ShoppingListModal
          menuId={`board-preview-${post.id}`}
          days={post.content.days}
          onClose={() => setShowShoppingPreview(false)}
        />
      )}
    </div>
  );
}
