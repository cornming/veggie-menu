import { useState } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { AlertTriangle, Lightbulb, Plus, RefreshCw } from 'lucide-react';
import { checkTipViolations, MEAL_LABELS } from '../lib/dietRules';
import type { BoardComment, DietType, Dish, MealType, MenuDay } from '../lib/types';
import { DishCard } from './DishCard';

interface MealBucketProps {
  dayIndex: number;
  mealType: MealType;
  dishes: Dish[];
  dietType: DietType;
  avoidList: string[];
  readOnly?: boolean;
  dishCommentsMap?: Map<string, BoardComment[]>;
  dishImagesMap?: Record<string, string>;
  hasAiKey?: boolean;
  hasImageModelReady?: boolean;
  suggestedImageModel?: string;
  onAddDishComment?: (dishId: string, nickname: string, body: string) => Promise<void>;
  onDeleteDishComment?: (commentId: string) => Promise<void>;
  onReportDishComment?: (commentId: string) => Promise<void>;
  onAddDish?: (mealType: MealType, dish: Dish) => void;
  onReplaceDish?: (mealType: MealType, dish: Dish, reason?: string) => Promise<void>;
  onUpdateDish?: (mealType: MealType, dish: Dish) => void;
  onDeleteDish?: (mealType: MealType, dishId: string) => void;
  onFetchRecipe?: (mealType: MealType, dish: Dish) => Promise<void>;
  onGenerateDishImage?: (dish: Dish) => Promise<void>;
  onRemoveDishImage?: (dishId: string) => void;
  onQuickApplyImageModel?: (dish: Dish, modelId: string) => Promise<void>;
}

