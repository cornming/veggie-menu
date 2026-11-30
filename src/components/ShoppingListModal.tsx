import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ShoppingBasket, X } from 'lucide-react';
import { buildDailyShoppingList, buildWeeklyShoppingList } from '../lib/shoppingList';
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

  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    loadShoppingChecked(menuId),
  );
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    loadShoppingPrices(menuId),
  );
  const [copied, setCopied] = useState(false);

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
      title: d.label,
      items: d.items,
    }));
  }, [viewMode, selectedDay, weeklyGroups, dailyGroups]);

  const summary = useMemo(() => {
    let totalItems = 0;
    let checkedItems = 0;
    let checkedTotal = 0;
    let allPricedTotal = 0;

    for (const group of visibleGroups) {
      for (const item of group.items) {
        const key = `${group.groupKey}:${item.name}`;
        totalItems += 1;
        const price = parsePrice(prices[key]);
        allPricedTotal += price;
        if (checked[key]) {
          checkedItems += 1;
          checkedTotal += price;
        }
      }
    }
    return { totalItems, checkedItems, checkedTotal, allPricedTotal };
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
          delete next[`${group.groupKey}:${item.name}`];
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

  const handleCopyAll = async () => {
    const lines = visibleGroups.map((group) => {
      const itemLines = group.items.map((item) => {
        const key = `${group.groupKey}:${item.name}`;
        const mark = checked[key] ? '[x]' : '[ ]';
        const price = parsePrice(prices[key]);
        const pricePart = price > 0 ? ` — NT$ ${formatMoney(price)}` : '';
        return `${mark} ${item.name}（${item.quantitySummary}）${pricePart}`;
      });
      return `【${group.title}】\n${itemLines.join('\n')}`;
    });
    const footer = `\n\n已勾選：${summary.checkedItems}/${summary.totalItems} 項｜已勾選小計：NT$ ${formatMoney(summary.checkedTotal)}｜已填總計：NT$ ${formatMoney(summary.allPricedTotal)}`;
    await navigator.clipboard.writeText(`${lines.join('\n\n')}${footer}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
        <div className="shopping-summary-grid">
          <div className="card-soft">
            <div className="help-text">採買進度</div>
            <strong style={{ fontSize: '1.08rem' }}>
              已勾選 {summary.checkedItems} / {summary.totalItems} 項
            </strong>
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
                const key = `${group.groupKey}:${item.name}`;
                const price = parsePrice(prices[key]);
                groupAllTotal += price;
                if (checked[key]) groupCheckedTotal += price;
              }
              const displayedItems = hideChecked
                ? group.items.filter((item) => !checked[`${group.groupKey}:${item.name}`])
                : group.items;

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
                      {displayedItems.map((item) => {
                        const key = `${group.groupKey}:${item.name}`;
                        const isDone = Boolean(checked[key]);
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
                              <div className="stack-sm" style={{ gap: '0.15rem' }}>
                                <div className="row-wrap" style={{ gap: '0.4rem' }}>
                                  <span className="shopping-item-name">{item.name}</span>
                                  <span className="badge">{item.quantitySummary}</span>
                                </div>
                                <span className="help-text" style={{ fontSize: '0.78rem' }}>
                                  用於：{item.dishes.slice(0, 3).join('、')}
                                  {item.dishes.length > 3 ? ` 等 ${item.dishes.length} 道` : ''}
                                </span>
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
                      })}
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
