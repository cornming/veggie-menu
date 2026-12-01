import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Camera,
  ImagePlus,
  Plus,
  Refrigerator,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DayCard } from '../components/DayCard';
import {
  generateDishIllustration,
  generateDishRecipe,
  generateFridgeMenu,
  getSuggestedImageModelForConfig,
  recognizeFridgeIngredients,
  regenerateDish,
} from '../lib/aiClient';
import { DIET_RULES, MEAL_LABELS } from '../lib/dietRules';
import { deleteDishImage, loadDishImages, saveDishImage } from '../lib/dishImageStore';
import { compressImageToDataUrl } from '../lib/imageUtils';
import {
  clearFridgeDraft,
  createLocalMenuRecord,
  getLocalTodayIso,
  loadAiConfig,
  loadFridgeDraft,
  loadLastMenuFormDraft,
  loadMenus,
  saveAiConfig,
  saveFridgeDraft,
  saveMenus,
  setActiveMenuId,
} from '../lib/storage';
import type {
  AiConfig,
  DietType,
  Dish,
  FridgeMenuResult,
  FridgeScope,
  FridgeStrictMode,
  MealType,
} from '../lib/types';

const FRIDGE_QUICK_CATEGORIES: Array<{ label: string; items: string[] }> = [
  {
    label: '蔬菜類',
    items: ['高麗菜', '青江菜', '空心菜', '花椰菜', '胡蘿蔔', '白蘿蔔', '番茄', '小黃瓜', '玉米筍', '茄子'],
  },
  {
    label: '菇藻類',
    items: ['香菇', '杏鮑菇', '金針菇', '秀珍菇', '黑木耳', '海帶芽', '紫菜'],
  },
  {
    label: '豆製品',
    items: ['板豆腐', '嫩豆腐', '豆干', '豆包', '毛豆', '素肉燥'],
  },
  {
    label: '蛋奶／五辛',
    items: ['雞蛋', '牛奶', '起司', '青蔥', '蒜頭', '洋蔥'],
  },
  {
    label: '主食與常備',
    items: ['白米', '糙米', '麵條', '冬粉', '地瓜', '馬鈴薯', '南瓜', '無糖豆漿'],
  },
];

