import { describe, expect, it } from 'vitest';
import { MenuDataSchema, AiBatchResponseSchema } from '../schemas';

describe('schemas', () => {
  it('validates a complete MenuData object', () => {
    const sample = {
      version: 1,
      settings: {
        dietType: 'ovo_lacto',
        meals: ['breakfast', 'lunch', 'dinner'],
        servings: 2,
        avoid: ['花生'],
        prompt: '多吃深色蔬菜',
        timeLimit: 30,
        budget: 'normal',
        goals: ['high_protein'],
        dishesPerMeal: 'auto',
      },
      days: [
        {
          dayIndex: 1,
          date: '2026-12-01',
          meals: [
            {
              type: 'breakfast',
              dishes: [
                {
                  id: 'd-1',
                  name: '燕麥豆漿粥',
                  desc: '溫潤高纖早餐',
                  ingredients: ['燕麥片', '無糖豆漿', '黑芝麻'],
                },
              ],
            },
          ],
          tip: '可搭配一顆水煮蛋補充優質蛋白。',
        },
      ],
      summary: '整體營養均衡。',
    };

    const parsed = MenuDataSchema.parse(sample);
    expect(parsed.days[0].meals[0].dishes[0].name).toBe('燕麥豆漿粥');
  });

  it('rejects invalid dietType', () => {
    const result = AiBatchResponseSchema.safeParse({
      days: [
        {
          dayIndex: 1,
          meals: [
            {
              type: 'invalid_meal',
              dishes: [],
            },
          ],
          tip: '',
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
