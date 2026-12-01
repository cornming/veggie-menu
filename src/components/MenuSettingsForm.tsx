import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { DIET_RULES, MEAL_LABELS } from '../lib/dietRules';
import {
  clearLastMenuFormDraft,
  getLocalTodayIso,
  loadLastMenuFormDraft,
  saveLastMenuFormDraft,
  type MenuFormDraft,
} from '../lib/storage';
import type { BudgetLevel, DietType, MealType, MenuSettings } from '../lib/types';

export interface GenerateMenuRequest {
  title: string;
  startDate: string;
  totalDays: number;
  settings: MenuSettings;
}

interface MenuSettingsFormProps {
  hasAiKey: boolean;
  isGenerating: boolean;
  onGenerateAi: (req: GenerateMenuRequest) => void;
  onCreateBlank: (req: GenerateMenuRequest) => void;
}

const GOAL_OPTIONS = ['高蛋白', '低醣', '高纖', '低鈉'];

const QUICK_PROMPTS = [
  '電鍋／一鍋到底',
  '方便帶隔天便當',
  '15 分鐘快手菜',
  '少油少鹽減脂',
];

const DEFAULT_DRAFT: MenuFormDraft = {
  rangePreset: '7',
  customDays: 3,
  dietType: 'vegan',
  meals: ['breakfast', 'lunch', 'dinner'],
  dishesPerMeal: 'auto',
  servings: 2,
  avoidText: '',
  timeLimit: 0,
  budget: 'normal',
  goals: [],
  aiMode: 'auto',
  prompt: '',
};

