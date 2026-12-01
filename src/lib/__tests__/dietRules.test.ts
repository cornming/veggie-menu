import { describe, expect, it } from 'vitest';
import { checkDishViolations, checkTipViolations } from '../dietRules';

describe('checkDishViolations', () => {
  it('flags egg, dairy, five-pungent, and alcohol for vegan', () => {
    const violations = checkDishViolations(
      {
        name: '蒜香奶油煎蛋炒飯',
        desc: '加少許米酒提味',
        ingredients: ['白飯', '雞蛋', '奶油', '蒜頭', '米酒'],
      },
      'vegan',
    );
    const categories = violations.map((v) => v.category);
    expect(categories).toContain('蛋類');
    expect(categories).toContain('奶類');
    expect(categories).toContain('五辛');
    expect(categories).toContain('酒類調味');
  });

  it('allows eggs for ovo vegetarian but blocks dairy, five-pungent, and alcohol', () => {
    const violations = checkDishViolations(
      {
        name: '番茄炒蛋',
        desc: '家常蛋素料理',
        ingredients: ['牛番茄', '雞蛋', '醬油'],
      },
      'ovo',
    );
    expect(violations).toHaveLength(0);

    const dairyViol = checkDishViolations(
      {
        name: '起司歐姆蛋',
        desc: '濃郁牽絲',
        ingredients: ['雞蛋', '起司', '青蔥'],
      },
      'ovo',
    );
    const cats = dairyViol.map((v) => v.category);
    expect(cats).toContain('奶類');
    expect(cats).toContain('五辛');
    expect(cats).not.toContain('蛋類');
  });

  it('allows dairy for lacto vegetarian and ignores plant-based milk terms', () => {
    const okDish = checkDishViolations(
      {
        name: '豆奶南瓜濃湯',
        desc: '使用純素植物奶與奶白菜',
        ingredients: ['南瓜', '豆奶', '奶白菜', '杏鮑菇'],
      },
      'vegan',
    );
    expect(okDish).toHaveLength(0);

    const dairyDish = checkDishViolations(
      {
        name: '牛奶燉菜',
        desc: '搭配起司',
        ingredients: ['牛奶', '花椰菜', '起司'],
      },
      'lacto',
    );
    expect(dairyDish).toHaveLength(0);
  });

  it('allows five-pungent and alcohol for five_pungent, but blocks egg and dairy', () => {
    const okDish = checkDishViolations(
      {
        name: '蒜炒空心菜',
        desc: '嗆一點米酒',
        ingredients: ['空心菜', '蒜末', '米酒'],
      },
      'five_pungent',
    );
    expect(okDish).toHaveLength(0);

    const badDish = checkDishViolations(
      {
        name: '洋蔥炒蛋',
        desc: '',
        ingredients: ['洋蔥', '雞蛋'],
      },
      'five_pungent',
    );
    const categories = badDish.map((v) => v.category);
    expect(categories).toContain('蛋類');
    expect(categories.every((c) => c === '蛋類')).toBe(true);
  });

  it('flags custom avoid ingredients and ignores vegan mock-meat words', () => {
    const okMock = checkDishViolations(
      {
        name: '素蠔油香菇燴杏鮑菇',
        desc: '高蛋白質料理，含素肉燥',
        ingredients: ['杏鮑菇', '香菇', '素蠔油', '素肉燥'],
      },
      'vegan',
    );
    expect(okMock).toHaveLength(0);

    const avoidHit = checkDishViolations(
      {
        name: '麻醬花生拌麵',
        desc: '香濃開胃',
        ingredients: ['麵條', '花生醬', '小黃瓜'],
      },
      'vegan',
      ['花生'],
    );
    expect(avoidHit.map((v) => v.category)).toContain('忌口／過敏');
  });

  it('blocks honey for vegan, checks recipe steps, and flags non-compliant day tips', () => {
    const honeyHit = checkDishViolations(
      {
        name: '柚子紅茶',
        desc: '加入少許蜂蜜提甜',
        ingredients: ['紅茶', '柚子醬'],
      },
      'vegan',
    );
    expect(honeyHit.map((v) => v.category)).toContain('蜂蜜製品');

    const stepHit = checkDishViolations(
      {
        name: '紅燒豆腐',
        desc: '下飯家常菜',
        ingredients: ['板豆腐', '醬油'],
        recipe: {
          servings: 2,
          timeMinutes: 15,
          steps: ['爆香蒜末後下豆腐', '淋入一大匙米酒熗鍋'],
        },
      },
      'vegan',
    );
    const stepCategories = stepHit.map((v) => v.category);
    expect(stepCategories).toContain('五辛');
    expect(stepCategories).toContain('酒類調味');

    const tipHit = checkTipViolations('今天蛋白質偏少，可以加一顆水煮蛋補充。', 'vegan');
    expect(tipHit.map((v) => v.category)).toContain('蛋類');
  });
});