function MealBucket({
  dayIndex,
  mealType,
  dishes,
  dietType,
  avoidList,
  readOnly,
  dishCommentsMap,
  dishImagesMap,
  hasAiKey,
  hasImageModelReady,
  suggestedImageModel,
  onAddDishComment,
  onDeleteDishComment,
  onReportDishComment,
  onAddDish,
  onReplaceDish,
  onUpdateDish,
  onDeleteDish,
  onFetchRecipe,
  onGenerateDishImage,
  onRemoveDishImage,
  onQuickApplyImageModel,
}: MealBucketProps) {
  const containerId = `meal:${dayIndex}:${mealType}`;
  const { setNodeRef } = useDroppable({ id: containerId });
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newIngs, setNewIngs] = useState('');

  const handleAdd = () => {
    if (!newName.trim() || !onAddDish) return;
    onAddDish(mealType, {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: newName.trim(),
      desc: newDesc.trim(),
      ingredients: newIngs
        .split(/[,，、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setNewName('');
    setNewDesc('');
    setNewIngs('');
    setAdding(false);
  };

  return (
    <div ref={setNodeRef} className="stack-sm">
      <div className="row-between">
        <span className="badge badge-accent">{MEAL_LABELS[mealType]}</span>
        {!readOnly && onAddDish && !adding && (
          <button
            type="button"
            className="btn btn-sm no-print"
            onClick={() => setAdding(true)}
          >
            <Plus size={14} /> 新增菜色
          </button>
        )}
      </div>

      <SortableContext
        items={dishes.map((d) => `dish:${dayIndex}:${mealType}:${d.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="stack-sm">
          {dishes.map((dish) => (
            <DishCard
              key={dish.id}
              dish={dish}
              sortableId={`dish:${dayIndex}:${mealType}:${dish.id}`}
              dietType={dietType}
              avoidList={avoidList}
              readOnly={readOnly}
              dishComments={dishCommentsMap?.get(dish.id) ?? []}
              dishImageUrl={dishImagesMap?.[dish.id]}
              hasAiKey={hasAiKey}
              hasImageModelReady={hasImageModelReady}
              suggestedImageModel={suggestedImageModel}
              onAddDishComment={onAddDishComment}
              onDeleteDishComment={onDeleteDishComment}
              onReportDishComment={onReportDishComment}
              onReplaceDish={
                onReplaceDish ? (reason) => onReplaceDish(mealType, dish, reason) : undefined
              }
              onUpdateDish={onUpdateDish ? (u) => onUpdateDish(mealType, u) : undefined}
              onDeleteDish={onDeleteDish ? () => onDeleteDish(mealType, dish.id) : undefined}
              onFetchRecipe={onFetchRecipe ? () => onFetchRecipe(mealType, dish) : undefined}
              onGenerateImage={
                onGenerateDishImage ? () => onGenerateDishImage(dish) : undefined
              }
              onRemoveImage={
                onRemoveDishImage ? () => onRemoveDishImage(dish.id) : undefined
              }
              onQuickApplyImageModel={
                onQuickApplyImageModel
                  ? (modelId) => onQuickApplyImageModel(dish, modelId)
                  : undefined
              }
            />
          ))}
          {dishes.length === 0 && (
            <div className="help-text" style={{ padding: '0.35rem 0' }}>
              尚無菜色（可點「新增菜色」或從其他餐次拖曳至此）
            </div>
          )}
        </div>
      </SortableContext>

      {adding && (
        <div className="card-soft stack-sm no-print">
          <input
            className="input"
            placeholder="新菜名（必填）"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            className="input"
            placeholder="簡介（選填）"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <input
            className="input"
            placeholder="主要食材（例如：板豆腐 1塊、高麗菜 200g）"
            value={newIngs}
            onChange={(e) => setNewIngs(e.target.value)}
          />
          <div className="row-wrap">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAdd}>
              加入
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setAdding(false)}>
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface DayCardProps {
  day: MenuDay;
  dietType: DietType;
  avoidList: string[];
  showDate?: boolean;
  readOnly?: boolean;
  dishCommentsMap?: Map<string, BoardComment[]>;
  dishImagesMap?: Record<string, string>;
  hasAiKey?: boolean;
  hasImageModelReady?: boolean;
  suggestedImageModel?: string;
  onAddDishComment?: (dishId: string, nickname: string, body: string) => Promise<void>;
  onDeleteDishComment?: (commentId: string) => Promise<void>;
  onReportDishComment?: (commentId: string) => Promise<void>;
  onRegenerateDay?: (dayIndex: number) => Promise<void>;
  onAddDish?: (dayIndex: number, mealType: MealType, dish: Dish) => void;
  onReplaceDish?: (dayIndex: number, mealType: MealType, dish: Dish, reason?: string) => Promise<void>;
  onUpdateDish?: (dayIndex: number, mealType: MealType, dish: Dish) => void;
  onDeleteDish?: (dayIndex: number, mealType: MealType, dishId: string) => void;
  onFetchRecipe?: (dayIndex: number, mealType: MealType, dish: Dish) => Promise<void>;
  onGenerateDishImage?: (dish: Dish) => Promise<void>;
  onRemoveDishImage?: (dishId: string) => void;
  onQuickApplyImageModel?: (dish: Dish, modelId: string) => Promise<void>;
}

export function DayCard({
  day,
  dietType,
  avoidList,
  showDate = true,
  readOnly = false,
  dishCommentsMap,
  dishImagesMap,
  hasAiKey,
  hasImageModelReady,
  suggestedImageModel,
  onAddDishComment,
  onDeleteDishComment,
  onReportDishComment,
  onRegenerateDay,
  onAddDish,
  onReplaceDish,
  onUpdateDish,
  onDeleteDish,
  onFetchRecipe,
  onGenerateDishImage,
  onRemoveDishImage,
  onQuickApplyImageModel,
}: DayCardProps) {
  const [regenLoading, setRegenLoading] = useState(false);
  const [regenError, setRegenError] = useState('');

  const handleRegen = async () => {
    if (!onRegenerateDay) return;
    setRegenError('');
    setRegenLoading(true);
    try {
      await onRegenerateDay(day.dayIndex);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : '整天重新產生失敗');
    } finally {
      setRegenLoading(false);
    }
  };

  return (
    <article className="card stack-md">
      <div className="row-between">
        <div className="row-wrap">
          <h3 style={{ fontSize: '1.12rem' }}>第 {day.dayIndex} 天</h3>
          {showDate && day.date && <span className="badge">{day.date}</span>}
        </div>
        {!readOnly && onRegenerateDay && (
          <button
            type="button"
            className="btn btn-sm no-print"
            disabled={regenLoading}
            onClick={handleRegen}
          >
            <RefreshCw size={14} />
            {regenLoading ? '重新生成中…' : '整天重新產生'}
          </button>
        )}
      </div>

      {regenError && <div className="alert alert-danger">{regenError}</div>}

      <div className="stack-md">
        {day.meals.map((meal) => (
          <MealBucket
            key={meal.type}
            dayIndex={day.dayIndex}
            mealType={meal.type}
            dishes={meal.dishes}
            dietType={dietType}
            avoidList={avoidList}
            readOnly={readOnly}
            dishCommentsMap={dishCommentsMap}
            dishImagesMap={dishImagesMap}
            hasAiKey={hasAiKey}
            hasImageModelReady={hasImageModelReady}
            suggestedImageModel={suggestedImageModel}
            onAddDishComment={onAddDishComment}
            onDeleteDishComment={onDeleteDishComment}
            onReportDishComment={onReportDishComment}
            onAddDish={onAddDish ? (m, d) => onAddDish(day.dayIndex, m, d) : undefined}
            onReplaceDish={
              onReplaceDish ? (m, d, reason) => onReplaceDish(day.dayIndex, m, d, reason) : undefined
            }
            onUpdateDish={onUpdateDish ? (m, d) => onUpdateDish(day.dayIndex, m, d) : undefined}
            onDeleteDish={onDeleteDish ? (m, id) => onDeleteDish(day.dayIndex, m, id) : undefined}
            onFetchRecipe={onFetchRecipe ? (m, d) => onFetchRecipe(day.dayIndex, m, d) : undefined}
            onGenerateDishImage={onGenerateDishImage}
            onRemoveDishImage={onRemoveDishImage}
            onQuickApplyImageModel={onQuickApplyImageModel}
          />
        ))}
      </div>

      {day.tip && (
        (() => {
          const tipViolations = checkTipViolations(day.tip, dietType, avoidList);
          return (
            <div className="alert alert-success stack-sm">
              <div className="row-wrap" style={{ alignItems: 'flex-start' }}>
                <Lightbulb size={17} style={{ flexShrink: 0, marginTop: '0.2rem' }} />
                <div>
                  <strong>今日小建議：</strong>
                  <span>{day.tip}</span>
                </div>
              </div>
              {tipViolations.length > 0 && (
                <div className="row-wrap" style={{ gap: '0.35rem' }}>
                  <span className="badge badge-danger">
                    <AlertTriangle size={12} />
                    小建議疑含不符飲食詞彙：{tipViolations.map((v) => v.keyword).join('、')}
                  </span>
                </div>
              )}
            </div>
          );
        })()
      )}
    </article>
  );
}
