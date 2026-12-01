import { describe, expect, it } from 'vitest';
import {
  aggregateDishesToItems,
  buildDailyShoppingList,
  buildWeeklyShoppingList,
  groupItemsByAisle,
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
    expect(tofu).toMatchObject({
      name: '板豆腐',
      count: 2,
      quantitySummary: '約 2.5 塊',
      purchaseSuggestion: '建議買 3 盒',
      category: 'protein',
      isPantryStaple: false,
      dishes: ['香菇豆腐湯', '麻婆豆腐'],
    });

    const cabbage = groups[0].items.find((i) => i.name === '高麗菜');
    expect(cabbage?.quantitySummary).toBe('約 1.1 kg');
    expect(cabbage?.purchaseSuggestion).toBe('建議買 1 顆');
    expect(cabbage?.category).toBe('produce');

    const pepper = groups[0].items.find((i) => i.name === '花椒');
    expect(pepper?.quantitySummary).toBe('約 1 份');
    expect(pepper?.category).toBe('pantry');
    expect(pepper?.isPantryStaple).toBe(true);
    expect(pepper?.purchaseSuggestion).toBe('先確認家裡庫存，缺再買');

    const soyMilk = groups[1].items.find((i) => i.name === '無糖豆漿');
    expect(soyMilk?.quantitySummary).toBe('約 1.2 L');
    expect(soyMilk?.purchaseSuggestion).toBe('建議買 1 瓶家庭號（或 1L 裝 2 瓶）');
    expect(soyMilk?.category).toBe('protein');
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
    expect(daily[0].items[0]).toMatchObject({
      name: '高麗菜',
      count: 2,
      quantitySummary: '約 250 g',
      purchaseSuggestion: '建議買 半顆',
      category: 'produce',
      dishes: ['燙青菜', '味噌湯'],
    });
    expect(daily[1].label).toBe('第 2 天（2026-12-02）');
  });

  it('suggests retail package sizes with border hints and groups items by supermarket aisle', () => {
    const days: MenuDay[] = [
      {
        dayIndex: 1,
        meals: [
          {
            type: 'breakfast',
            dishes: [
              {
                id: 'b1',
                name: '燕麥鮮奶與水煮蛋',
                desc: '',
                ingredients: ['鮮奶 1100ml', '雞蛋 6顆', '燕麥片 150g'],
              },
            ],
          },
          {
            type: 'lunch',
            dishes: [
              {
                id: 'l1',
                name: '金針菇炒青江菜',
                desc: '',
                ingredients: ['金針菇 150g', '青江菜 350g', '油菜 200g', '高麗菜 450g', '醬油 3大匙'],
              },
            ],
          },
          {
            type: 'dinner',
            dishes: [
              {
                id: 'd1',
                name: '歐姆蛋配豆腐',
                desc: '',
                ingredients: ['雞蛋 5顆', '板豆腐 2.5塊'],
              },
            ],
          },
        ],
        tip: '',
      },
    ];

    const items = aggregateDishesToItems(days);

    const milk = items.find((i) => i.name === '鮮奶');
    expect(milk?.category).toBe('protein');
    expect(milk?.purchaseSuggestion).toBe('建議買 1 瓶家庭號（或 1L 裝 2 瓶）');
    expect(milk?.purchaseHint).toContain('100 ml');

    const eggs = items.find((i) => i.name === '雞蛋');
    expect(eggs?.quantitySummary).toBe('約 11 顆');
    expect(eggs?.category).toBe('protein');
    expect(eggs?.purchaseSuggestion).toBe('建議買 2 盒（或 1 盒 10 顆裝＋散買）');
    expect(eggs?.purchaseHint).toContain('1 顆');

    const smallEggs = aggregateDishesToItems([
      {
        dayIndex: 1,
        meals: [{ type: 'breakfast', dishes: [{ id: 'se', name: '蒸蛋', desc: '', ingredients: ['雞蛋 6顆'] }] }],
        tip: '',
      },
    ])[0];
    expect(smallEggs.purchaseSuggestion).toBe('建議買 1 盒（6–10 顆裝）');

    const tofu = items.find((i) => i.name === '板豆腐');
    expect(tofu?.category).toBe('protein');
    expect(tofu?.purchaseSuggestion).toBe('建議買 3 盒');

    const cabbage = items.find((i) => i.name === '高麗菜');
    expect(cabbage?.category).toBe('produce');
    expect(cabbage?.purchaseSuggestion).toBe('建議買 半顆');

    const bokChoy = items.find((i) => i.name === '青江菜');
    expect(bokChoy?.category).toBe('produce');
    expect(bokChoy?.purchaseSuggestion).toBe('建議買 2 把／袋（約 250g/袋）');

    const yuChoy = items.find((i) => i.name === '油菜');
    expect(yuChoy?.category).toBe('produce');
    expect(yuChoy?.isPantryStaple).toBe(false);

    const enoki = items.find((i) => i.name === '金針菇');
    expect(enoki?.category).toBe('mushroom');
    expect(enoki?.purchaseSuggestion).toBe('建議買 1 包／盒（約 200g/包）');

    const soySauce = items.find((i) => i.name === '醬油');
    expect(soySauce?.category).toBe('pantry');
    expect(soySauce?.isPantryStaple).toBe(true);
    expect(soySauce?.purchaseSuggestion).toBe('先確認家裡庫存，缺再買');

    const aisleGroups = groupItemsByAisle(items);
    expect(aisleGroups.map((g) => g.meta.id)).toEqual([
      'produce',
      'mushroom',
      'protein',
      'grain',
      'pantry',
    ]);
  });

  it('merges ingredient synonyms and converts mixed gram + unit totals', () => {
    const days: MenuDay[] = [
      {
        dayIndex: 1,
        meals: [
          {
            type: 'lunch',
            dishes: [
              {
                id: 'syn-1',
                name: '蔬菜炒豆干',
                desc: '',
                ingredients: ['紅蘿蔔 100g', '蕃茄 1顆', '豆乾 150g', '青花菜 150g', '高麗菜 300g'],
              },
              {
                id: 'syn-2',
                name: '蔬菜湯',
                desc: '',
                ingredients: ['胡蘿蔔 80g', '番茄 2顆', '豆干 100g', '花椰菜 150g', '高麗菜 半顆'],
              },
            ],
          },
        ],
        tip: '',
      },
    ];

    const items = aggregateDishesToItems(days);
    expect(items.find((i) => i.name === '紅蘿蔔')).toBeUndefined();
    expect(items.find((i) => i.name === '蕃茄')).toBeUndefined();
    expect(items.find((i) => i.name === '豆乾')).toBeUndefined();
    expect(items.find((i) => i.name === '青花菜')).toBeUndefined();

    expect(items.find((i) => i.name === '胡蘿蔔')?.quantitySummary).toBe('約 180 g');
    expect(items.find((i) => i.name === '番茄')?.quantitySummary).toBe('約 3 顆');
    expect(items.find((i) => i.name === '豆干')?.quantitySummary).toBe('約 250 g');
    expect(items.find((i) => i.name === '花椰菜')?.quantitySummary).toBe('約 300 g');

    const cabbage = items.find((i) => i.name === '高麗菜');
    expect(cabbage?.purchaseSuggestion).toBe('建議買 1 顆');
  });
});
