import { describe, expect, it } from 'vitest';
import {
  buildDailyShoppingList,
  buildWeeklyShoppingList,
  normalizeIngredientName,
  parseIngredientWithQuantity,
} from '../shoppingList';
import type { MenuDay } from '../types';

describe('shoppingList', () => {
  it('parses ingredient names, numbers, fractions, and units', () => {
    expect(parseIngredientWithQuantity('板豆腐 1塊')).toEqual({
      name: '板豆腐',
      amount: 1,
      unit: '塊',
    });
    expect(parseIngredientWithQuantity('高麗菜 200公克')).toEqual({
      name: '高麗菜',
      amount: 200,
      unit: 'g',
    });
    expect(parseIngredientWithQuantity('胡蘿蔔 半條')).toEqual({
      name: '胡蘿蔔',
      amount: 0.5,
      unit: '條',
    });
    expect(parseIngredientWithQuantity('香菇 1/2斤')).toEqual({
      name: '香菇',
      amount: 0.5,
      unit: '斤',
    });
    expect(normalizeIngredientName('板豆腐（切塊）')).toBe('板豆腐');
  });

  it('aggregates weekly quantities with unit conversions and handles unmeasured items', () => {
    const days: MenuDay[] = [
      {
        dayIndex: 1,
        meals: [
          {
            type: 'lunch',
            dishes: [
              {
                id: '1',
                name: '香菇豆腐湯',
                desc: '',
                ingredients: ['板豆腐 1塊', '香菇 3朵', '高麗菜 600g'],
              },
              {
                id: '2',
                name: '麻婆豆腐',
                desc: '',
                ingredients: ['板豆腐（切丁） 1.5塊', '高麗菜 500g', '花椒'],
              },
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
              {
                id: '3',
                name: '豆漿燕麥',
                desc: '',
                ingredients: ['無糖豆漿 1200ml'],
              },
            ],
          },
        ],
        tip: '',
      },
    ];

    const groups = buildWeeklyShoppingList(days);
    expect(groups).toHaveLength(2);
    expect(groups[0].weekNumber).toBe(1);

    const tofu = groups[0].items.find((i) => i.name === '板豆腐');
    expect(tofu).toEqual({
      name: '板豆腐',
      count: 2,
      quantitySummary: '約 2.5 塊',
      dishes: ['香菇豆腐湯', '麻婆豆腐'],
    });

    const cabbage = groups[0].items.find((i) => i.name === '高麗菜');
    expect(cabbage?.quantitySummary).toBe('約 1.1 kg');

    const pepper = groups[0].items.find((i) => i.name === '花椒');
    expect(pepper?.quantitySummary).toBe('約 1 份');

    const soyMilk = groups[1].items.find((i) => i.name === '無糖豆漿');
    expect(soyMilk?.quantitySummary).toBe('約 1.2 L');
  });

  it('builds daily shopping list grouped by dayIndex with date label', () => {
    const days: MenuDay[] = [
      {
        dayIndex: 2,
        date: '2026-12-02',
        meals: [
          {
            type: 'dinner',
            dishes: [{ id: 'd2', name: '番茄炒豆腐', desc: '', ingredients: ['番茄 2顆'] }],
          },
        ],
        tip: '',
      },
      {
        dayIndex: 1,
        date: '2026-12-01',
        meals: [
          {
            type: 'lunch',
            dishes: [{ id: 'd1a', name: '燙青菜', desc: '', ingredients: ['高麗菜 150g'] }],
          },
          {
            type: 'dinner',
            dishes: [{ id: 'd1b', name: '味噌湯', desc: '', ingredients: ['高麗菜 100g'] }],
          },
        ],
        tip: '',
      },
    ];

    const daily = buildDailyShoppingList(days);
    expect(daily).toHaveLength(2);
    expect(daily[0].dayIndex).toBe(1);
    expect(daily[0].label).toBe('第 1 天（2026-12-01）');
    expect(daily[0].items[0]).toEqual({
      name: '高麗菜',
      count: 2,
      quantitySummary: '約 250 g',
      dishes: ['燙青菜', '味噌湯'],
    });
    expect(daily[1].label).toBe('第 2 天（2026-12-02）');
  });
});
