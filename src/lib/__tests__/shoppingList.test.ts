import { describe, expect, it } from 'vitest';
import { buildWeeklyShoppingList, normalizeIngredientName } from '../shoppingList';
import type { MenuDay } from '../types';

describe('shoppingList', () => {
  it('normalizes ingredient quantities and parenthetical notes', () => {
    expect(normalizeIngredientName('板豆腐（切塊）')).toBe('板豆腐');
    expect(normalizeIngredientName('高麗菜 200g')).toBe('高麗菜');
    expect(normalizeIngredientName('香菇3朵')).toBe('香菇');
  });

  it('groups ingredients by week and merges counts across dishes', () => {
    const days: MenuDay[] = [
      {
        dayIndex: 1,
        meals: [
          {
            type: 'lunch',
            dishes: [
              { id: '1', name: '香菇豆腐湯', desc: '', ingredients: ['板豆腐', '香菇 3朵'] },
              { id: '2', name: '麻婆豆腐', desc: '', ingredients: ['板豆腐（切丁）', '花椒'] },
            ],
          },
        ],
        tip: '',
      },
      {
        dayIndex: 8,
        meals: [
          {
            type: 'dinner',
            dishes: [
              { id: '3', name: '清炒高麗菜', desc: '', ingredients: ['高麗菜'] },
            ],
          },
        ],
        tip: '',
      },
    ];

    const groups = buildWeeklyShoppingList(days);
    expect(groups).toHaveLength(2);
    expect(groups[0].weekNumber).toBe(1);
    expect(groups[0].items[0]).toEqual({
      name: '板豆腐',
      count: 2,
      dishes: ['香菇豆腐湯', '麻婆豆腐'],
    });
    expect(groups[1].weekNumber).toBe(2);
    expect(groups[1].dayRangeLabel).toBe('第 8 天');
    expect(groups[1].items[0].name).toBe('高麗菜');
  });
});
