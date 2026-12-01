import type { z } from 'zod';
import type {
  BudgetLevelSchema,
  DietTypeSchema,
  DishRecipeSchema,
  DishSchema,
  MealSchema,
  MealTypeSchema,
  MenuDataSchema,
  MenuDaySchema,
  MenuSettingsSchema,
} from './schemas';

export type DietType = z.infer<typeof DietTypeSchema>;
export type MealType = z.infer<typeof MealTypeSchema>;
export type BudgetLevel = z.infer<typeof BudgetLevelSchema>;
export type DishRecipe = z.infer<typeof DishRecipeSchema>;
export type Dish = z.infer<typeof DishSchema>;
export type Meal = z.infer<typeof MealSchema>;
export type MenuDay = z.infer<typeof MenuDaySchema>;
export type MenuSettings = z.infer<typeof MenuSettingsSchema>;
export type MenuData = z.infer<typeof MenuDataSchema>;

export interface LocalMenuRecord {
  id: string;
  title: string;
  startDate: string;
  createdAt: string;
  updatedAt: string;
  data: MenuData;
}

export interface AiConfig {
  presetId: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  imageModel?: string;
}

export interface BoardPostSummary {
  id: string;
  nickname: string;
  title: string;
  description: string;
  diet_type: DietType;
  days: number;
  meals: MealType[];
  servings: number;
  tags: string[];
  prompt_public: boolean;
  like_count: number;
  report_count: number;
  created_at: string;
  updated_at: string;
  liked_by_me?: boolean;
}

export interface BoardPostDetail extends BoardPostSummary {
  prompt: string;
  content: MenuData;
}

export interface BoardComment {
  id: string;
  post_id: string;
  dish_id?: string | null;
  nickname: string;
  body: string;
  report_count: number;
  created_at: string;
}

export type FridgeScope = 'single_meal' | 'one_day' | 'three_days';
export type FridgeStrictMode = 'fridge_only' | 'allow_extra';

export interface FridgeMenuResult {
  usedIngredients: string[];
  extraIngredients: string[];
  menu: MenuData;
}