export function FridgePage() {
  const navigate = useNavigate();
  const savedFridge = loadFridgeDraft();
  const savedForm = loadLastMenuFormDraft();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [ingredients, setIngredients] = useState<string[]>(
    Array.isArray(savedFridge?.ingredients) ? savedFridge.ingredients : [],
  );
  const [customInput, setCustomInput] = useState('');
  const [dietType, setDietType] = useState<DietType>(
    savedFridge?.dietType ?? savedForm?.dietType ?? 'vegan',
  );
  const [scope, setScope] = useState<FridgeScope>(savedFridge?.scope ?? 'single_meal');
  const [mealType, setMealType] = useState<MealType>(savedFridge?.mealType ?? 'dinner');
  const [servings, setServings] = useState<number>(
    savedFridge?.servings ?? savedForm?.servings ?? 2,
  );
  const [timeLimit, setTimeLimit] = useState<number>(savedFridge?.timeLimit ?? 30);
  const [strictMode, setStrictMode] = useState<FridgeStrictMode>(
    savedFridge?.strictMode ?? 'fridge_only',
  );
  const [avoidText, setAvoidText] = useState<string>(
    savedFridge?.avoidText ?? savedForm?.avoidText ?? '',
  );
  const [prompt, setPrompt] = useState<string>(savedFridge?.prompt ?? '');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FridgeMenuResult | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [recognizing, setRecognizing] = useState(false);
  const [visionStatus, setVisionStatus] = useState('');
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());
  const [dishImages, setDishImages] = useState<Record<string, string>>({});
  const hasAiKey = Boolean(
    aiConfig.apiKey.trim() ||
      aiConfig.baseUrl.includes('localhost') ||
      aiConfig.baseUrl.includes('127.0.0.1'),
  );
  const hasImageModelReady = Boolean((aiConfig.imageModel ?? '').trim());
  const suggestedImageModel = useMemo(
    () => getSuggestedImageModelForConfig(aiConfig),
    [aiConfig],
  );

  const resultDishIdsKey = useMemo(() => {
    if (!result) return '';
    return result.menu.days
      .flatMap((d) => d.meals.flatMap((m) => m.dishes.map((dish) => dish.id)))
      .join(',');
  }, [result]);

  useEffect(() => {
    let cancelled = false;
    if (!resultDishIdsKey) {
      setDishImages({});
      return;
    }
    const ids = resultDishIdsKey.split(',').filter(Boolean);
    void loadDishImages(ids).then((loaded) => {
      if (!cancelled) setDishImages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [resultDishIdsKey]);

  useEffect(() => {
    saveFridgeDraft({
      ingredients,
      dietType,
      scope,
      mealType,
      servings,
      timeLimit,
      strictMode,
      avoidText,
      prompt,
    });
  }, [ingredients, dietType, scope, mealType, servings, timeLimit, strictMode, avoidText, prompt]);

  const addIngredient = (raw: string) => {
    const items = raw
      .split(/[,，、\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    setIngredients((prev) => {
      const next = [...prev];
      for (const item of items) {
        if (!next.includes(item)) next.push(item);
      }
      return next;
    });
  };

  const toggleQuickIngredient = (item: string) => {
    setIngredients((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    addIngredient(customInput);
    setCustomInput('');
  };

  const handleClearIngredients = () => {
    setIngredients([]);
    setVisionStatus('');
    clearFridgeDraft();
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length === 0) return;

    setError('');
    setVisionStatus('');
    const remainingSlots = Math.max(0, 3 - photos.length);
    if (remainingSlots === 0) {
      setError('最多可同時上傳 3 張照片，請先移除部分縮圖再加入。');
      return;
    }

    try {
      const selected = fileList.slice(0, remainingSlots);
      const compressed = await Promise.all(
        selected.map((file) => compressImageToDataUrl(file)),
      );
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : '處理照片失敗');
    }
  };

  const handleRecognizePhotos = async () => {
    if (photos.length === 0) return;
    const currentConfig = loadAiConfig();
    if (
      !currentConfig.apiKey.trim() &&
      !currentConfig.baseUrl.includes('localhost') &&
      !currentConfig.baseUrl.includes('127.0.0.1')
    ) {
      setError('請先至「AI 設定」填入支援圖片辨識的 API Key（例如 Gemini 或 GPT-4.1）。');
      return;
    }

    setError('');
    setVisionStatus('');
    setRecognizing(true);
    try {
      const res = await recognizeFridgeIngredients(currentConfig, photos);
      if (res.ingredients.length === 0) {
        setVisionStatus(res.note || '照片中沒有辨識出明確食材，您可以直接從下方點選或手動輸入。');
        return;
      }
      setIngredients((prev) => {
        const next = [...prev];
        for (const item of res.ingredients) {
          if (!next.includes(item)) next.push(item);
        }
        return next;
      });
      const noteText = res.note ? `（${res.note}）` : '';
      setVisionStatus(
        `已從照片辨識並加入 ${res.ingredients.length} 項食材${noteText}，可在下方點擊移除或手動微調。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '辨識冰箱照片失敗');
    } finally {
      setRecognizing(false);
    }
  };

  const handleGenerate = async () => {
    if (ingredients.length === 0) {
      setError('請至少加入 1 項冰箱食材');
      setStep(1);
      return;
    }
    const currentConfig = loadAiConfig();
    if (
      !currentConfig.apiKey.trim() &&
      !currentConfig.baseUrl.includes('localhost') &&
      !currentConfig.baseUrl.includes('127.0.0.1')
    ) {
      setError('請先至「AI 設定」填入您的 API Key 才能產生冰箱菜單。');
      return;
    }

    const parsedAvoid = avoidText
      .split(/[,，、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setError('');
    setGenerating(true);
    try {
      const res = await generateFridgeMenu(currentConfig, {
        ingredients,
        dietType,
        scope,
        mealType,
        servings,
        timeLimit,
        strictMode,
        avoid: parsedAvoid,
        prompt,
      });
      setResult(res);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成冰箱菜單失敗');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToMyMenus = () => {
    if (!result) return;
    const today = getLocalTodayIso();
    const scopeLabel =
      scope === 'single_meal'
        ? MEAL_LABELS[mealType]
        : scope === 'one_day'
          ? '1 天'
          : '3 天';
    const title = `冰箱清庫存（${DIET_RULES[dietType].label}・${scopeLabel}）`;
    const record = createLocalMenuRecord(title, today, result.menu);
    saveMenus([record, ...loadMenus()]);
    setActiveMenuId(record.id);
    navigate('/');
  };

  const handleReplaceDish = async (
    dayIndex: number,
    mType: MealType,
    dish: Dish,
    reason?: string,
  ) => {
    if (!result) return;
    const currentConfig = loadAiConfig();
    const dayObj = result.menu.days.find((d) => d.dayIndex === dayIndex);
    const existingNames = dayObj?.meals.flatMap((m) => m.dishes.map((d) => d.name)) ?? [];
    const newDish = await regenerateDish(
      currentConfig,
      {
        ...result.menu.settings,
        prompt: `優先使用冰箱食材：${ingredients.join('、')}。${prompt}`.trim(),
      },
      mType,
      dish,
      existingNames,
      reason,
    );
    void deleteDishImage(dish.id);
    setDishImages((prev) => {
      if (!(dish.id in prev)) return prev;
      const next = { ...prev };
      delete next[dish.id];
      return next;
    });
    setResult((prev) =>
      !prev
        ? prev
        : {
            ...prev,
            menu: {
              ...prev.menu,
              days: prev.menu.days.map((d) =>
                d.dayIndex !== dayIndex
                  ? d
                  : {
                      ...d,
                      meals: d.meals.map((m) =>
                        m.type !== mType
                          ? m
                          : {
                              ...m,
                              dishes: m.dishes.map((item) =>
                                item.id === dish.id ? newDish : item,
                              ),
                            },
                      ),
                    },
              ),
            },
          },
    );
  };

  const handleUpdateDish = (dayIndex: number, mType: MealType, updated: Dish) => {
    setResult((prev) =>
      !prev
        ? prev
        : {
            ...prev,
            menu: {
              ...prev.menu,
              days: prev.menu.days.map((d) =>
                d.dayIndex !== dayIndex
                  ? d
                  : {
                      ...d,
                      meals: d.meals.map((m) =>
                        m.type !== mType
                          ? m
                          : {
                              ...m,
                              dishes: m.dishes.map((item) =>
                                item.id === updated.id ? updated : item,
                              ),
                            },
                      ),
                    },
              ),
            },
          },
    );
  };

  const handleDeleteDish = (dayIndex: number, mType: MealType, dishId: string) => {
    void deleteDishImage(dishId);
    setDishImages((prev) => {
      if (!(dishId in prev)) return prev;
      const next = { ...prev };
      delete next[dishId];
      return next;
    });
    setResult((prev) =>
      !prev
        ? prev
        : {
            ...prev,
            menu: {
              ...prev.menu,
              days: prev.menu.days.map((d) =>
                d.dayIndex !== dayIndex
                  ? d
                  : {
                      ...d,
                      meals: d.meals.map((m) =>
                        m.type !== mType
                          ? m
                          : { ...m, dishes: m.dishes.filter((item) => item.id !== dishId) },
                      ),
                    },
              ),
            },
          },
    );
  };

  const handleAddDish = (dayIndex: number, mType: MealType, dish: Dish) => {
    setResult((prev) =>
      !prev
        ? prev
        : {
            ...prev,
            menu: {
              ...prev.menu,
              days: prev.menu.days.map((d) =>
                d.dayIndex !== dayIndex
                  ? d
                  : {
                      ...d,
                      meals: d.meals.map((m) =>
                        m.type !== mType ? m : { ...m, dishes: [...m.dishes, dish] },
                      ),
                    },
              ),
            },
          },
    );
  };

  const handleFetchRecipe = async (dayIndex: number, mType: MealType, dish: Dish) => {
    if (!result) return;
    const currentConfig = loadAiConfig();
    const recipe = await generateDishRecipe(currentConfig, result.menu.settings, dish);
    handleUpdateDish(dayIndex, mType, { ...dish, recipe });
  };

  const handleGenerateDishImage = async (dish: Dish) => {
    const currentConfig = loadAiConfig();
    const dataUrl = await generateDishIllustration(currentConfig, dish, dietType);
    await saveDishImage(dish.id, dataUrl);
    setDishImages((prev) => ({ ...prev, [dish.id]: dataUrl }));
  };

  const handleQuickApplyImageModel = async (dish: Dish, modelId: string) => {
    const nextConfig: AiConfig = { ...loadAiConfig(), imageModel: modelId };
    saveAiConfig(nextConfig);
    setAiConfig(nextConfig);
    const dataUrl = await generateDishIllustration(nextConfig, dish, dietType);
    await saveDishImage(dish.id, dataUrl);
    setDishImages((prev) => ({ ...prev, [dish.id]: dataUrl }));
  };

  const handleRemoveDishImage = (dishId: string) => {
    void deleteDishImage(dishId);
    setDishImages((prev) => {
      if (!(dishId in prev)) return prev;
      const next = { ...prev };
      delete next[dishId];
      return next;
    });
  };

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="row-between">
          <div className="row-wrap">
            <Refrigerator size={22} color="var(--primary)" />
            <h1 style={{ fontSize: '1.35rem' }}>冰箱清庫存｜分步驟料理菜單</h1>
          </div>
          {!hasAiKey && (
            <Link to="/settings" className="badge badge-warn">
              尚未設定 AI API Key → 前往設定
            </Link>
          )}
        </div>

        {/* 3 步驟分頁列 */}
        <div className="stepper" role="tablist" aria-label="冰箱清庫存步驟">
          <button
            type="button"
            className={`stepper-item ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}
            onClick={() => setStep(1)}
          >
            <span className="stepper-num">1</span>
            <div>
              <div>冰箱有哪些食材</div>
              <div className="help-text" style={{ fontSize: '0.76rem' }}>
                已選 {ingredients.length} 項
              </div>
            </div>
          </button>

          <button
            type="button"
            className={`stepper-item ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}
            disabled={ingredients.length === 0}
            onClick={() => setStep(2)}
          >
            <span className="stepper-num">2</span>
            <div>
              <div>素食與份量條件</div>
              <div className="help-text" style={{ fontSize: '0.76rem' }}>
                {DIET_RULES[dietType].label}・{servings} 人份
              </div>
            </div>
          </button>

          <button
            type="button"
            className={`stepper-item ${step === 3 ? 'active' : ''}`}
            disabled={!result}
            onClick={() => result && setStep(3)}
          >
            <span className="stepper-num">3</span>
            <div>
              <div>AI 菜單與分步做法</div>
              <div className="help-text" style={{ fontSize: '0.76rem' }}>
                {result ? `已產出 ${result.menu.days.length} 天` : '等待生成'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {error && (
        <div className="alert alert-danger row-between">
          <span>{error}</span>
          <div className="row-wrap">
            {(error.includes('AI 設定') || error.includes('API Key')) && (
              <Link to="/settings" className="btn btn-sm btn-primary">
                立即前往 AI 設定 →
              </Link>
            )}
            <button
              type="button"
              className="icon-btn"
              style={{ width: '26px', height: '26px' }}
              aria-label="關閉錯誤"
              onClick={() => setError('')}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 步驟 1：輸入冰箱現有食材 */}
      {step === 1 && (
        <section className="card stack-md">
          <div className="row-between">
            <div>
              <h2 style={{ fontSize: '1.18rem' }}>步驟 1：告訴 AI 冰箱裡有什麼</h2>
              <p className="help-text" style={{ margin: '0.2rem 0 0' }}>
                可直接點選常用食材，或在下方輸入（可加上數量，例如「高麗菜 半顆、板豆腐 2塊」）。
              </p>
            </div>
            {ingredients.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleClearIngredients}
              >
                <Trash2 size={14} /> 清空清單
              </button>
            )}
          </div>

          {/* 拍照／上傳冰箱照片辨識 */}
          <div className="card-soft stack-sm">
            <div className="row-between">
              <div>
                <strong>拍冰箱照片，AI 幫你先辨識個七七八八</strong>
                <div className="help-text">
                  拍 1–3 張冰箱冷藏／蔬果層照片，AI 辨識後會自動填入下方清單，再讓你微調增刪。
                </div>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={recognizing || photos.length >= 3}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera size={15} /> 開啟相機拍照
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={recognizing || photos.length >= 3}
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <ImagePlus size={15} /> 選擇照片（最多 3 張）
                </button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={handlePhotoFiles}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handlePhotoFiles}
                />
              </div>
            </div>

            {photos.length > 0 && (
              <div className="stack-sm">
                <div className="row-wrap" style={{ gap: '0.65rem' }}>
                  {photos.map((src, idx) => (
                    <div
                      key={idx}
                      style={{
                        position: 'relative',
                        width: '92px',
                        height: '92px',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <img
                        src={src}
                        alt={`冰箱照片 ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <button
                        type="button"
                        aria-label={`移除照片 ${idx + 1}`}
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        style={{
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                          width: '22px',
                          height: '22px',
                          borderRadius: '999px',
                          border: 'none',
                          background: 'rgba(0,0,0,0.65)',
                          color: '#fff',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={recognizing}
                    onClick={handleRecognizePhotos}
                  >
                    <Sparkles size={15} />
                    {recognizing ? 'AI 辨識照片中…' : `AI 辨識照片食材（${photos.length} 張）`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={recognizing}
                    onClick={() => setPhotos([])}
                  >
                    清除照片
                  </button>
                </div>
              </div>
            )}

            {visionStatus && <div className="alert alert-success">{visionStatus}</div>}
          </div>

          <form className="row-wrap" onSubmit={handleAddCustom}>
            <input
              className="input"
              style={{ flex: 1, minWidth: '220px' }}
              placeholder="輸入冰箱食材（以逗號或頓號分隔一次加多項）…"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={15} /> 加入食材
            </button>
          </form>

          <div className="card-soft stack-sm">
            <strong>目前已選冰箱食材（{ingredients.length}）</strong>
            {ingredients.length === 0 ? (
              <span className="help-text">尚未選取任何食材，請從下方快選或手動輸入。</span>
            ) : (
              <div className="pill-group">
                {ingredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="pill selected"
                    onClick={() => toggleQuickIngredient(item)}
                    title="點擊移除"
                  >
                    <span>{item}</span>
                    <X size={13} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="stack-md">
            {FRIDGE_QUICK_CATEGORIES.map((cat) => (
              <div key={cat.label} className="stack-sm">
                <span className="label" style={{ marginBottom: 0 }}>
                  {cat.label}
                </span>
                <div className="pill-group">
                  {cat.items.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`pill ${ingredients.includes(item) ? 'selected' : ''}`}
                      onClick={() => toggleQuickIngredient(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="row-between" style={{ paddingTop: '0.4rem' }}>
            <span className="help-text">選好後即可進入下一步設定素食類型與餐數。</span>
            <button
              type="button"
              className="btn btn-primary"
              disabled={ingredients.length === 0}
              onClick={() => {
                setError('');
                setStep(2);
              }}
            >
              下一步：設定條件 <ArrowRight size={16} />
            </button>
          </div>
        </section>
      )}

      {/* 步驟 2：素食與份量條件 */}
      {step === 2 && (
        <section className="card stack-md">
          <div>
            <h2 style={{ fontSize: '1.18rem' }}>步驟 2：設定素食類型與料理範圍</h2>
            <p className="help-text" style={{ margin: '0.2rem 0 0' }}>
              冰箱食材：{ingredients.join('、')}
            </p>
          </div>

          <div>
            <span className="label">素食類型（必填）</span>
            <div className="pill-group">
              {(Object.keys(DIET_RULES) as DietType[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`pill ${dietType === key ? 'selected' : ''}`}
                  onClick={() => setDietType(key)}
                >
                  {DIET_RULES[key].label}
                </button>
              ))}
            </div>
            <p className="help-text" style={{ margin: '0.35rem 0 0' }}>
              {DIET_RULES[dietType].shortDesc}
            </p>
          </div>

          <div className="grid-2">
            <div>
              <span className="label">規劃範圍</span>
              <div className="pill-group">
                {[
                  { id: 'single_meal', label: '這一餐（直接附分步做法）' },
                  { id: 'one_day', label: '今日三餐（1 天）' },
                  { id: 'three_days', label: '清庫存 3 天' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`pill ${scope === opt.id ? 'selected' : ''}`}
                    onClick={() => setScope(opt.id as FridgeScope)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {scope === 'single_meal' && (
                <div className="pill-group" style={{ marginTop: '0.5rem' }}>
                  {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`pill ${mealType === m ? 'selected' : ''}`}
                      onClick={() => setMealType(m)}
                    >
                      {MEAL_LABELS[m]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <span className="label">食材嚴格度</span>
              <div className="pill-group">
                <button
                  type="button"
                  className={`pill ${strictMode === 'fridge_only' ? 'selected' : ''}`}
                  onClick={() => setStrictMode('fridge_only')}
                >
                  僅用冰箱＋常備調味
                </button>
                <button
                  type="button"
                  className={`pill ${strictMode === 'allow_extra' ? 'selected' : ''}`}
                  onClick={() => setStrictMode('allow_extra')}
                >
                  可少量補買 1–2 樣配料
                </button>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="label" htmlFor="fridge-servings">用餐人數</label>
              <input
                id="fridge-servings"
                type="number"
                min={1}
                max={20}
                className="input"
                value={servings}
                onChange={(e) =>
                  setServings(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                }
              />
            </div>

            <div>
              <label className="label" htmlFor="fridge-time">料理時間上限</label>
              <select
                id="fridge-time"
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

          <div>
            <label className="label" htmlFor="fridge-avoid">忌口／過敏食材（選填，以逗號或空白分隔）</label>
            <input
              id="fridge-avoid"
              className="input"
              placeholder="例如：花生、香菜、苦瓜"
              value={avoidText}
              onChange={(e) => setAvoidText(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="fridge-prompt">補充提示詞（選填）</label>
            <textarea
              id="fridge-prompt"
              className="textarea"
              rows={2}
              placeholder="例如：只用電鍋或氣炸鍋、想喝熱湯、清淡一點…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          <div className="row-between">
            <button type="button" className="btn" onClick={() => setStep(1)}>
              <ArrowLeft size={16} /> 上一步：修改食材
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={generating}
              onClick={handleGenerate}
            >
              <Sparkles size={16} />
              {generating ? 'AI 思考料理中…' : 'AI 產出冰箱菜單'}
            </button>
          </div>
        </section>
      )}

      {/* 步驟 3：AI 推薦菜單與分步料理 */}
      {step === 3 && result && (
        <section className="stack-md">
          <div className="card stack-md">
            <div className="row-between">
              <div>
                <h2 style={{ fontSize: '1.18rem' }}>步驟 3：你的冰箱清庫存菜單</h2>
                <p className="help-text" style={{ margin: '0.2rem 0 0' }}>
                  點擊每道菜的「看做法」並切換「分步驟檢視」，就能一步一頁跟著下廚。
                </p>
              </div>
              <div className="row-wrap">
                <button type="button" className="btn btn-sm" onClick={() => setStep(1)}>
                  修改食材
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setStep(2)}>
                  調整條件
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSaveToMyMenus}
                >
                  <BookmarkPlus size={15} /> 儲存到我的菜單
                </button>
              </div>
            </div>

            <div className="grid-2">
              <div className="card-soft stack-sm">
                <strong>已運用的冰箱食材</strong>
                <div className="row-wrap" style={{ gap: '0.3rem' }}>
                  {(result.usedIngredients.length > 0 ? result.usedIngredients : ingredients).map(
                    (item) => (
                      <span key={item} className="badge">
                        {item}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div className="card-soft stack-sm">
                <strong>建議搭配常備調味／補買</strong>
                <div className="row-wrap" style={{ gap: '0.3rem' }}>
                  {result.extraIngredients.length > 0 ? (
                    result.extraIngredients.map((item) => (
                      <span key={item} className="ingredient-chip">
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="help-text">僅需基本鹽、油、醬油等常備調味。</span>
                  )}
                </div>
              </div>
            </div>

            {result.menu.summary && (
              <div className="alert alert-success">
                <strong>清庫存總結建議：</strong>
                <span>{result.menu.summary}</span>
              </div>
            )}
          </div>

          <div className="days-grid">
            {result.menu.days.map((day) => (
              <DayCard
                key={day.dayIndex}
                day={day}
                dietType={dietType}
                avoidList={result.menu.settings.avoid}
                showDate={false}
                dishImagesMap={dishImages}
                hasAiKey={hasAiKey}
                hasImageModelReady={hasImageModelReady}
                suggestedImageModel={suggestedImageModel}
                onAddDish={handleAddDish}
                onReplaceDish={handleReplaceDish}
                onUpdateDish={handleUpdateDish}
                onDeleteDish={handleDeleteDish}
                onFetchRecipe={handleFetchRecipe}
                onGenerateDishImage={handleGenerateDishImage}
                onRemoveDishImage={handleRemoveDishImage}
                onQuickApplyImageModel={handleQuickApplyImageModel}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
