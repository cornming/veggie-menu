import { useMemo, useState } from 'react';
import { Check, Copy, ShoppingBasket, X } from 'lucide-react';
import { buildWeeklyShoppingList } from '../lib/shoppingList';
import { loadShoppingChecked, saveShoppingChecked } from '../lib/storage';
import type { MenuDay } from '../lib/types';

interface ShoppingListModalProps {
  menuId: string;
  days: MenuDay[];
  onClose: () => void;
}

export function ShoppingListModal({ menuId, days, onClose }: ShoppingListModalProps) {
  const groups = useMemo(() => buildWeeklyShoppingList(days), [days]);
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    loadShoppingChecked(menuId),
  );
  const [copied, setCopied] = useState(false);

  const toggleItem = (key: string) => {
    setChecked((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveShoppingChecked(menuId, next);
      return next;
    });
  };

  const handleCopyAll = async () => {
    const text = groups
      .map(
        (g) =>
          `【第 ${g.weekNumber} 週（${g.dayRangeLabel}）】\n` +
          g.items
            .map((item) => `- ${item.name}：${item.quantitySummary}（${item.count} 道菜）`)
            .join('\n'),
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="採買清單">
      <div className="modal-panel stack-md">
        <div className="row-between">
          <div className="row-wrap">
            <ShoppingBasket size={20} color="var(--primary)" />
            <h3 style={{ fontSize: '1.15rem' }}>每週採買清單（含大約數量彙整）</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <div className="row-between">
          <span className="help-text">
            依菜色食材與人數自動加總大約採買量，可打勾記錄已購買項目。
          </span>
          <button type="button" className="btn btn-sm" onClick={handleCopyAll}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? '已複製清單' : '複製文字清單'}
          </button>
        </div>

        {groups.length === 0 ? (
          <p className="help-text">目前沒有可供彙整的食材資料。</p>
        ) : (
          <div className="stack-md">
            {groups.map((group) => (
              <div key={group.weekNumber} className="card-soft stack-sm">
                <strong>
                  第 {group.weekNumber} 週（{group.dayRangeLabel}）
                </strong>
                {group.items.length === 0 ? (
                  <span className="help-text">本週菜色尚未填入食材。</span>
                ) : (
                  <div className="stack-sm">
                    {group.items.map((item) => {
                      const key = `w${group.weekNumber}:${item.name}`;
                      const isDone = Boolean(checked[key]);
                      return (
                        <label
                          key={key}
                          className="row-between"
                          style={{
                            cursor: 'pointer',
                            opacity: isDone ? 0.55 : 1,
                            textDecoration: isDone ? 'line-through' : 'none',
                          }}
                        >
                          <span className="row-wrap">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleItem(key)}
                            />
                            <span style={{ fontWeight: 600 }}>{item.name}</span>
                            <span className="badge">{item.quantitySummary}</span>
                          </span>
                          <span className="help-text">
                            {item.count} 道（{item.dishes.slice(0, 3).join('、')}
                            {item.dishes.length > 3 ? '…' : ''}）
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
