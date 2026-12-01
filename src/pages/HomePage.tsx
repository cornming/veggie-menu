import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  CalendarCheck,
  Download,
  Image as ImageIcon,
  Link2,
  Pencil,
  Printer,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DayCard } from '../components/DayCard';
import { HealthGuidelinesCard } from '../components/HealthGuidelinesCard';
import { MenuSettingsForm, type GenerateMenuRequest } from '../components/MenuSettingsForm';
import { ShareToBoardModal } from '../components/ShareToBoardModal';
import { ShoppingListModal } from '../components/ShoppingListModal';
import {
  generateDishIllustration,
  generateDishRecipe,
  generateMenuBatch,
  generateMenuSummary,
  getSuggestedImageModelForConfig,
  regenerateDish,
} from '../lib/aiClient';
import { createPrivateLink } from '../lib/apiClient';
import { DIET_RULES, MEAL_LABELS } from '../lib/dietRules';
import {
  deleteDishImage,
  deleteDishImages,
  loadDishImages,
  saveDishImage,
} from '../lib/dishImageStore';
import {
  addDatesToMenu,
  createLocalMenuRecord,
  exportMenuAsJson,
  getActiveMenuId,
  getLocalTodayIso,
  loadAiConfig,
  loadMenus,
  parseImportedMenuJson,
  removeShoppingDataForMenu,
  saveAiConfig,
  saveMenus,
  setActiveMenuId,
} from '../lib/storage';
import type { AiConfig, DietType, Dish, LocalMenuRecord, MealType, MenuDay } from '../lib/types';

interface BatchFailure {
  startDayIndex: number;
  count: number;
  message: string;
}

