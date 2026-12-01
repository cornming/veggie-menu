import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ShoppingBasket, X } from 'lucide-react';
import {
  buildDailyShoppingList,
  buildWeeklyShoppingList,
  groupItemsByAisle,
  type ShoppingItem,
} from '../lib/shoppingList';
import {
  loadShoppingChecked,
  loadShoppingPrices,
  saveShoppingChecked,
  saveShoppingPrices,
} from '../lib/storage';
import type { MenuDay } from '../lib/types';

interface ShoppingListModalProps {
  menuId: string;
  days: MenuDay[];
  initialViewMode?: 'week' | 'day';
  initialDay?: 'all' | number;
  onClose: () => void;
}

function parsePrice(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function formatMoney(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString('zh-TW');
}

function shouldShowRecipeTotal(item: ShoppingItem): boolean {
  const normSuggestion = item.purchaseSuggestion.replace(/^建議買\s*/, '').trim();
  const normSummary = item.quantitySummary.replace(/^約\s*/, '').trim();
  return normSuggestion !== normSummary;
}

export function ShoppingListModal({
  menuId,
  days,
  initialViewMode = 'week',
  initialDay = 'all',
  onClose,
}: ShoppingListModalProps) {
  const weeklyGroups = useMemo(() => buildWeeklyShoppingList(days), [days]);
  const dailyGroups = useMemo(() => buildDailyShoppingList(days), [days]);

  const [viewMode, setViewMode] = useState<'week' | 'day'>(initialViewMode);
  const [selectedDay, setSelectedDay] = useState<'all' | number>(initialDay);
  const [hideChecked, setHideChecked] = useState(false);
  const [groupByAisle, setGroupByAisle] = useState(true);

  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    const raw = loadShoppingChecked(menuId);
    const migrated: Record<string, boolean> = { ...raw };
    for (const d of dailyGroups) {
      const weekKey = `w${Math.ceil(d.dayIndex / 7)}`;
      for (const item of d.items) {
        const legacyKey = `d${d.dayIndex}:${item.name}`;
        const unifiedKey = `${weekKey}:${item.name}`;
        if (migrated[legacyKey] && !(unifiedKey in migrated)) {
          migrated[unifiedKey] = true;
        }
      }
    }
    return migrated;
  });
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    const raw = loadShoppingPrices(menuId);
    const migrated: Record<string, string> = { ...raw };
    for (const d of dailyGroups) {
      const weekKey = `w${Math.ceil(d.dayIndex / 7)}`;
      for (const item of d.items) {
        const legacyKey = `d${d.dayIndex}:${item.name}`;
        const unifiedKey = `${weekKey}:${item.name}`;
        if (migrated[legacyKey] && !migrated[unifiedKey]) {
          migrated[unifiedKey] = migrated[legacyKey];
        }
      }
    }
    return migrated;
  });
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const visibleGroups = useMemo(() => {
    if (viewMode === 'week') {
      return weeklyGroups.map((g) => ({
        groupKey: `w${g.weekNumber}`,
        storageGroupKey: `w${g.weekNumber}`,
        title: `第 ${g.weekNumber} 週（${g.dayRangeLabel}）`,
        items: g.items,
      }));
    }
    const filtered =
      selectedDay === 'all'
        ? dailyGroups
        : dailyGroups.filter((d) => d.dayIndex === selectedDay);
    return filtered.map((d) => ({
      groupKey: `d${d.dayIndex}`,
      storageGroupKey: `w${Math.ceil(d.dayIndex / 7)}`,
      title: d.label,
      items: d.items,
    }));
  }, [viewMode, selectedDay, weeklyGroups, dailyGroups]);

  const summary = useMemo(() => {
    let totalItems = 0;
    let checkedItems = 0;
    let freshTotal = 0;
    let freshChecked = 0;
    let pantryCount = 0;
    let checkedTotal = 0;
    let allPricedTotal = 0;

    for (const group of visibleGroups) {
      for (const item of group.items) {
        const key = `${group.storageGroupKey}:${item.name}`;
        totalItems += 1;
        const price = parsePrice(prices[key]);
        allPricedTotal += price;
        const isDone = Boolean(checked[key]);
        if (item.isPantryStaple) {
          pantryCount += 1;
        } else {
          freshTotal += 1;
          if (isDone) freshChecked += 1;
        }
        if (isDone) {
          checkedItems += 1;
          checkedTotal += price;
        }
      }
    }
    return {
      totalItems,
      checkedItems,
      freshTotal,
      freshChecked,
      pantryCount,
      checkedTotal,
      allPricedTotal,
    };
  }, [visibleGroups, checked, prices]);

  const toggleItem = (key: string) => {
    setChecked((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveShoppingChecked(menuId, next);
      return next;
    });
  };

  const handleUncheckVisible = () => {
    setChecked((prev) => {
      const next = { ...prev };
      for (const group of visibleGroups) {
        for (const item of group.items) {
          delete next[`${group.storageGroupKey}:${item.name}`];
        }
      }
      saveShoppingChecked(menuId, next);
      return next;
    });
  };

  const handlePriceChange = (key: string, value: string) => {
    setPrices((prev) => {
      const next = { ...prev, [key]: value };
      saveShoppingPrices(menuId, next);
      return next;
    });
  };

  const formatCopyLine = (storageGroupKey: string, item: ShoppingItem): string => {
    const key = `${storageGroupKey}:${item.name}`;
    const mark = checked[key] ? '[x]' : '[ ]';
    const price = parsePrice(prices[key]);
    const pricePart = price > 0 ? ` — NT$ ${formatMoney(price)}` : '';
    const recipePart = shouldShowRecipeTotal(item)
      ? `（菜單用量：${item.quantitySummary}）`
      : '';
    return `${mark} ${item.name} — ${item.purchaseSuggestion}${recipePart}${pricePart}`;
  };

  const handleCopyAll = async () => {
    setCopyError('');
    const lines = visibleGroups.map((group) => {
      const freshItems = group.items.filter((item) => !item.isPantryStaple);
      const pantryItems = group.items.filter((item) => item.isPantryStaple);
      const sections: string[] = [];

      if (groupByAisle) {
        for (const aisle of groupItemsByAisle(freshItems)) {
          const itemLines = aisle.items.map((item) =>
            formatCopyLine(group.storageGroupKey, item),
          );
          sections.push(`[${aisle.meta.label}]\n${itemLines.join('\n')}`);
        }
      } else if (freshItems.length > 0) {
        sections.push(
          freshItems.map((item) => formatCopyLine(group.storageGroupKey, item)).join('\n'),
        );
      }

      if (pantryItems.length > 0) {
        const pantryLines = pantryItems.map((item) =>
          formatCopyLine(group.storageGroupKey, item),
        );
        sections.push(`【常備調味（家裡先確認）】\n${pantryLines.join('\n')}`);
      }

      return `【${group.title}】\n${sections.join('\n\n')}`;
    });
    const pantryFooter = summary.pantryCount > 0 ? `（另含 ${summary.pantryCount} 項常備調味）` : '';
    const footer = `\n\n生鮮已勾選：${summary.freshChecked}/${summary.freshTotal} 項${pantryFooter}｜已勾選小計：NT$ ${formatMoney(summary.checkedTotal)}｜已填總計：NT$ ${formatMoney(summary.allPricedTotal)}`;
    const text = `${lines.join('\n\n')}${footer}`;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('execCommand copy failed');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        setCopyError('目前瀏覽器不支援自動複製，請改用系統分享或手動選取文字。');
      }
    }
  };

  const renderShoppingRow = (storageGroupKey: string, item: ShoppingItem) => {
    const key = `${storageGroupKey}:${item.name}`;
    const isDone = Boolean(checked[key]);
    const showRecipeTotal = shouldShowRecipeTotal(item);
    return (
      <div
        key={key}
        className={`shopping-row ${isDone ? 'checked' : ''}`}
      >
        <label className="shopping-row-main">
          <input
            type="checkbox"
            checked={isDone}
            onChange={() => toggleItem(key)}
            style={{ width: '18px', height: '18px', flexShrink: 0 }}
          />
          <div className="stack-sm" style={{ gap: '0.18rem' }}>
            <div className="row-wrap" style={{ gap: '0.4rem' }}>
              <span className="shopping-item-name">{item.name}</span>
              <span className="badge badge-buy">{item.purchaseSuggestion}</span>
            </div>
            <span className="help-text" style={{ fontSize: '0.78rem' }}>
              {showRecipeTotal ? `菜單用量：${item.quantitySummary}｜` : ''}
              用於：{item.dishes.slice(0, 3).join('、')}
              {item.dishes.length > 3 ? ` 等 ${item.dishes.length} 道` : ''}
            </span>
            {item.purchaseHint && (
              <span className="shopping-hint">小提醒：{item.purchaseHint}</span>
            )}
          </div>
        </label>

        <div className="shopping-price-box">
          <span className="help-text">NT$</span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            className="input"
            style={{ width: '92px', padding: '0.32rem 0.5rem', textAlign: 'right' }}
            placeholder="價格"
            aria-label={`${item.name} 價格`}
            value={prices[key] ?? ''}
            onChange={(e) => handlePriceChange(key, e.target.value)}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="採買清單"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel stack-md" style={{ maxWidth: '720px' }}>
        <div className="row-between">
          <div className="row-wrap">
            <ShoppingBasket size={20} color="var(--primary)" />
            <h3 style={{ fontSize: '1.15rem' }}>採買清單（可勾選與記錄價格）</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        {/* 檢視模式切換 + 賣場操作列 */}
        <div className="stack-sm">
          <div className="row-between">
            <div className="pill-group" role="tablist" aria-label="採買檢視模式">
              <button
                type="button"
                className={`pill ${viewMode === 'week' ? 'selected' : ''}`}
                onClick={() => setViewMode('week')}
              >
                依週檢視
              </button>
              <button
                type="button"
                className={`pill ${viewMode === 'day' ? 'selected' : ''}`}
                onClick={() => setViewMode('day')}
              >
                依天檢視（by 天）
              </button>
            </div>

            <div className="row-wrap">
              <button
                type="button"
                className={`pill ${groupByAisle ? 'selected' : ''}`}
                style={{ padding: '0.32rem 0.72rem', fontSize: '0.84rem' }}
                onClick={() => setGroupByAisle((v) => !v)}
              >
                依賣場分區
              </button>
              <button
                type="button"
                className={`pill ${hideChecked ? 'selected' : ''}`}
                style={{ padding: '0.32rem 0.72rem', fontSize: '0.84rem' }}
                onClick={() => setHideChecked((v) => !v)}
              >
                只看未買項目
              </button>
              {summary.checkedItems > 0 && (
                <button type="button" className="btn btn-sm" onClick={handleUncheckVisible}>
                  取消全部勾選
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={handleCopyAll}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? '已複製清單' : '複製文字清單'}
              </button>
            </div>
          </div>

          {viewMode === 'day' && dailyGroups.length > 0 && (
            <div className="pill-group">
              <button
                type="button"
                className={`pill ${selectedDay === 'all' ? 'selected' : ''}`}
                onClick={() => setSelectedDay('all')}
              >
                全部天數
              </button>
              {dailyGroups.map((d) => (
                <button
                  key={d.dayIndex}
                  type="button"
                  className={`pill ${selectedDay === d.dayIndex ? 'selected' : ''}`}
                  onClick={() => setSelectedDay(d.dayIndex)}
                >
                  第 {d.dayIndex} 天
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 即時結帳計算摘要 */}
        {copyError && <div className="alert alert-danger">{copyError}</div>}
        <div className="shopping-summary-grid">
          <div className="card-soft">
            <div className="help-text">採買進度</div>
            <strong style={{ fontSize: '1.08rem' }}>
              生鮮 {summary.freshChecked} / {summary.freshTotal} 項
            </strong>
            {summary.pantryCount > 0 && (
              <div className="help-text" style={{ fontSize: '0.76rem' }}>
                另含 {summary.pantryCount} 項常備調味確認
              </div>
            )}
          </div>
          <div className="card-soft">
            <div className="help-text">已勾選結帳小計</div>
            <strong style={{ fontSize: '1.08rem', color: 'var(--primary)' }}>
              NT$ {formatMoney(summary.checkedTotal)}
            </strong>
          </div>
          <div className="card-soft">
            <div className="help-text">已填價格總計</div>
            <strong style={{ fontSize: '1.08rem', color: 'var(--accent)' }}>
              NT$ {formatMoney(summary.allPricedTotal)}
            </strong>
          </div>
        </div>

        {visibleGroups.length === 0 ? (
          <p className="help-text">目前沒有可供彙整的食材資料。</p>
        ) : (
          <div className="stack-md">
            {visibleGroups.map((group) => {
              let groupCheckedTotal = 0;
              let groupAllTotal = 0;
              for (const item of group.items) {
                const key = `${group.storageGroupKey}:${item.name}`;
                const price = parsePrice(prices[key]);
                groupAllTotal += price;
                if (checked[key]) groupCheckedTotal += price;
              }
              const displayedItems = hideChecked
                ? group.items.filter(
                    (item) => !checked[`${group.storageGroupKey}:${item.name}`],
                  )
                : group.items;
              const freshItems = displayedItems.filter((item) => !item.isPantryStaple);
              const pantryItems = displayedItems.filter((item) => item.isPantryStaple);

              return (
                <div key={group.groupKey} className="card-soft stack-sm">
                  <div className="row-between">
                    <strong>{group.title}</strong>
                    {groupAllTotal > 0 && (
                      <span className="help-text">
                        已勾選 NT$ {formatMoney(groupCheckedTotal)} ／ 合計 NT$ {formatMoney(groupAllTotal)}
                      </span>
                    )}
                  </div>

                  {group.items.length === 0 ? (
                    <span className="help-text">這一天／這一週的菜色尚未填入食材。</span>
                  ) : displayedItems.length === 0 ? (
                    <span className="help-text" style={{ color: 'var(--primary)' }}>
                      此區間項目已全數購買完成！
                    </span>
                  ) : (
                    <div className="stack-sm">
                      {freshItems.length > 0 &&
                        (groupByAisle ? (
                          groupItemsByAisle(freshItems).map((aisle) => (
                            <div key={aisle.meta.id} className="stack-sm">
                              <div className="shopping-aisle-title">{aisle.meta.label}</div>
                              {aisle.items.map((item) =>
                                renderShoppingRow(group.storageGroupKey, item),
                              )}
                            </div>
                          ))
                        ) : (
                          freshItems.map((item) =>
                            renderShoppingRow(group.storageGroupKey, item),
                          )
                        ))}

                      {pantryItems.length > 0 && (
                        <details className="shopping-pantry-details">
                          <summary>
                            常備調味／乾貨確認（{pantryItems.length} 項）— 先看家裡有沒有，缺再買
                          </summary>
                          <div className="stack-sm" style={{ marginTop: '0.5rem' }}>
                            {pantryItems.map((item) =>
                              renderShoppingRow(group.storageGroupKey, item),
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
