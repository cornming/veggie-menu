import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateFridgeMenu, recognizeFridgeIngredients } from '../aiClient';
import { AiFridgeResponseSchema, AiFridgeVisionResponseSchema } from '../schemas';

describe('fridge menu planner', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates AiFridgeResponseSchema with and without dish recipes', () => {
    const withRecipe = AiFridgeResponseSchema.safeParse({
      usedIngredients: ['高麗菜', '板豆腐'],
      extraIngredients: ['醬油', '鹽'],
      days: [
        {
          dayIndex: 1,
          meals: [
            {
              type: 'dinner',
              dishes: [
                {
                  name: '家常白菜豆腐煲',
                  desc: '暖胃下飯',
                  ingredients: ['高麗菜 300g', '板豆腐 1塊'],
                  recipe: {
                    servings: 2,
                    timeMinutes: 15,
                    steps: ['豆腐切塊煎至微黃', '加入高麗菜與醬油燜煮 5 分鐘'],
                  },
                },
              ],
            },
          ],
          tip: '可搭配一份當季水果幫助鐵質吸收。',
        },
      ],
      summary: '善用現有豆腐與蔬菜，均衡省時。',
    });
    expect(withRecipe.success).toBe(true);

    const withoutRecipe = AiFridgeResponseSchema.safeParse({
      days: [
        {
          dayIndex: 1,
          meals: [
            {
              type: 'lunch',
              dishes: [
                {
                  name: '香菇炒高麗菜',
                  desc: '清脆爽口',
                  ingredients: ['高麗菜 200g', '香菇 3朵'],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(withoutRecipe.success).toBe(true);
  });

  it('calls AI and retries once if first JSON parse fails in generateFridgeMenu', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: 'not valid json' } }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  usedIngredients: ['板豆腐', '高麗菜'],
                  extraIngredients: ['鹽'],
                  days: [
                    {
                      dayIndex: 1,
                      meals: [
                        {
                          type: 'dinner',
                          dishes: [
                            {
                              name: '金黃煎豆腐佐高麗菜',
                              desc: '外酥內嫩',
                              ingredients: ['板豆腐 1塊', '高麗菜 200g'],
                              recipe: {
                                servings: 2,
                                timeMinutes: 15,
                                steps: ['切塊', '下鍋煎香'],
                              },
                            },
                          ],
                        },
                      ],
                      tip: '可補一把堅果增加好油脂。',
                    },
                  ],
                  summary: '清冰箱完成！',
                }),
              },
            },
          ],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const result = await generateFridgeMenu(
      {
        presetId: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4o-mini',
      },
      {
        ingredients: ['板豆腐', '高麗菜'],
        dietType: 'vegan',
        scope: 'single_meal',
        mealType: 'dinner',
        servings: 2,
        timeLimit: 30,
        strictMode: 'fridge_only',
        prompt: '',
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.usedIngredients).toEqual(['板豆腐', '高麗菜']);
    expect(result.menu.days[0].meals[0].dishes[0].recipe?.steps).toEqual(['切塊', '下鍋煎香']);
  });

  it('validates AiFridgeVisionResponseSchema and sends multimodal image_url payload', async () => {
    const schemaCheck = AiFridgeVisionResponseSchema.safeParse({
      ingredients: ['高麗菜 半顆', '雞蛋 6顆'],
      note: '右下角保鮮盒較暗建議自行確認',
    });
    expect(schemaCheck.success).toBe(true);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                ingredients: ['高麗菜 半顆', '板豆腐 1盒', '高麗菜 半顆'],
                note: '蔬菜皆很新鮮',
              }),
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await recognizeFridgeIngredients(
      {
        presetId: 'azure',
        baseUrl: 'https://demo.openai.azure.com/openai/v1',
        apiKey: 'secret-key',
        model: 'gpt-4.1',
      },
      ['data:image/jpeg;base64,ZmFrZQ=='],
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: unknown }>;
    };
    const userContent = body.messages[1].content as Array<{
      type: string;
      image_url?: { url: string };
    }>;
    expect(userContent[1]).toEqual({
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,ZmFrZQ==', detail: 'auto' },
    });
    expect(result.ingredients).toEqual(['高麗菜 半顆', '板豆腐 1盒']);
    expect(result.note).toBe('蔬菜皆很新鮮');
  });
});
