import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ChefHat,
  GripVertical,
  Image as ImageIcon,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { checkDishViolations } from '../lib/dietRules';
import { getCommentDeleteToken, loadSavedNickname, saveNickname } from '../lib/storage';
import type { BoardComment, DietType, Dish } from '../lib/types';

const QUICK_REPLACE_REASONS = ['換湯品', '更省時快手', '改清淡一點', '換不同主食材'];

export function extractStepSeconds(stepText: string): number | null {
  const match = stepText.match(
    /(\d+(?:\.\d+)?)\s*(?:[-~～到至]\s*(\d+(?:\.\d+)?))?\s*(小時|分鐘|分(?!鐘|配|開|別|成|散|享)|秒鐘|秒)/,
  );
  if (!match) return null;
  const val = Number(match[2] ?? match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = match[3];
  let seconds = val;
  if (unit === '小時') {
    seconds = val * 3600;
  } else if (unit.startsWith('分')) {
    seconds = val * 60;
  }
  const rounded = Math.round(seconds);
  return rounded > 0 && rounded <= 14400 ? rounded : null;
}

function formatCountdown(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDurationLabel(totalSec: number): string {
  if (totalSec >= 60 && totalSec % 60 === 0) {
    return `${totalSec / 60} 分鐘`;
  }
  if (totalSec < 60) {
    return `${totalSec} 秒`;
  }
  return `${Math.floor(totalSec / 60)} 分 ${totalSec % 60} 秒`;
}

function playTimerDoneBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now + i * 0.25);
      gain.gain.setValueAtTime(0.15, now + i * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.25 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.25);
      osc.stop(now + i * 0.25 + 0.2);
    }
  } catch {
    // 瀏覽器不支援或未授權音效時靜默略過
  }
}

interface DishCardProps {
  dish: Dish;
  sortableId?: string;
  dietType: DietType;
  avoidList: string[];
  readOnly?: boolean;
  dishComments?: BoardComment[];
  dishImageUrl?: string;
  hasAiKey?: boolean;
  hasImageModelReady?: boolean;
  suggestedImageModel?: string;
  onAddDishComment?: (dishId: string, nickname: string, body: string) => Promise<void>;
  onDeleteDishComment?: (commentId: string) => Promise<void>;
  onReportDishComment?: (commentId: string) => Promise<void>;
  onReplaceDish?: (reason?: string) => Promise<void>;
  onUpdateDish?: (updated: Dish) => void;
  onDeleteDish?: () => void;
  onFetchRecipe?: () => Promise<void>;
  onGenerateImage?: () => Promise<void>;
  onRemoveImage?: () => void;
  onQuickApplyImageModel?: (modelId: string) => Promise<void>;
}