export function HomePage() {
  const navigate = useNavigate();
  const [menus, setMenus] = useState<LocalMenuRecord[]>(() => loadMenus());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = getActiveMenuId();
    if (saved && menus.some((m) => m.id === saved)) return saved;
    return menus[0]?.id ?? null;
  });
  const [showNewForm, setShowNewForm] = useState(() => menus.length === 0);
  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [failedBatches, setFailedBatches] = useState<BatchFailure[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showShoppingModal, setShowShoppingModal] = useState(false);
  const [shoppingInitial, setShoppingInitial] = useState<{
    mode: 'week' | 'day';
    day: 'all' | number;
  }>({ mode: 'week', day: 'all' });
  const [showShareModal, setShowShareModal] = useState(false);
  const [privateLinkUrl, setPrivateLinkUrl] = useState('');
  const [exportingImg, setExportingImg] = useState(false);
  const [dayFilter, setDayFilter] = useState<string>('all');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuPrintRef = useRef<HTMLDivElement | null>(null);
  const generateAbortRef = useRef<AbortController | null>(null);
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

  const activeMenu = menus.find((m) => m.id === activeId) ?? null;
  const activeDishIdsKey = useMemo(() => {
    if (!activeMenu) return '';
    return activeMenu.data.days
      .flatMap((d) => d.meals.flatMap((m) => m.dishes.map((dish) => dish.id)))
      .join(',');
  }, [activeMenu]);

  useEffect(() => {
    let cancelled = false;
    if (!activeDishIdsKey) {
      setDishImages({});
      return;
    }
    const ids = activeDishIdsKey.split(',').filter(Boolean);
    void loadDishImages(ids).then((loaded) => {
      if (!cancelled) setDishImages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [activeDishIdsKey]);
  const todayIso = getLocalTodayIso();
  const todayDay = activeMenu?.data.days.find((d) => d.date === todayIso) ?? null;

  const filteredDays = (() => {
    if (!activeMenu) return [];
    if (dayFilter === 'all') return activeMenu.data.days;
    if (dayFilter === 'today' && todayDay) {
      return activeMenu.data.days.filter((d) => d.dayIndex === todayDay.dayIndex);
    }
    if (dayFilter.startsWith('day:')) {
      const target = Number(dayFilter.slice(4));
      return activeMenu.data.days.filter((d) => d.dayIndex === target);
    }
    if (dayFilter.startsWith('week:')) {
      const weekNum = Number(dayFilter.slice(5));
      return activeMenu.data.days.filter((d) => Math.ceil(d.dayIndex / 7) === weekNum);
    }
    return activeMenu.data.days;
  })();

  const totalWeeks = activeMenu ? Math.ceil(activeMenu.data.days.length / 7) : 0;

  useEffect(() => {
    saveMenus(menus);
  }, [menus]);

  useEffect(() => {
    setActiveMenuId(activeId);
  }, [activeId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  );

  const updateActiveMenu = (updater: (record: LocalMenuRecord) => LocalMenuRecord) => {
    if (!activeMenu) return;
    setMenus((prev) =>
      prev.map((m) =>
        m.id === activeMenu.id
          ? { ...updater(m), updatedAt: new Date().toISOString() }
          : m,
      ),
    );
  };

  const handleCreateBlank = (req: GenerateMenuRequest) => {
    const days: MenuDay[] = Array.from({ length: req.totalDays }, (_, i) => ({
      dayIndex: i + 1,
      meals: req.settings.meals.map((type) => ({ type, dishes: [] })),
      tip: '',
    }));
    const record = createLocalMenuRecord(req.title, req.startDate, {
      version: 1,
      settings: req.settings,
      days,
      summary: '',
    });
    setMenus((prev) => [record, ...prev]);
    setActiveId(record.id);
    setShowNewForm(false);
    setFailedBatches([]);
    setStatusMsg('已建立空白菜單，您可以自由新增或編輯菜色。');
  };

  const handleGenerateAi = async (req: GenerateMenuRequest) => {
    const currentConfig = loadAiConfig();
    if (
      !currentConfig.apiKey.trim() &&
      !currentConfig.baseUrl.includes('localhost') &&
      !currentConfig.baseUrl.includes('127.0.0.1')
    ) {
      setErrorMsg('請先至「AI 設定」頁面填入您的 API Key（可使用免費的 Gemini Key）。');
      return;
    }

    generateAbortRef.current?.abort();
    const abortController = new AbortController();
    generateAbortRef.current = abortController;

    setErrorMsg('');
    setStatusMsg('');
    setFailedBatches([]);
    setGenerating(true);

    // 先建立骨架並切換過去，讓使用者看到分批進度
    const placeholderDays: MenuDay[] = Array.from({ length: req.totalDays }, (_, i) => ({
      dayIndex: i + 1,
      meals: req.settings.meals.map((type) => ({ type, dishes: [] })),
      tip: '',
    }));
    const record = createLocalMenuRecord(req.title, req.startDate, {
      version: 1,
      settings: req.settings,
      days: placeholderDays,
      summary: '',
    });

    setMenus((prev) => [record, ...prev]);
    setActiveId(record.id);
    setShowNewForm(false);

    const batches: Array<{ start: number; count: number }> = [];
    for (let start = 1; start <= req.totalDays; start += 7) {
      batches.push({ start, count: Math.min(7, req.totalDays - start + 1) });
    }

    const collectedDays = [...record.data.days];
    const failures: BatchFailure[] = [];
    const previousDishNames: string[] = [];
    let userAborted = false;

    try {
      for (let i = 0; i < batches.length; i++) {
        if (abortController.signal.aborted) {
          userAborted = true;
          break;
        }
        const batch = batches[i];
        setProgressText(
          `正在生成第 ${i + 1} / ${batches.length} 批（第 ${batch.start}–${batch.start + batch.count - 1} 天）…`,
        );
        try {
          const resultDays = await generateMenuBatch(
            currentConfig,
            req.settings,
            batch.start,
            batch.count,
            req.startDate,
            {
              signal: abortController.signal,
              previousDishNames,
            },
          );
          for (const generatedDay of resultDays) {
            const idx = generatedDay.dayIndex - 1;
            if (idx >= 0 && idx < collectedDays.length) {
              collectedDays[idx] = generatedDay;
            }
            for (const m of generatedDay.meals) {
              for (const d of m.dishes) {
                previousDishNames.push(d.name);
              }
            }
          }
          setMenus((prev) =>
            prev.map((m) =>
              m.id === record.id
                ? {
                    ...m,
                    data: { ...m.data, days: [...collectedDays] },
                    updatedAt: new Date().toISOString(),
                  }
                : m,
            ),
          );
        } catch (err) {
          if (
            abortController.signal.aborted ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            userAborted = true;
            break;
          }
          failures.push({
            startDayIndex: batch.start,
            count: batch.count,
            message: err instanceof Error ? err.message : '未知錯誤',
          });
        }
      }

      setFailedBatches(failures);

      if (userAborted) {
        setStatusMsg('已停止生成（已保留已完成的天數）。');
      } else if (failures.length === 0) {
        setProgressText('正在產生整份菜單的飲食總結建議…');
        try {
          const summary = await generateMenuSummary(currentConfig, req.settings, collectedDays, {
            signal: abortController.signal,
          });
          setMenus((prev) =>
            prev.map((m) =>
              m.id === record.id
                ? { ...m, data: { ...m.data, summary }, updatedAt: new Date().toISOString() }
                : m,
            ),
          );
        } catch {
          // 總結失敗或中止不影響已生成的菜色
        }
        if (abortController.signal.aborted) {
          setStatusMsg('已停止生成（已保留已完成的天數）。');
        } else {
          setStatusMsg('菜單生成完成！祝您用餐愉快。');
        }
      } else {
        setErrorMsg(`有 ${failures.length} 批生成失敗，您可以針對失敗批次單獨重試。`);
      }
    } finally {
      if (generateAbortRef.current === abortController) {
        generateAbortRef.current = null;
      }
      setProgressText('');
      setGenerating(false);
    }
  };

  const handleRetryBatch = async (failure: BatchFailure) => {
    if (!activeMenu) return;
    const currentConfig = loadAiConfig();
    setGenerating(true);
    setProgressText(
      `重試第 ${failure.startDayIndex}–${failure.startDayIndex + failure.count - 1} 天…`,
    );
    try {
      const resultDays = await generateMenuBatch(
        currentConfig,
        activeMenu.data.settings,
        failure.startDayIndex,
        failure.count,
        activeMenu.startDate,
      );
      updateActiveMenu((rec) => {
        const nextDays = [...rec.data.days];
        for (const d of resultDays) {
          if (d.dayIndex >= 1 && d.dayIndex <= nextDays.length) {
            nextDays[d.dayIndex - 1] = d;
          }
        }
        return { ...rec, data: { ...rec.data, days: nextDays } };
      });
      setFailedBatches((prev) =>
        prev.filter((f) => f.startDayIndex !== failure.startDayIndex),
      );
      setStatusMsg(`第 ${failure.startDayIndex}–${failure.startDayIndex + failure.count - 1} 天重試成功！`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '重試失敗');
    } finally {
      setProgressText('');
      setGenerating(false);
    }
  };

  const handleRegenerateDay = async (dayIndex: number) => {
    if (!activeMenu) return;
    const currentConfig = loadAiConfig();
    const oldDay = activeMenu.data.days.find((d) => d.dayIndex === dayIndex);
    const oldIds = oldDay?.meals.flatMap((m) => m.dishes.map((d) => d.id)) ?? [];
    const days = await generateMenuBatch(
      currentConfig,
      activeMenu.data.settings,
      dayIndex,
      1,
      activeMenu.startDate,
    );
    if (days[0]) {
      if (oldIds.length > 0) {
        void deleteDishImages(oldIds);
        setDishImages((prev) => {
          const next = { ...prev };
          for (const id of oldIds) delete next[id];
          return next;
        });
      }
      updateActiveMenu((rec) => ({
        ...rec,
        data: {
          ...rec.data,
          days: rec.data.days.map((d) => (d.dayIndex === dayIndex ? days[0] : d)),
        },
      }));
    }
  };

  const handleReplaceDish = async (
    dayIndex: number,
    mealType: MealType,
    dish: Dish,
    reason?: string,
  ) => {
    if (!activeMenu) return;
    const currentConfig = loadAiConfig();
    const dayObj = activeMenu.data.days.find((d) => d.dayIndex === dayIndex);
    const existingNames =
      dayObj?.meals.flatMap((m) => m.dishes.map((d) => d.name)) ?? [];
    const newDish = await regenerateDish(
      currentConfig,
      activeMenu.data.settings,
      mealType,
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
    updateActiveMenu((rec) => ({
      ...rec,
      data: {
        ...rec.data,
        days: rec.data.days.map((d) =>
          d.dayIndex !== dayIndex
            ? d
            : {
                ...d,
                meals: d.meals.map((m) =>
                  m.type !== mealType
                    ? m
                    : {
                        ...m,
                        dishes: m.dishes.map((item) => (item.id === dish.id ? newDish : item)),
                      },
                ),
              },
        ),
      },
    }));
  };

  const handleAddDish = (dayIndex: number, mealType: MealType, dish: Dish) => {
    updateActiveMenu((rec) => ({
      ...rec,
      data: {
        ...rec.data,
        days: rec.data.days.map((d) =>
          d.dayIndex !== dayIndex
            ? d
            : {
                ...d,
                meals: d.meals.map((m) =>
                  m.type !== mealType ? m : { ...m, dishes: [...m.dishes, dish] },
                ),
              },
        ),
      },
    }));
  };

  const handleUpdateDish = (dayIndex: number, mealType: MealType, updated: Dish) => {
    updateActiveMenu((rec) => ({
      ...rec,
      data: {
        ...rec.data,
        days: rec.data.days.map((d) =>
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
                          item.id === updated.id ? updated : item,
                        ),
                      },
                ),
              },
        ),
      },
    }));
  };

  const handleDeleteDish = (dayIndex: number, mealType: MealType, dishId: string) => {
    void deleteDishImage(dishId);
    setDishImages((prev) => {
      if (!(dishId in prev)) return prev;
      const next = { ...prev };
      delete next[dishId];
      return next;
    });
    updateActiveMenu((rec) => ({
      ...rec,
      data: {
        ...rec.data,
        days: rec.data.days.map((d) =>
          d.dayIndex !== dayIndex
            ? d
            : {
                ...d,
                meals: d.meals.map((m) =>
                  m.type !== mealType
                    ? m
                    : { ...m, dishes: m.dishes.filter((item) => item.id !== dishId) },
                ),
              },
        ),
      },
    }));
  };

  const handleFetchRecipe = async (dayIndex: number, mealType: MealType, dish: Dish) => {
    if (!activeMenu) return;
    const currentConfig = loadAiConfig();
    const recipe = await generateDishRecipe(currentConfig, activeMenu.data.settings, dish);
    handleUpdateDish(dayIndex, mealType, { ...dish, recipe });
  };

  const handleGenerateDishImage = async (dish: Dish, dietType: DietType) => {
    const currentConfig = loadAiConfig();
    const dataUrl = await generateDishIllustration(currentConfig, dish, dietType);
    await saveDishImage(dish.id, dataUrl);
    setDishImages((prev) => ({ ...prev, [dish.id]: dataUrl }));
  };

  const handleQuickApplyImageModel = async (
    dish: Dish,
    dietType: DietType,
    modelId: string,
  ) => {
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

  const handleDragEnd = (event: DragEndEvent) => {
    if (!activeMenu || !event.over) return;
    const activeStr = String(event.active.id);
    const overStr = String(event.over.id);
    if (activeStr === overStr || !activeStr.startsWith('dish:')) return;

    const [, srcDayStr, srcMeal, srcDishId] = activeStr.split(':');
    const srcDay = Number(srcDayStr);

    let dstDay = srcDay;
    let dstMeal = srcMeal as MealType;
    let dstDishId: string | null = null;

    if (overStr.startsWith('dish:')) {
      const [, dStr, mStr, idStr] = overStr.split(':');
      dstDay = Number(dStr);
      dstMeal = mStr as MealType;
      dstDishId = idStr;
    } else if (overStr.startsWith('meal:')) {
      const [, dStr, mStr] = overStr.split(':');
      dstDay = Number(dStr);
      dstMeal = mStr as MealType;
    } else {
      return;
    }

    updateActiveMenu((rec) => {
      const nextDays = rec.data.days.map((d) => ({
        ...d,
        meals: d.meals.map((m) => ({ ...m, dishes: [...m.dishes] })),
      }));

      const sourceDayObj = nextDays.find((d) => d.dayIndex === srcDay);
      const sourceMealObj = sourceDayObj?.meals.find((m) => m.type === srcMeal);
      const targetDayObj = nextDays.find((d) => d.dayIndex === dstDay);
      const targetMealObj = targetDayObj?.meals.find((m) => m.type === dstMeal);

      if (!sourceMealObj || !targetMealObj) return rec;
      const srcIdx = sourceMealObj.dishes.findIndex((d) => d.id === srcDishId);
      if (srcIdx < 0) return rec;

      const [moved] = sourceMealObj.dishes.splice(srcIdx, 1);
      if (dstDishId) {
        const dstIdx = targetMealObj.dishes.findIndex((d) => d.id === dstDishId);
        if (dstIdx >= 0) {
          targetMealObj.dishes.splice(dstIdx, 0, moved);
        } else {
          targetMealObj.dishes.push(moved);
        }
      } else {
        targetMealObj.dishes.push(moved);
      }

      return { ...rec, data: { ...rec.data, days: nextDays } };
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedMenuJson(text);
      const rec = createLocalMenuRecord(parsed.title, parsed.startDate, parsed.data);
      setMenus((prev) => [rec, ...prev]);
      setActiveId(rec.id);
      setShowNewForm(false);
      setStatusMsg(`已匯入「${rec.title}」`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? `匯入 JSON 失敗：${err.message}` : '匯入 JSON 失敗');
    }
  };

  const handleCreatePrivateLink = async () => {
    if (!activeMenu) return;
    setErrorMsg('');
    try {
      const res = await createPrivateLink(activeMenu.data);
      const fullUrl = `${window.location.origin}${res.url}`;
      setPrivateLinkUrl(fullUrl);
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      setStatusMsg('已產生私人唯讀連結並嘗試複製到剪貼簿！');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '產生私人連結失敗');
    }
  };

  const handleExportImage = async () => {
    if (!menuPrintRef.current || !activeMenu) return;
    if (
      filteredDays.length > 7 &&
      !window.confirm(
        `目前顯示共有 ${filteredDays.length} 天，一次匯出長圖在手機瀏覽器上容易模糊或失敗；建議先用上方「第 1 週」或單日篩選再匯出。\n\n確定仍要匯出全部 ${filteredDays.length} 天嗎？`,
      )
    ) {
      return;
    }
    setExportingImg(true);
    try {
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(menuPrintRef.current, {
        cacheBust: true,
        backgroundColor: getComputedStyle(document.documentElement)
          .getPropertyValue('--bg')
          .trim() || '#FAF7F0',
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${activeMenu.title}.png`;
      a.click();
    } catch (err) {
      setErrorMsg(err instanceof Error ? `匯出圖片失敗：${err.message}` : '匯出圖片失敗');
    } finally {
      setExportingImg(false);
    }
  };

  const handleDeleteCurrentMenu = () => {
    if (!activeMenu) return;
    if (!window.confirm(`確定要刪除本機菜單「${activeMenu.title}」嗎？`)) return;
    const allDishIds = activeMenu.data.days.flatMap((d) =>
      d.meals.flatMap((m) => m.dishes.map((dish) => dish.id)),
    );
    if (allDishIds.length > 0) {
      void deleteDishImages(allDishIds);
    }
    removeShoppingDataForMenu(activeMenu.id);
    const remaining = menus.filter((m) => m.id !== activeMenu.id);
    setMenus(remaining);
    setActiveId(remaining[0]?.id ?? null);
    if (remaining.length === 0) setShowNewForm(true);
  };

  return (
    <div className="stack-lg">
      {/* 頂部操作列 */}
      <section className="card row-between no-print">
        <div className="row-wrap">
          {menus.length > 0 && (
            <select
              className="select"
              style={{ width: 'auto', minWidth: '210px' }}
              value={activeId ?? ''}
              onChange={(e) => {
                setActiveId(e.target.value);
                setShowNewForm(false);
                setDayFilter('all');
                setEditingTitle(false);
              }}
              aria-label="切換本機菜單"
            >
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}（{m.data.days.length} 天）
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowNewForm((v) => !v)}
          >
            <Sparkles size={15} />
            {showNewForm ? '收合規劃表單' : '規劃新菜單'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> 匯入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportJson}
          />
        </div>

        {!hasAiKey && (
          <Link to="/settings" className="badge badge-warn">
            尚未設定 AI API Key → 前往設定（免費 Gemini 教學）
          </Link>
        )}
      </section>

      {showNewForm && (
        <MenuSettingsForm
          hasAiKey={hasAiKey}
          isGenerating={generating}
          onGenerateAi={handleGenerateAi}
          onCreateBlank={handleCreateBlank}
        />
      )}

      {progressText && (
        <div className="alert alert-success row-between no-print">
          <span>{progressText}</span>
          {generating && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => generateAbortRef.current?.abort()}
            >
              <Square size={12} /> 停止生成
            </button>
          )}
        </div>
      )}
      {statusMsg && (
        <div className="alert alert-success row-between no-print">
          <span>{statusMsg}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ width: '26px', height: '26px' }}
            aria-label="關閉訊息"
            onClick={() => setStatusMsg('')}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-danger row-between no-print">
          <span>{errorMsg}</span>
          <div className="row-wrap">
            {(errorMsg.includes('AI 設定') || errorMsg.includes('API Key')) && (
              <Link to="/settings" className="btn btn-sm btn-primary">
                前往 AI 設定 →
              </Link>
            )}
            <button
              type="button"
              className="icon-btn"
              style={{ width: '26px', height: '26px' }}
              aria-label="關閉錯誤"
              onClick={() => setErrorMsg('')}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {failedBatches.length > 0 && (
        <div className="card stack-sm no-print">
          <strong>以下批次生成失敗，可單獨重試：</strong>
          <div className="row-wrap">
            {failedBatches.map((fb) => (
              <button
                key={fb.startDayIndex}
                type="button"
                className="btn btn-sm btn-danger"
                disabled={generating}
                onClick={() => handleRetryBatch(fb)}
              >
                <RotateCcw size={14} />
                重試第 {fb.startDayIndex}–{fb.startDayIndex + fb.count - 1} 天
              </button>
            ))}
          </div>
        </div>
      )}

      {activeMenu && (
        <section className="stack-md">
          {/* 今日廚房小助理 */}
          {todayDay && (
            <div className="card stack-sm no-print" style={{ borderColor: 'var(--primary)' }}>
              <div className="row-between">
                <div className="row-wrap">
                  <CalendarCheck size={19} color="var(--primary)" />
                  <strong style={{ fontSize: '1.05rem', color: 'var(--primary)' }}>
                    今日廚房小助理 · 第 {todayDay.dayIndex} 天（{todayDay.date}）
                  </strong>
                </div>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setShoppingInitial({ mode: 'day', day: todayDay.dayIndex });
                      setShowShoppingModal(true);
                    }}
                  >
                    <ShoppingBasket size={14} /> 今日採買清單
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setDayFilter((prev) =>
                        prev === `day:${todayDay.dayIndex}`
                          ? 'all'
                          : `day:${todayDay.dayIndex}`,
                      )
                    }
                  >
                    {dayFilter === `day:${todayDay.dayIndex}` ? '顯示全部天數' : '只看今天菜單'}
                  </button>
                </div>
              </div>

              <div className="stack-sm" style={{ gap: '0.25rem' }}>
                {todayDay.meals.map((m) => (
                  <div key={m.type} style={{ fontSize: '0.9rem' }}>
                    <span className="badge badge-accent" style={{ marginRight: '0.4rem' }}>
                      {MEAL_LABELS[m.type]}
                    </span>
                    <span>
                      {m.dishes.length > 0
                        ? m.dishes.map((d) => d.name).join('、')
                        : '尚未排菜'}
                    </span>
                  </div>
                ))}
              </div>

              {todayDay.tip && (
                <div className="help-text" style={{ color: 'var(--primary)' }}>
                  今日叮嚀：{todayDay.tip}
                </div>
              )}
            </div>
          )}

          {/* 菜單工具列 */}
          <div className="card stack-sm no-print">
            <div className="row-between">
              <div className="row-wrap">
                {editingTitle ? (
                  <div className="row-wrap">
                    <input
                      className="input"
                      style={{ width: '240px', padding: '0.32rem 0.6rem' }}
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder="輸入菜單名稱"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (titleDraft.trim()) {
                          updateActiveMenu((rec) => ({ ...rec, title: titleDraft.trim() }));
                        }
                        setEditingTitle(false);
                      }}
                    >
                      儲存
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditingTitle(false)}
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 style={{ fontSize: '1.35rem' }}>{activeMenu.title}</h1>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: '28px', height: '28px' }}
                      title="重新命名菜單"
                      aria-label="重新命名菜單"
                      onClick={() => {
                        setTitleDraft(activeMenu.title);
                        setEditingTitle(true);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                  </>
                )}
                <span className="badge">
                  {DIET_RULES[activeMenu.data.settings.dietType].label}
                </span>
                <span className="badge badge-accent">
                  {activeMenu.data.days.length} 天 · {activeMenu.data.settings.servings} 人份
                </span>
              </div>

              <div className="row-wrap">
                <label className="row-wrap" style={{ fontSize: '0.86rem' }}>
                  <span>起始日</span>
                  <input
                    type="date"
                    className="input"
                    style={{ width: 'auto', padding: '0.3rem 0.5rem' }}
                    value={activeMenu.startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      updateActiveMenu((rec) => ({
                        ...rec,
                        startDate: nextStart,
                        data: addDatesToMenu(rec.data, nextStart),
                      }));
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={handleDeleteCurrentMenu}
                >
                  <Trash2 size={14} /> 刪除此菜單
                </button>
              </div>
            </div>

            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setShowShareModal(true)}
              >
                <Share2 size={14} /> 分享到佈告欄
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setShoppingInitial({ mode: 'week', day: 'all' });
                  setShowShoppingModal(true);
                }}
              >
                <ShoppingBasket size={14} /> 採買清單
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleCreatePrivateLink}
              >
                <Link2 size={14} /> 產生私人連結
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => exportMenuAsJson(activeMenu)}
              >
                <Download size={14} /> 匯出 JSON
              </button>
              <button type="button" className="btn btn-sm" onClick={() => window.print()}>
                <Printer size={14} /> 列印
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={exportingImg}
                onClick={handleExportImage}
              >
                <ImageIcon size={14} /> {exportingImg ? '匯出中…' : '匯出圖片'}
              </button>
            </div>

            {privateLinkUrl && (
              <div className="alert alert-success row-between">
                <span>
                  私人連結：<a href={privateLinkUrl}>{privateLinkUrl}</a>
                </span>
              </div>
            )}

            {activeMenu.data.days.length > 1 && (
              <div className="stack-sm" style={{ paddingTop: '0.25rem' }}>
                <div className="pill-group">
                  <button
                    type="button"
                    className={`pill ${dayFilter === 'all' ? 'selected' : ''}`}
                    style={{ padding: '0.28rem 0.68rem', fontSize: '0.82rem' }}
                    onClick={() => setDayFilter('all')}
                  >
                    全部（{activeMenu.data.days.length} 天）
                  </button>
                  {todayDay && (
                    <button
                      type="button"
                      className={`pill ${dayFilter === 'today' ? 'selected' : ''}`}
                      style={{ padding: '0.28rem 0.68rem', fontSize: '0.82rem' }}
                      onClick={() => setDayFilter('today')}
                    >
                      今天（第 {todayDay.dayIndex} 天）
                    </button>
                  )}
                  {totalWeeks > 1 &&
                    Array.from({ length: totalWeeks }, (_, idx) => idx + 1).map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`pill ${dayFilter === `week:${w}` ? 'selected' : ''}`}
                        style={{ padding: '0.28rem 0.68rem', fontSize: '0.82rem' }}
                        onClick={() => setDayFilter(`week:${w}`)}
                      >
                        第 {w} 週
                      </button>
                    ))}
                </div>
                <div className="pill-group">
                  {activeMenu.data.days.map((d) => (
                    <button
                      key={d.dayIndex}
                      type="button"
                      className={`pill ${dayFilter === `day:${d.dayIndex}` ? 'selected' : ''}`}
                      style={{ padding: '0.22rem 0.56rem', fontSize: '0.78rem' }}
                      onClick={() =>
                        setDayFilter((prev) =>
                          prev === `day:${d.dayIndex}` ? 'all' : `day:${d.dayIndex}`,
                        )
                      }
                    >
                      第 {d.dayIndex} 天
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 菜單主體（支援列印與匯出圖片） */}
          <div ref={menuPrintRef} className="stack-md">
            {activeMenu.data.summary && (
              <div className="card">
                <strong style={{ color: 'var(--primary)' }}>整份菜單飲食總結建議：</strong>
                <p style={{ margin: '0.35rem 0 0' }}>{activeMenu.data.summary}</p>
              </div>
            )}

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <div className="days-grid">
                {filteredDays.map((day) => (
                  <DayCard
                    key={day.dayIndex}
                    day={day}
                    dietType={activeMenu.data.settings.dietType}
                    avoidList={activeMenu.data.settings.avoid}
                    dishImagesMap={dishImages}
                    hasAiKey={hasAiKey}
                    hasImageModelReady={hasImageModelReady}
                    suggestedImageModel={suggestedImageModel}
                    onRegenerateDay={handleRegenerateDay}
                    onAddDish={handleAddDish}
                    onReplaceDish={handleReplaceDish}
                    onUpdateDish={handleUpdateDish}
                    onDeleteDish={handleDeleteDish}
                    onFetchRecipe={handleFetchRecipe}
                    onGenerateDishImage={(dish) =>
                      handleGenerateDishImage(dish, activeMenu.data.settings.dietType)
                    }
                    onRemoveDishImage={handleRemoveDishImage}
                    onQuickApplyImageModel={(dish, modelId) =>
                      handleQuickApplyImageModel(dish, activeMenu.data.settings.dietType, modelId)
                    }
                  />
                ))}
              </div>
            </DndContext>
          </div>
        </section>
      )}

      <HealthGuidelinesCard />

      {showShoppingModal && activeMenu && (
        <ShoppingListModal
          menuId={activeMenu.id}
          days={activeMenu.data.days}
          initialViewMode={shoppingInitial.mode}
          initialDay={shoppingInitial.day}
          onClose={() => setShowShoppingModal(false)}
        />
      )}

      {showShareModal && activeMenu && (
        <ShareToBoardModal
          record={activeMenu}
          onClose={() => setShowShareModal(false)}
          onSuccess={(postId) => {
            setShowShareModal(false);
            navigate(`/board/${postId}`);
          }}
        />
      )}
    </div>
  );
}
