import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ChefHat,
  GripVertical,
  MessageSquare,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { checkDishViolations } from '../lib/dietRules';
import { getCommentDeleteToken, loadSavedNickname, saveNickname } from '../lib/storage';
import type { BoardComment, DietType, Dish } from '../lib/types';

interface DishCardProps {
  dish: Dish;
  sortableId?: string;
  dietType: DietType;
  avoidList: string[];
  readOnly?: boolean;
  dishComments?: BoardComment[];
  onAddDishComment?: (dishId: string, nickname: string, body: string) => Promise<void>;
  onDeleteDishComment?: (commentId: string) => Promise<void>;
  onReportDishComment?: (commentId: string) => Promise<void>;
  onReplaceDish?: () => Promise<void>;
  onUpdateDish?: (updated: Dish) => void;
  onDeleteDish?: () => void;
  onFetchRecipe?: () => Promise<void>;
}

export function DishCard({
  dish,
  sortableId,
  dietType,
  avoidList,
  readOnly = false,
  dishComments = [],
  onAddDishComment,
  onDeleteDishComment,
  onReportDishComment,
  onReplaceDish,
  onUpdateDish,
  onDeleteDish,
  onFetchRecipe,
}: DishCardProps) {
  const [showRecipe, setShowRecipe] = useState(false);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [recipeStepMode, setRecipeStepMode] = useState<'all' | 'step'>('all');
  const [recipeStepIndex, setRecipeStepIndex] = useState(0);
  const [showDiscuss, setShowDiscuss] = useState(false);
  const [noteInput, setNoteInput] = useState(dish.note ?? '');
  const [discussNick, setDiscussNick] = useState(() => loadSavedNickname());
  const [discussBody, setDiscussBody] = useState('');
  const [discussBusy, setDiscussBusy] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(dish.name);
  const [editDesc, setEditDesc] = useState(dish.desc);
  const [editIngredients, setEditIngredients] = useState(dish.ingredients.join('、'));
  const [localError, setLocalError] = useState('');

  const sortable = useSortable({
    id: sortableId || dish.id,
    disabled: readOnly || !sortableId,
  });

  const style = sortableId
    ? {
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }
    : undefined;

  const violations = checkDishViolations(dish, dietType, avoidList);
  const isBoardDiscussion = Boolean(onAddDishComment);

  const handleToggleRecipe = async () => {
    if (dish.recipe) {
      setRecipeStepIndex(0);
      setShowRecipe((v) => !v);
      return;
    }
    if (!onFetchRecipe) return;
    setLocalError('');
    setLoadingRecipe(true);
    try {
      await onFetchRecipe();
      setRecipeStepIndex(0);
      setShowRecipe(true);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '取得做法失敗');
    } finally {
      setLoadingRecipe(false);
    }
  };

  const handleReplace = async () => {
    if (!onReplaceDish) return;
    setLocalError('');
    setReplacing(true);
    try {
      await onReplaceDish();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '換一道失敗');
    } finally {
      setReplacing(false);
    }
  };

  const handleSaveEdit = () => {
    if (!editName.trim() || !onUpdateDish) return;
    onUpdateDish({
      ...dish,
      name: editName.trim(),
      desc: editDesc.trim(),
      ingredients: editIngredients
        .split(/[,，、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setEditing(false);
  };

  const handleSaveNote = () => {
    if (!onUpdateDish) return;
    onUpdateDish({
      ...dish,
      note: noteInput.trim() || undefined,
    });
    setShowDiscuss(false);
  };

  const handleSubmitDishComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddDishComment || !discussNick.trim() || !discussBody.trim()) return;
    setLocalError('');
    setDiscussBusy(true);
    try {
      await onAddDishComment(dish.id, discussNick.trim(), discussBody.trim());
      saveNickname(discussNick);
      setDiscussBody('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '送出建議失敗');
    } finally {
      setDiscussBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="dish-card stack-sm" ref={sortable.setNodeRef} style={style}>
        <input
          className="input"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          placeholder="菜名"
        />
        <input
          className="input"
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          placeholder="一句簡介"
        />
        <input
          className="input"
          value={editIngredients}
          onChange={(e) => setEditIngredients(e.target.value)}
          placeholder="主要食材（以頓號或逗號分隔）"
        />
        <div className="row-wrap">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveEdit}>
            儲存
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setEditing(false)}>
            取消
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={sortable.setNodeRef}
      style={style}
      className={`dish-card ${sortable.isDragging ? 'dragging' : ''}`}
    >
      <div className="row-between">
        <div className="row-wrap" style={{ gap: '0.35rem' }}>
          {!readOnly && sortableId && (
            <span
              className="drag-handle no-print"
              title="拖曳調換位置"
              {...sortable.attributes}
              {...sortable.listeners}
            >
              <GripVertical size={16} />
            </span>
          )}
          <strong style={{ fontSize: '0.98rem' }}>{dish.name}</strong>
          {violations.length > 0 && (
            <span
              className="badge badge-danger"
              title={`偵測到可能違反飲食限制：${violations.map((v) => `${v.keyword}(${v.category})`).join('、')}`}
            >
              <AlertTriangle size={12} />
              疑含：{violations.map((v) => v.keyword).join('、')}
            </span>
          )}
        </div>

        <div className="row-wrap no-print" style={{ gap: '0.3rem' }}>
          {(onFetchRecipe || dish.recipe) && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={loadingRecipe}
              onClick={handleToggleRecipe}
            >
              <ChefHat size={14} />
              {loadingRecipe ? '載入中…' : showRecipe ? '收合做法' : '看做法'}
            </button>
          )}
          {(isBoardDiscussion || onUpdateDish) && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setNoteInput(dish.note ?? '');
                setShowDiscuss((v) => !v);
              }}
            >
              <MessageSquare size={14} />
              {isBoardDiscussion
                ? `建議／討論${dishComments.length > 0 ? ` (${dishComments.length})` : ''}`
                : `建議／筆記${dish.note ? ' (1)' : ''}`}
            </button>
          )}
          {!readOnly && onReplaceDish && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={replacing}
              onClick={handleReplace}
              title="請 AI 換一道菜"
            >
              <RefreshCw size={14} />
              {replacing ? '更換中…' : '換一道'}
            </button>
          )}
          {!readOnly && onUpdateDish && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setEditName(dish.name);
                setEditDesc(dish.desc);
                setEditIngredients(dish.ingredients.join('、'));
                setEditing(true);
              }}
              title="手動編輯"
            >
              <Pencil size={14} />
            </button>
          )}
          {!readOnly && onDeleteDish && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={onDeleteDish}
              title="刪除這道菜"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {dish.desc && <div className="help-text">{dish.desc}</div>}

      {dish.ingredients.length > 0 && (
        <div className="row-wrap" style={{ gap: '0.3rem' }}>
          {dish.ingredients.map((ing, idx) => (
            <span key={`${ing}-${idx}`} className="ingredient-chip">
              {ing}
            </span>
          ))}
        </div>
      )}

      {dish.note && !showDiscuss && (
        <div className="help-text" style={{ color: 'var(--primary)' }}>
          備註／筆記：{dish.note}
        </div>
      )}

      {localError && <div className="alert alert-danger">{localError}</div>}

      {showRecipe && dish.recipe && (
        <div className="card-soft stack-sm" style={{ marginTop: '0.25rem' }}>
          <div className="row-between">
            <div className="row-wrap">
              <strong>詳細做法（{dish.recipe.servings} 人份）</strong>
              <span className="badge">約 {dish.recipe.timeMinutes} 分鐘</span>
            </div>
            <div className="pill-group no-print" style={{ gap: '0.3rem' }}>
              <button
                type="button"
                className={`pill ${recipeStepMode === 'all' ? 'selected' : ''}`}
                style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => setRecipeStepMode('all')}
              >
                全部步驟
              </button>
              <button
                type="button"
                className={`pill ${recipeStepMode === 'step' ? 'selected' : ''}`}
                style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => {
                  setRecipeStepIndex(0);
                  setRecipeStepMode('step');
                }}
              >
                分步驟檢視
              </button>
            </div>
          </div>

          {recipeStepMode === 'all' ? (
            <ol style={{ margin: 0, paddingLeft: '1.2rem' }}>
              {dish.recipe.steps.map((step, idx) => (
                <li key={idx} style={{ fontSize: '0.88rem', marginBottom: '0.2rem' }}>
                  {step}
                </li>
              ))}
            </ol>
          ) : (
            (() => {
              const steps = dish.recipe.steps;
              const safeIdx = Math.max(0, Math.min(steps.length - 1, recipeStepIndex));
              const pct = Math.round(((safeIdx + 1) / steps.length) * 100);
              return (
                <div className="step-recipe-box stack-sm">
                  <div className="row-between">
                    <span className="badge badge-accent">
                      步驟 {safeIdx + 1} / {steps.length}
                    </span>
                    <span className="help-text">{pct}%</span>
                  </div>
                  <div className="step-progress-track">
                    <div className="step-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <p style={{ margin: '0.35rem 0', fontSize: '1.04rem', fontWeight: 500, lineHeight: 1.7 }}>
                    {steps[safeIdx]}
                  </p>
                  <div className="row-between no-print">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={safeIdx <= 0}
                      onClick={() => setRecipeStepIndex((i) => Math.max(0, i - 1))}
                    >
                      ← 上一步
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={safeIdx >= steps.length - 1}
                      onClick={() => setRecipeStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                    >
                      下一步 →
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {showDiscuss && isBoardDiscussion && (
        <div className="card-soft stack-sm no-print" style={{ marginTop: '0.25rem' }}>
          <strong>針對「{dish.name}」的建議與討論（{dishComments.length}）</strong>

          {dishComments.length > 0 ? (
            <div className="stack-sm">
              {dishComments.map((c) => {
                const hasToken = Boolean(getCommentDeleteToken(c.id));
                return (
                  <div
                    key={c.id}
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      padding: '0.55rem 0.7rem',
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: '0.86rem' }}>{c.nickname}</strong>
                      <div className="row-wrap" style={{ gap: '0.35rem' }}>
                        <span className="help-text" style={{ fontSize: '0.76rem' }}>
                          {new Date(c.created_at).toLocaleString('zh-TW')}
                        </span>
                        {hasToken && onDeleteDishComment && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => void onDeleteDishComment(c.id)}
                          >
                            刪除
                          </button>
                        )}
                        {onReportDishComment && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void onReportDishComment(c.id)}
                          >
                            檢舉
                          </button>
                        )}
                      </div>
                    </div>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>{c.body}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="help-text">目前還沒有人針對這道菜給建議，歡迎提供你的做法或替換點子！</span>
          )}

          <form className="stack-sm" onSubmit={handleSubmitDishComment}>
            <div className="grid-2">
              <input
                className="input"
                placeholder="你的暱稱 *"
                value={discussNick}
                onChange={(e) => setDiscussNick(e.target.value)}
                maxLength={30}
              />
              <input
                className="input"
                placeholder="給這道菜的建議或討論…"
                value={discussBody}
                onChange={(e) => setDiscussBody(e.target.value)}
                maxLength={500}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={discussBusy}>
                {discussBusy ? '送出中…' : '送出這道菜的建議'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showDiscuss && !isBoardDiscussion && onUpdateDish && (
        <div className="card-soft stack-sm no-print" style={{ marginTop: '0.25rem' }}>
          <strong>這道菜的調整筆記／備註</strong>
          <textarea
            className="textarea"
            rows={2}
            placeholder="例如：少放一點鹽、豆腐改先煎再燒、想問素友有沒有更省時的做法…"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            maxLength={500}
          />
          <div className="row-between">
            <span className="help-text">
              將整份菜單分享到「菜單分享佈告欄」後，其他素友就能針對這道菜留言給建議！
            </span>
            <div className="row-wrap">
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveNote}>
                儲存筆記
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setShowDiscuss(false)}>
                關閉
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