export function DishCard({
  dish,
  sortableId,
  dietType,
  avoidList,
  readOnly = false,
  dishComments = [],
  dishImageUrl,
  hasAiKey = false,
  hasImageModelReady = false,
  suggestedImageModel = '',
  onAddDishComment,
  onDeleteDishComment,
  onReportDishComment,
  onReplaceDish,
  onUpdateDish,
  onDeleteDish,
  onFetchRecipe,
  onGenerateImage,
  onRemoveImage,
  onQuickApplyImageModel,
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
  const [showReplaceBox, setShowReplaceBox] = useState(false);
  const [replaceReason, setReplaceReason] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(dish.name);
  const [editDesc, setEditDesc] = useState(dish.desc);
  const [editIngredients, setEditIngredients] = useState(dish.ingredients.join('、'));
  const [localError, setLocalError] = useState('');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [showImageGuide, setShowImageGuide] = useState(false);
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);

  useEffect(() => {
    if (!imagePreviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImagePreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imagePreviewOpen]);

  const [wakeLockEnabled, setWakeLockEnabled] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const canWakeLock = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');

  useEffect(() => {
    const activeInStepMode = showRecipe && recipeStepMode === 'step' && wakeLockEnabled;
    if (!activeInStepMode || !canWakeLock) {
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      return;
    }

    let cancelled = false;
    const requestLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        const sentinel = await nav.wakeLock?.request('screen');
        if (cancelled) {
          void sentinel?.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel ?? null;
      } catch {
        setWakeLockEnabled(false);
      }
    };

    void requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, [showRecipe, recipeStepMode, wakeLockEnabled, canWakeLock]);

  useEffect(() => {
    if (!timerRunning || timerSecondsLeft === null) return;
    if (timerSecondsLeft <= 0) {
      setTimerRunning(false);
      setTimerFinished(true);
      playTimerDoneBeep();
      return;
    }
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          playTimerDoneBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSecondsLeft]);

  const startTimerSeconds = (sec: number) => {
    if (sec <= 0) return;
    setTimerFinished(false);
    setTimerSecondsLeft(sec);
    setTimerRunning(true);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerSecondsLeft(null);
    setTimerFinished(false);
  };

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

  const handleRegenerateRecipe = async () => {
    if (!onFetchRecipe) return;
    setLocalError('');
    setLoadingRecipe(true);
    try {
      await onFetchRecipe();
      setRecipeStepIndex(0);
      setShowRecipe(true);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '重新產生做法失敗');
    } finally {
      setLoadingRecipe(false);
    }
  };

  const handleRunGenerateImage = async () => {
    if (!onGenerateImage) return;
    setLocalError('');
    setGeneratingImage(true);
    try {
      await onGenerateImage();
      setShowImageGuide(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '生成示意圖失敗');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleImageButtonClick = () => {
    if (dishImageUrl) {
      setImagePreviewOpen(true);
      return;
    }
    if (!hasAiKey || !hasImageModelReady) {
      setShowImageGuide((v) => !v);
      return;
    }
    void handleRunGenerateImage();
  };

  const handleQuickApplyAndGenerate = async () => {
    if (!onQuickApplyImageModel || !suggestedImageModel) return;
    setLocalError('');
    setGeneratingImage(true);
    try {
      await onQuickApplyImageModel(suggestedImageModel);
      setShowImageGuide(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '套用生圖模型失敗');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleReplace = async (customReason?: string) => {
    if (!onReplaceDish) return;
    setLocalError('');
    setReplacing(true);
    try {
      const reasonToUse = (customReason ?? replaceReason).trim();
      await onReplaceDish(reasonToUse || undefined);
      setShowReplaceBox(false);
      setReplaceReason('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '換一道失敗');
    } finally {
      setReplacing(false);
    }
  };

  const handleSaveEdit = () => {
    if (!editName.trim() || !onUpdateDish) return;
    const nextName = editName.trim();
    const nextIngredients = editIngredients
      .split(/[,，、\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const coreChanged =
      nextName !== dish.name || nextIngredients.join('\n') !== dish.ingredients.join('\n');
    const { recipe: existingRecipe, ...restDish } = dish;
    onUpdateDish({
      ...restDish,
      name: nextName,
      desc: editDesc.trim(),
      ingredients: nextIngredients,
      ...(coreChanged ? {} : existingRecipe ? { recipe: existingRecipe } : {}),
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
          {!readOnly && onGenerateImage && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={generatingImage}
              onClick={handleImageButtonClick}
              title={dishImageUrl ? '放大檢視料理示意圖' : '用 AI 生成這道菜的示意圖'}
            >
              <ImageIcon size={14} />
              {generatingImage ? '生圖中…' : '示意圖'}
            </button>
          )}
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
              onClick={() => setShowReplaceBox((v) => !v)}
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

      {showReplaceBox && !readOnly && onReplaceDish && (
        <div className="card-soft stack-sm no-print" style={{ marginTop: '0.2rem' }}>
          <div className="row-between">
            <strong style={{ fontSize: '0.86rem' }}>換菜條件（可選填，也可直接隨機換一道）</strong>
            <button
              type="button"
              className="btn btn-sm"
              disabled={replacing}
              onClick={() => setShowReplaceBox(false)}
            >
              取消
            </button>
          </div>
          <div className="pill-group" style={{ gap: '0.35rem' }}>
            {QUICK_REPLACE_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`pill ${replaceReason === preset ? 'selected' : ''}`}
                style={{ padding: '0.22rem 0.6rem', fontSize: '0.78rem' }}
                disabled={replacing}
                onClick={() => void handleReplace(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="row-wrap">
            <input
              className="input"
              style={{ flex: 1, minWidth: '180px', padding: '0.38rem 0.6rem', fontSize: '0.86rem' }}
              placeholder="輸入偏好或原因（例如：家裡沒豆腐、想改用氣炸鍋）…"
              value={replaceReason}
              disabled={replacing}
              onChange={(e) => setReplaceReason(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={replacing}
              onClick={() => void handleReplace()}
            >
              <RefreshCw size={13} />
              {replacing ? '更換中…' : replaceReason.trim() ? '依條件換一道' : '直接換一道'}
            </button>
          </div>
        </div>
      )}

      {showImageGuide && !dishImageUrl && !readOnly && (
        <div className="card-soft stack-sm no-print" style={{ marginTop: '0.2rem' }}>
          {!hasAiKey ? (
            <div className="row-between">
              <span className="help-text" style={{ color: 'var(--text)' }}>
                需要設定支援產圖的 AI API Key 才能生成料理示意圖。
              </span>
              <Link to="/settings#image-model" className="btn btn-primary btn-sm">
                前往 AI 設定 →
              </Link>
            </div>
          ) : suggestedImageModel ? (
            <div className="stack-sm">
              <div className="row-between">
                <strong style={{ fontSize: '0.86rem' }}>需選擇支援產圖的模型</strong>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: '24px', height: '24px' }}
                  aria-label="關閉引導"
                  onClick={() => setShowImageGuide(false)}
                >
                  <X size={13} />
                </button>
              </div>
              <p className="help-text" style={{ margin: 0 }}>
                規劃菜單用的是文字模型，生圖需指定可產圖的模型（推薦：<code>{suggestedImageModel}</code>，共用您目前的 API Key）。
              </p>
              <div className="row-wrap">
                {onQuickApplyImageModel && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={generatingImage}
                    onClick={() => void handleQuickApplyAndGenerate()}
                  >
                    <Sparkles size={13} />
                    {generatingImage ? '套用並生圖中…' : '套用推薦模型並立即生圖'}
                  </button>
                )}
                <Link to="/settings#image-model" className="btn btn-sm">
                  前往 AI 設定自訂
                </Link>
              </div>
            </div>
          ) : (
            <div className="row-between">
              <span className="help-text" style={{ color: 'var(--text)' }}>
                目前設定的 AI 服務（如本機 Ollama）大多不支援直接產圖，建議至「AI 設定」改用 Google Gemini、OpenAI 或 OpenRouter 並選擇產圖模型。
              </span>
              <Link to="/settings#image-model" className="btn btn-primary btn-sm">
                前往 AI 設定 →
              </Link>
            </div>
          )}
        </div>
      )}

      {dishImageUrl && (
        <div className="dish-illustration-wrap">
          <img
            src={dishImageUrl}
            alt={`${dish.name} AI 料理示意圖`}
            className="dish-illustration-img"
            onClick={() => setImagePreviewOpen(true)}
            title="點擊放大檢視"
          />
          <div className="row-between no-print" style={{ marginTop: '0.4rem' }}>
            <span className="help-text" style={{ fontSize: '0.76rem' }}>
              AI 參考示意圖（點擊圖片可放大）
            </span>
            {!readOnly && (
              <div className="row-wrap" style={{ gap: '0.3rem' }}>
                {onGenerateImage && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={generatingImage}
                    onClick={() => void handleRunGenerateImage()}
                  >
                    <RefreshCw size={12} />
                    {generatingImage ? '生圖中…' : '重新生成'}
                  </button>
                )}
                {onRemoveImage && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    disabled={generatingImage}
                    onClick={onRemoveImage}
                  >
                    <Trash2 size={12} /> 移除
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {localError && (
        <div className="alert alert-danger row-between">
          <span>{localError}</span>
          {(localError.includes('生圖模型') || localError.includes('AI 設定')) && (
            <Link to="/settings#image-model" className="btn btn-sm btn-primary">
              前往 AI 設定 →
            </Link>
          )}
        </div>
      )}

      {showRecipe && dish.recipe && (
        <div className="card-soft stack-sm" style={{ marginTop: '0.25rem' }}>
          <div className="row-between">
            <div className="row-wrap">
              <strong>詳細做法（{dish.recipe.servings} 人份）</strong>
              <span className="badge">約 {dish.recipe.timeMinutes} 分鐘</span>
            </div>
            <div className="row-wrap no-print" style={{ gap: '0.35rem' }}>
              <div className="pill-group" style={{ gap: '0.3rem' }}>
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
              {!readOnly && onFetchRecipe && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={loadingRecipe}
                  onClick={handleRegenerateRecipe}
                  title="依目前菜名與食材重新產生做法"
                >
                  <RefreshCw size={13} />
                  {loadingRecipe ? '重產中…' : '重產做法'}
                </button>
              )}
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
              const detectedSec = extractStepSeconds(steps[safeIdx]);
              return (
                <div className="step-recipe-box stack-sm">
                  <div className="row-between">
                    <div className="row-wrap" style={{ gap: '0.4rem' }}>
                      <span className="badge badge-accent">
                        步驟 {safeIdx + 1} / {steps.length}
                      </span>
                      <span className="help-text">{pct}%</span>
                    </div>
                    {canWakeLock && (
                      <button
                        type="button"
                        className={`pill no-print ${wakeLockEnabled ? 'selected' : ''}`}
                        style={{ padding: '0.2rem 0.55rem', fontSize: '0.76rem' }}
                        onClick={() => setWakeLockEnabled((v) => !v)}
                        title="下廚時防止手機螢幕自動關閉"
                      >
                        <Sun size={12} />
                        螢幕常亮：{wakeLockEnabled ? '開' : '關'}
                      </button>
                    )}
                  </div>
                  <div className="step-progress-track">
                    <div className="step-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <p style={{ margin: '0.35rem 0', fontSize: '1.04rem', fontWeight: 500, lineHeight: 1.7 }}>
                    {steps[safeIdx]}
                  </p>

                  {/* 步驟計時器 */}
                  <div className="step-timer-bar no-print">
                    {detectedSec !== null && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => startTimerSeconds(detectedSec)}
                      >
                        <Timer size={13} />
                        啟動 {formatDurationLabel(detectedSec)} 計時
                      </button>
                    )}
                    <div className="row-wrap" style={{ gap: '0.3rem' }}>
                      <input
                        type="number"
                        min={1}
                        max={240}
                        className="input"
                        style={{ width: '68px', padding: '0.24rem 0.45rem', fontSize: '0.82rem' }}
                        placeholder="分鐘"
                        aria-label="自訂計時分鐘數"
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const m = Number(customMinutes);
                          if (Number.isFinite(m) && m > 0) {
                            startTimerSeconds(Math.round(m * 60));
                            setCustomMinutes('');
                          }
                        }}
                      >
                        自訂計時
                      </button>
                    </div>
                    {timerSecondsLeft !== null && (
                      <div className="row-wrap" style={{ gap: '0.35rem' }}>
                        <span
                          className={`badge ${timerFinished ? 'badge-danger' : 'badge-accent'}`}
                          style={{ fontSize: '0.86rem' }}
                        >
                          <Timer size={13} />
                          {timerFinished ? '計時完成！' : formatCountdown(timerSecondsLeft)}
                        </span>
                        {!timerFinished && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setTimerRunning((r) => !r)}
                          >
                            {timerRunning ? <Pause size={13} /> : <Play size={13} />}
                            {timerRunning ? '暫停' : '繼續'}
                          </button>
                        )}
                        <button type="button" className="btn btn-sm" onClick={resetTimer}>
                          <RotateCcw size={13} /> 重設
                        </button>
                      </div>
                    )}
                  </div>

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
      {imagePreviewOpen && dishImageUrl && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`${dish.name} 示意圖預覽`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setImagePreviewOpen(false);
          }}
        >
          <div className="modal-panel stack-sm" style={{ maxWidth: '760px' }}>
            <div className="row-between">
              <strong>{dish.name} — AI 料理示意圖</strong>
              <button
                type="button"
                className="icon-btn"
                aria-label="關閉預覽"
                onClick={() => setImagePreviewOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <img
              src={dishImageUrl}
              alt={`${dish.name} AI 料理示意圖`}
              className="dish-image-lightbox"
            />
          </div>
        </div>
      )}
    </div>
  );
}