export function MenuSettingsForm({
  hasAiKey,
  isGenerating,
  onGenerateAi,
  onCreateBlank,
}: MenuSettingsFormProps) {
  const today = getLocalTodayIso();
  const [hasSavedDraft, setHasSavedDraft] = useState(() => loadLastMenuFormDraft() !== null);
  const initialDraft: MenuFormDraft = (() => {
    const saved = loadLastMenuFormDraft();
    if (!saved) return DEFAULT_DRAFT;
    return {
      ...DEFAULT_DRAFT,
      ...saved,
      meals: Array.isArray(saved.meals) && saved.meals.length > 0 ? saved.meals : DEFAULT_DRAFT.meals,
      goals: Array.isArray(saved.goals) ? saved.goals : DEFAULT_DRAFT.goals,
    };
  })();

  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [rangePreset, setRangePreset] = useState<'1' | '7' | '30' | 'custom'>(initialDraft.rangePreset);
  const [customDays, setCustomDays] = useState(initialDraft.customDays);
  const [dietType, setDietType] = useState<DietType>(initialDraft.dietType);
  const [meals, setMeals] = useState<MealType[]>(initialDraft.meals);
  const [dishesPerMeal, setDishesPerMeal] = useState<'auto' | number>(initialDraft.dishesPerMeal);
  const [servings, setServings] = useState(initialDraft.servings);
  const [avoidText, setAvoidText] = useState(initialDraft.avoidText);
  const [timeLimit, setTimeLimit] = useState(initialDraft.timeLimit);
  const [budget, setBudget] = useState<BudgetLevel>(initialDraft.budget);
  const [goals, setGoals] = useState<string[]>(initialDraft.goals);
  const [aiMode, setAiMode] = useState<'auto' | 'prompt'>(initialDraft.aiMode);
  const [prompt, setPrompt] = useState(initialDraft.prompt);

  useEffect(() => {
    saveLastMenuFormDraft({
      rangePreset,
      customDays,
      dietType,
      meals,
      dishesPerMeal,
      servings,
      avoidText,
      timeLimit,
      budget,
      goals,
      aiMode,
      prompt,
    });
  }, [
    rangePreset,
    customDays,
    dietType,
    meals,
    dishesPerMeal,
    servings,
    avoidText,
    timeLimit,
    budget,
    goals,
    aiMode,
    prompt,
  ]);

  const handleResetDefaults = () => {
    clearLastMenuFormDraft();
    setTitle('');
    setStartDate(today);
    setRangePreset(DEFAULT_DRAFT.rangePreset);
    setCustomDays(DEFAULT_DRAFT.customDays);
    setDietType(DEFAULT_DRAFT.dietType);
    setMeals(DEFAULT_DRAFT.meals);
    setDishesPerMeal(DEFAULT_DRAFT.dishesPerMeal);
    setServings(DEFAULT_DRAFT.servings);
    setAvoidText(DEFAULT_DRAFT.avoidText);
    setTimeLimit(DEFAULT_DRAFT.timeLimit);
    setBudget(DEFAULT_DRAFT.budget);
    setGoals(DEFAULT_DRAFT.goals);
    setAiMode(DEFAULT_DRAFT.aiMode);
    setPrompt(DEFAULT_DRAFT.prompt);
    setHasSavedDraft(false);
  };

  const totalDays =
    rangePreset === 'custom' ? Math.max(1, Math.min(31, customDays)) : Number(rangePreset);

  const toggleMeal = (m: MealType) => {
    setMeals((prev) => {
      if (prev.includes(m)) {
        return prev.length > 1 ? prev.filter((x) => x !== m) : prev;
      }
      return [...prev, m];
    });
  };

  const toggleGoal = (goal: string) => {
    setGoals((prev) => (prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]));
  };

  const buildRequest = (): GenerateMenuRequest => {
    const avoid = avoidText
      .split(/[,，、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const defaultTitle = `${DIET_RULES[dietType].label} ${totalDays} 天菜單`;
    return {
      title: title.trim() || defaultTitle,
      startDate,
      totalDays,
      settings: {
        dietType,
        meals,
        servings,
        avoid,
        prompt: aiMode === 'prompt' ? prompt.trim() : '',
        timeLimit,
        budget,
        goals,
        dishesPerMeal,
      },
    };
  };

  return (
    <section className="card stack-md">
      <div className="row-between">
        <div>
          <div className="row-wrap">
            <h2 style={{ fontSize: '1.22rem' }}>規劃新的素食菜單</h2>
            {hasSavedDraft && <span className="badge">已自動記住上次設定</span>}
          </div>
          <p className="help-text" style={{ margin: '0.2rem 0 0' }}>
            支援一天、一週或整月（7 天分批生成），所有設定條件會自動保留供下次使用。
          </p>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          disabled={isGenerating}
          onClick={handleResetDefaults}
          title="清除已記住的條件並恢復預設值"
        >
          <RotateCcw size={14} /> 重設條件
        </button>
      </div>

      <div className="grid-2">
        <div>
          <label className="label" htmlFor="menu-title">菜單名稱（選填）</label>
          <input
            id="menu-title"
            className="input"
            placeholder="例如：十二月清爽全素一週"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="start-date">起始日期</label>
          <input
            id="start-date"
            type="date"
            className="input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
      </div>

      <div>
        <span className="label">素食類型（衛福部素食標示，必填）</span>
        <div className="pill-group">
          {(Object.keys(DIET_RULES) as DietType[]).map((key) => {
            const rule = DIET_RULES[key];
            return (
              <button
                key={key}
                type="button"
                className={`pill ${dietType === key ? 'selected' : ''}`}
                onClick={() => setDietType(key)}
              >
                {rule.label}
              </button>
            );
          })}
        </div>
        <p className="help-text" style={{ margin: '0.35rem 0 0' }}>
          {DIET_RULES[dietType].shortDesc}
        </p>
      </div>

      <div className="grid-2">
        <div>
          <span className="label">規劃天數</span>
          <div className="pill-group">
            {[
              { id: '1', label: '一天' },
              { id: '7', label: '一週（7 天）' },
              { id: '30', label: '一個月（30 天）' },
              { id: 'custom', label: '自訂' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pill ${rangePreset === opt.id ? 'selected' : ''}`}
                onClick={() => setRangePreset(opt.id as typeof rangePreset)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {rangePreset === 'custom' && (
            <div className="row-wrap" style={{ marginTop: '0.5rem' }}>
              <input
                type="number"
                min={1}
                max={31}
                className="input"
                style={{ width: '100px' }}
                value={customDays}
                onChange={(e) => setCustomDays(Number(e.target.value) || 1)}
              />
              <span className="help-text">天（1–31 天）</span>
            </div>
          )}
        </div>

        <div>
          <span className="label">規劃餐次（至少選一餐）</span>
          <div className="pill-group">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`pill ${meals.includes(m) ? 'selected' : ''}`}
                onClick={() => toggleMeal(m)}
              >
                {MEAL_LABELS[m]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div>
          <label className="label" htmlFor="servings-input">用餐人數</label>
          <input
            id="servings-input"
            type="number"
            min={1}
            max={20}
            className="input"
            value={servings}
            onChange={(e) => setServings(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
          />
        </div>

        <div>
          <label className="label" htmlFor="dishes-per-meal">每餐道數</label>
          <select
            id="dishes-per-meal"
            className="select"
            value={String(dishesPerMeal)}
            onChange={(e) =>
              setDishesPerMeal(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
            }
          >
            <option value="auto">自動（早 1-2 道，午晚 3-4 道）</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>固定每餐 {n} 道</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="time-limit">料理時間上限</label>
          <select
            id="time-limit"
            className="select"
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
          >
            <option value={0}>不限時間</option>
            <option value={15}>15 分鐘內（快手菜）</option>
            <option value={30}>30 分鐘內</option>
            <option value={60}>60 分鐘內</option>
          </select>
        </div>
      </div>

      <div className="grid-2">
        <div>
          <label className="label" htmlFor="avoid-input">忌口／過敏食材（以逗號或空白分隔）</label>
          <input
            id="avoid-input"
            className="input"
            placeholder="例如：花生、香菜、苦瓜"
            value={avoidText}
            onChange={(e) => setAvoidText(e.target.value)}
          />
        </div>

        <div>
          <span className="label">預算等級</span>
          <div className="pill-group">
            {[
              { id: 'budget', label: '省錢平價' },
              { id: 'normal', label: '一般家常' },
              { id: 'generous', label: '寬裕精緻' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                className={`pill ${budget === b.id ? 'selected' : ''}`}
                onClick={() => setBudget(b.id as BudgetLevel)}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="label">營養目標（可複選）</span>
        <div className="pill-group">
          {GOAL_OPTIONS.map((g) => (
            <button
              key={g}
              type="button"
              className={`pill ${goals.includes(g) ? 'selected' : ''}`}
              onClick={() => toggleGoal(g)}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">AI 規劃模式</span>
        <div className="pill-group" style={{ marginBottom: '0.5rem' }}>
          <button
            type="button"
            className={`pill ${aiMode === 'auto' ? 'selected' : ''}`}
            onClick={() => setAiMode('auto')}
          >
            交給 AI 自由規劃
          </button>
          <button
            type="button"
            className={`pill ${aiMode === 'prompt' ? 'selected' : ''}`}
            onClick={() => setAiMode('prompt')}
          >
            給 AI 一些提示詞參考
          </button>
        </div>

        <div className="row-wrap" style={{ marginBottom: '0.5rem' }}>
          <span className="help-text">小助理常用提示：</span>
          {QUICK_PROMPTS.map((snippet) => {
            const active = aiMode === 'prompt' && prompt.includes(snippet);
            return (
              <button
                key={snippet}
                type="button"
                className={`pill ${active ? 'selected' : ''}`}
                style={{ padding: '0.24rem 0.65rem', fontSize: '0.8rem' }}
                onClick={() => {
                  setAiMode('prompt');
                  setPrompt((prev) => {
                    const trimmed = prev.trim();
                    if (trimmed.includes(snippet)) return prev;
                    return trimmed ? `${trimmed}、${snippet}` : snippet;
                  });
                }}
              >
                + {snippet}
              </button>
            );
          })}
        </div>

        {aiMode === 'prompt' && (
          <textarea
            className="textarea"
            rows={2}
            placeholder="例如：多用當季蔬菜、少油少鹽、週三希望是電鍋料理、想帶隔天便當…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        )}
      </div>

      {totalDays > 7 && (
        <div className="alert alert-warn row-wrap">
          <AlertTriangle size={16} />
          <span>
            提醒：規劃 {totalDays} 天菜單將分 {Math.ceil(totalDays / 7)} 批呼叫您的 AI API，Token 消耗較多，費用由您自備的 API Key 負擔。
          </span>
        </div>
      )}

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-primary"
          disabled={isGenerating}
          onClick={() => onGenerateAi(buildRequest())}
        >
          <Sparkles size={16} />
          {isGenerating ? 'AI 生成中…' : hasAiKey ? 'AI 智慧生成菜單' : '使用 AI 生成（需先設定 Key）'}
        </button>

        <button
          type="button"
          className="btn"
          disabled={isGenerating}
          onClick={() => onCreateBlank(buildRequest())}
        >
          <Wand2 size={16} />
          建立空白菜單（手動編排）
        </button>
      </div>
    </section>
  );
}
