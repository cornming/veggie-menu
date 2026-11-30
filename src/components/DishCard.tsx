import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ChefHat,
  GripVertical,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { checkDishViolations } from '../lib/dietRules';
import type { DietType, Dish } from '../lib/types';

interface DishCardProps {
  dish: Dish;
  sortableId?: string;
  dietType: DietType;
  avoidList: string[];
  readOnly?: boolean;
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
  onReplaceDish,
  onUpdateDish,
  onDeleteDish,
  onFetchRecipe,
}: DishCardProps) {
  const [showRecipe, setShowRecipe] = useState(false);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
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

  const handleToggleRecipe = async () => {
    if (dish.recipe) {
      setShowRecipe((v) => !v);
      return;
    }
    if (!onFetchRecipe) return;
    setLocalError('');
    setLoadingRecipe(true);
    try {
      await onFetchRecipe();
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
        .split(/[,，、\s]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setEditing(false);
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

      {localError && <div className="alert alert-danger">{localError}</div>}

      {showRecipe && dish.recipe && (
        <div className="card-soft stack-sm" style={{ marginTop: '0.25rem' }}>
          <div className="row-between">
            <strong>詳細做法（{dish.recipe.servings} 人份）</strong>
            <span className="badge">約 {dish.recipe.timeMinutes} 分鐘</span>
          </div>
          <ol style={{ margin: 0, paddingLeft: '1.2rem' }}>
            {dish.recipe.steps.map((step, idx) => (
              <li key={idx} style={{ fontSize: '0.88rem', marginBottom: '0.2rem' }}>
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
