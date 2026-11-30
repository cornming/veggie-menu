import type { MenuDay } from './types';

export interface ShoppingItem {
  name: string;
  count: number;
  dishes: string[];
}

export interface WeeklyShoppingGroup {
  weekNumber: number;
  dayRangeLabel: string;
  items: ShoppingItem[];
}

export function normalizeIngredientName(raw: string): string {
  return raw
    .trim()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, '')
    .replace(/[0-9]+(g|kg|ml|l|克|公克|斤|顆|粒|條|片|塊|朵|把|匙|大匙|小匙|杯|碗)$/i, '')
    .trim();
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
    const itemMap = new Map<string, { displayName: string; count: number; dishes: Set<string> }>();
    const minDay = weekDays[0]?.dayIndex ?? (weekNumber - 1) * 7 + 1;
    const maxDay = weekDays[weekDays.length - 1]?.dayIndex ?? minDay;

    for (const day of weekDays) {
      for (const meal of day.meals) {
        for (const dish of meal.dishes) {
          for (const rawIng of dish.ingredients) {
            const cleaned = normalizeIngredientName(rawIng);
            if (!cleaned) continue;
            const key = cleaned.toLowerCase();
            const existing = itemMap.get(key);
            if (existing) {
              existing.count += 1;
              existing.dishes.add(dish.name);
            } else {
              itemMap.set(key, {
                displayName: cleaned,
                count: 1,
                dishes: new Set([dish.name]),
              });
            }
          }
        }
      }
    }

    const items: ShoppingItem[] = Array.from(itemMap.values())
      .map((entry) => ({
        name: entry.displayName,
        count: entry.count,
        dishes: Array.from(entry.dishes),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'));

    result.push({
      weekNumber,
      dayRangeLabel: minDay === maxDay ? `第 ${minDay} 天` : `第 ${minDay}–${maxDay} 天`,
      items,
    });
  }

  return result;
}
