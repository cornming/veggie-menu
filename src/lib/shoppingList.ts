import type { MenuDay } from './types';

export interface ParsedIngredient {
  name: string;
  amount: number | null;
  unit: string;
}

export interface ShoppingItem {
  name: string;
  count: number;
  quantitySummary: string;
  dishes: string[];
}

export interface WeeklyShoppingGroup {
  weekNumber: number;
  dayRangeLabel: string;
  items: ShoppingItem[];
}

export interface DailyShoppingGroup {
  dayIndex: number;
  date?: string;
  label: string;
  items: ShoppingItem[];
}

const UNIT_PATTERN =
  '(?:kg|ml|g|l|公克|公斤|公升|毫升|台斤|半斤|克|斤|兩|顆|粒|條|根|片|塊|盒|包|袋|罐|瓶|朵|把|束|匙|大匙|小匙|茶匙|湯匙|杯|碗|株|棵|瓣|段|份)';

const TRAILING_QTY_RE = new RegExp(
  `^(.*?)[\\s:：]*(半|\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*(${UNIT_PATTERN})?$`,
  'i',
);

const LEADING_QTY_RE = new RegExp(
  `^(半|\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*(${UNIT_PATTERN})\\s*(.+)$`,
  'i',
);

function parseNumberToken(token: string): number | null {
  if (token === '半') return 0.5;
  if (token.includes('/')) {
    const [a, b] = token.split('/').map(Number);
    if (Number.isFinite(a) && Number.isFinite(b) && b > 0) {
      return a / b;
    }
    return null;
  }
  const n = Number(token);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeUnit(rawUnit: string): string {
  const lower = rawUnit.trim().toLowerCase();
  if (lower === '公克' || lower === '克' || lower === 'g') return 'g';
  if (lower === '公斤' || lower === 'kg') return 'kg';
  if (lower === '毫升' || lower === 'ml') return 'ml';
  if (lower === '公升' || lower === 'l') return 'L';
  return rawUnit.trim();
}

function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function parseIngredientWithQuantity(raw: string): ParsedIngredient {
  const cleaned = raw
    .trim()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { name: '', amount: null, unit: '' };
  }

  const trailing = cleaned.match(TRAILING_QTY_RE);
  if (trailing && trailing[1].trim()) {
    const amount = parseNumberToken(trailing[2]);
    const unit = trailing[3] ? normalizeUnit(trailing[3]) : '';
    if (amount !== null && unit) {
      return {
        name: trailing[1].trim(),
        amount,
        unit,
      };
    }
  }

  const leading = cleaned.match(LEADING_QTY_RE);
  if (leading && leading[3].trim()) {
    const amount = parseNumberToken(leading[1]);
    const unit = normalizeUnit(leading[2]);
    if (amount !== null && unit) {
      return {
        name: leading[3].trim(),
        amount,
        unit,
      };
    }
  }

  return {
    name: cleaned,
    amount: null,
    unit: '',
  };
}

export function normalizeIngredientName(raw: string): string {
  return parseIngredientWithQuantity(raw).name.replace(/\s+/g, '');
}

function formatQuantitySummary(
  unitTotals: Map<string, number>,
  unmeasuredCount: number,
  totalDishes: number,
): string {
  const normalizedTotals = new Map<string, number>();

  for (const [unit, total] of unitTotals.entries()) {
    if (unit === 'kg') {
      normalizedTotals.set('g', (normalizedTotals.get('g') ?? 0) + total * 1000);
    } else if (unit === 'L') {
      normalizedTotals.set('ml', (normalizedTotals.get('ml') ?? 0) + total * 1000);
    } else {
      normalizedTotals.set(unit, (normalizedTotals.get(unit) ?? 0) + total);
    }
  }

  const parts: string[] = [];
  for (const [unit, total] of normalizedTotals.entries()) {
    if (unit === 'g' && total >= 1000) {
      parts.push(`${formatNumber(total / 1000)} kg`);
    } else if (unit === 'ml' && total >= 1000) {
      parts.push(`${formatNumber(total / 1000)} L`);
    } else {
      parts.push(`${formatNumber(total)} ${unit}`);
    }
  }

  if (parts.length === 0) {
    return `約 ${totalDishes} 份`;
  }
  if (unmeasuredCount > 0) {
    parts.push(`另有 ${unmeasuredCount} 份未標數量`);
  }
  return `約 ${parts.join(' ＋ ')}`;
}

export function aggregateDishesToItems(days: MenuDay[]): ShoppingItem[] {
  const itemMap = new Map<
    string,
    {
      displayName: string;
      count: number;
      unitTotals: Map<string, number>;
      unmeasuredCount: number;
      dishes: Set<string>;
    }
  >();

  for (const day of days) {
    for (const meal of day.meals) {
      for (const dish of meal.dishes) {
        for (const rawIng of dish.ingredients) {
          const parsed = parseIngredientWithQuantity(rawIng);
          const displayName = parsed.name.replace(/\s+/g, '');
          if (!displayName) continue;
          const key = displayName.toLowerCase();
          let entry = itemMap.get(key);
          if (!entry) {
            entry = {
              displayName,
              count: 0,
              unitTotals: new Map<string, number>(),
              unmeasuredCount: 0,
              dishes: new Set<string>(),
            };
            itemMap.set(key, entry);
          }
          entry.count += 1;
          entry.dishes.add(dish.name);
          if (parsed.amount !== null && parsed.unit) {
            entry.unitTotals.set(
              parsed.unit,
              (entry.unitTotals.get(parsed.unit) ?? 0) + parsed.amount,
            );
          } else {
            entry.unmeasuredCount += 1;
          }
        }
      }
    }
  }

  return Array.from(itemMap.values())
    .map((entry) => ({
      name: entry.displayName,
      count: entry.count,
      quantitySummary: formatQuantitySummary(
        entry.unitTotals,
        entry.unmeasuredCount,
        entry.count,
      ),
      dishes: Array.from(entry.dishes),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'));
}

export function buildWeeklyShoppingList(days: MenuDay[]): WeeklyShoppingGroup[] {
  const sortedDays = [...days].sort((a, b) => a.dayIndex - b.dayIndex);
  const groups = new Map<number, MenuDay[]>();

  for (const day of sortedDays) {
    const weekNumber = Math.ceil(day.dayIndex / 7);
    const list = groups.get(weekNumber) ?? [];
    list.push(day);
    groups.set(weekNumber, list);
  }

  const result: WeeklyShoppingGroup[] = [];
  for (const [weekNumber, weekDays] of Array.from(groups.entries()).sort((a, b) => a[0] - b[0])) {
    const minDay = weekDays[0]?.dayIndex ?? (weekNumber - 1) * 7 + 1;
    const maxDay = weekDays[weekDays.length - 1]?.dayIndex ?? minDay;

    result.push({
      weekNumber,
      dayRangeLabel: minDay === maxDay ? `第 ${minDay} 天` : `第 ${minDay}–${maxDay} 天`,
      items: aggregateDishesToItems(weekDays),
    });
  }

  return result;
}

export function buildDailyShoppingList(days: MenuDay[]): DailyShoppingGroup[] {
  const sortedDays = [...days].sort((a, b) => a.dayIndex - b.dayIndex);
  return sortedDays.map((day) => ({
    dayIndex: day.dayIndex,
    date: day.date,
    label: day.date ? `第 ${day.dayIndex} 天（${day.date}）` : `第 ${day.dayIndex} 天`,
    items: aggregateDishesToItems([day]),
  }));
}
