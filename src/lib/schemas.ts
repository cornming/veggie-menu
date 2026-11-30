import { z } from 'zod';

export const DietTypeSchema = z.enum([
  'vegan',
  'ovo',
  'lacto',
  'ovo_lacto',
  'five_pungent',
]);

export const MealTypeSchema = z.enum([
  'breakfast',
  'lunch',
  'dinner',
  'snack',
]);

export const BudgetLevelSchema = z.enum(['budget', 'normal', 'generous']);

export const DishRecipeSchema = z.object({
  servings: z.number().int().min(1).max(50),
  timeMinutes: z.number().int().min(1).max(480),
  steps: z.array(z.string().min(1)).min(1),
});

export const DishSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  desc: z.string().max(300).default(''),
  ingredients: z.array(z.string().min(1)).default([]),
  note: z.string().max(500).optional(),
  recipe: DishRecipeSchema.optional(),
});

export const MealSchema = z.object({
  type: MealTypeSchema,
  dishes: z.array(DishSchema),
});

export const MenuDaySchema = z.object({
  dayIndex: z.number().int().min(1).max(31),
  date: z.string().optional(),
  meals: z.array(MealSchema),
  tip: z.string().default(''),
});

export const MenuSettingsSchema = z.object({
  dietType: DietTypeSchema,
  meals: z.array(MealTypeSchema).min(1),
  servings: z.number().int().min(1).max(20).default(2),
  avoid: z.array(z.string()).default([]),
  prompt: z.string().max(1000).default(''),
  timeLimit: z.number().int().min(0).max(180).default(0), // 0 = 不限
  budget: BudgetLevelSchema.default('normal'),
  goals: z.array(z.string()).default([]),
  dishesPerMeal: z.union([z.literal('auto'), z.number().int().min(1).max(5)]).default('auto'),
});

export const MenuDataSchema = z.object({
  version: z.literal(1).default(1),
  settings: MenuSettingsSchema,
  days: z.array(MenuDaySchema).min(1).max(31),
  summary: z.string().default(''),
});

// AI 回傳分批菜單時使用的 schema（不含 version 與整份 summary）
export const AiBatchResponseSchema = z.object({
  days: z.array(
    z.object({
      dayIndex: z.number().int().min(1),
      meals: z.array(
        z.object({
          type: MealTypeSchema,
          dishes: z.array(
            z.object({
              name: z.string().min(1),
              desc: z.string().default(''),
              ingredients: z.array(z.string().min(1)).default([]),
            }),
          ),
        }),
      ),
      tip: z.string().default(''),
    }),
  ),
});

export const AiSingleDishResponseSchema = z.object({
  name: z.string().min(1),
  desc: z.string().default(''),
  ingredients: z.array(z.string().min(1)).default([]),
});

export const AiRecipeResponseSchema = z.object({
  servings: z.number().int().min(1).max(50).optional(),
  timeMinutes: z.number().int().min(1).max(480),
  steps: z.array(z.string().min(1)).min(1),
});

export const AiFridgeResponseSchema = z.object({
  usedIngredients: z.array(z.string().min(1)).default([]),
  extraIngredients: z.array(z.string().min(1)).default([]),
  days: z
    .array(
      z.object({
        dayIndex: z.number().int().min(1),
        meals: z.array(
          z.object({
            type: MealTypeSchema,
            dishes: z.array(
              z.object({
                name: z.string().min(1),
                desc: z.string().default(''),
                ingredients: z.array(z.string().min(1)).default([]),
                recipe: AiRecipeResponseSchema.optional(),
              }),
            ),
          }),
        ),
        tip: z.string().default(''),
      }),
    )
    .min(1),
  summary: z.string().default(''),
});

export const AiFridgeVisionResponseSchema = z.object({
  ingredients: z.array(z.string().min(1)).default([]),
  note: z.string().default(''),
});
