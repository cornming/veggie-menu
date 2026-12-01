import { DEFAULT_AI_CONFIG } from './aiClient';
import { MenuDataSchema } from './schemas';
import type {
  AiConfig,
  BudgetLevel,
  DietType,
  FridgeScope,
  FridgeStrictMode,
  LocalMenuRecord,
  MealType,
  MenuData,
} from './types';

const KEYS = {
  menus: 'vm_menus_v1',
  activeMenuId: 'vm_active_menu_id_v1',
  aiConfig: 'vm_ai_config_v1',
  deviceId: 'vm_device_id_v1',
  postPasswords: 'vm_post_passwords_v1',
  commentTokens: 'vm_comment_tokens_v1',
  theme: 'vm_theme_v1',
  shoppingChecked: 'vm_shopping_checked_v1',
  shoppingPrices: 'vm_shopping_prices_v1',
  lastMenuSettings: 'vm_last_menu_settings_v1',
  fridgeDraft: 'vm_fridge_draft_v1',
  nickname: 'vm_nickname_v1',
};

export interface FridgeDraft {
  ingredients: string[];
  dietType: DietType;
  scope: FridgeScope;
  mealType: MealType;
  servings: number;
  timeLimit: number;
  strictMode: FridgeStrictMode;
  avoidText?: string;
  prompt: string;
}

export function getLocalTodayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface MenuFormDraft {
  rangePreset: '1' | '7' | '30' | 'custom';
  customDays: number;
  dietType: DietType;
  meals: MealType[];
  dishesPerMeal: 'auto' | number;
  servings: number;
  avoidText: string;
  timeLimit: number;
  budget: BudgetLevel;
  goals: string[];
  aiMode: 'auto' | 'prompt';
  prompt: string;
}

function generateRandomId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getDeviceId(): string {
  let id = localStorage.getItem(KEYS.deviceId);
  if (!id) {
    id = generateRandomId('dev');
    localStorage.setItem(KEYS.deviceId, id);
  }
  return id;
}

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(KEYS.aiConfig);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    return {
      ...DEFAULT_AI_CONFIG,
      ...parsed,
      imageModel: typeof parsed.imageModel === 'string' ? parsed.imageModel : '',
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiConfig(config: AiConfig): void {
  localStorage.setItem(KEYS.aiConfig, JSON.stringify(config));
}

export function loadMenus(): LocalMenuRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.menus);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMenus(menus: LocalMenuRecord[]): void {
  localStorage.setItem(KEYS.menus, JSON.stringify(menus));
}

export function getActiveMenuId(): string | null {
  return localStorage.getItem(KEYS.activeMenuId);
}

export function setActiveMenuId(id: string | null): void {
  if (id) {
    localStorage.setItem(KEYS.activeMenuId, id);
  } else {
    localStorage.removeItem(KEYS.activeMenuId);
  }
}

export function addDatesToMenu(data: MenuData, startDate: string): MenuData {
  const base = new Date(`${startDate}T00:00:00`);
  const validBase = !Number.isNaN(base.getTime());
  return {
    ...data,
    days: data.days.map((day, idx) => {
      const dayNumber = day.dayIndex || idx + 1;
      let dateStr = day.date;
      if (validBase) {
        const d = new Date(base);
        d.setDate(d.getDate() + (dayNumber - 1));
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        dateStr = `${y}-${m}-${dd}`;
      }
      return {
        ...day,
        dayIndex: dayNumber,
        date: dateStr,
      };
    }),
  };
}

export function createLocalMenuRecord(
  title: string,
  startDate: string,
  data: MenuData,
): LocalMenuRecord {
  const now = new Date().toISOString();
  return {
    id: generateRandomId('menu'),
    title: title.trim() || '我的素食菜單',
    startDate,
    createdAt: now,
    updatedAt: now,
    data: addDatesToMenu(data, startDate),
  };
}

export function exportMenuAsJson(record: LocalMenuRecord): void {
  const payload = {
    title: record.title,
    startDate: record.startDate,
    menu: record.data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${record.title.replace(/[^\w\u4e00-\u9fff-]+/g, '_') || 'veggie-menu'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedMenuJson(jsonText: string): {
  title: string;
  startDate: string;
  data: MenuData;
} {
  const raw = JSON.parse(jsonText) as Record<string, unknown>;
  const today = getLocalTodayIso();

  if (raw && typeof raw === 'object' && 'menu' in raw) {
    const validated = MenuDataSchema.parse(raw.menu);
    return {
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '匯入的素食菜單',
      startDate: typeof raw.startDate === 'string' && raw.startDate ? raw.startDate : today,
      data: validated,
    };
  }

  const validated = MenuDataSchema.parse(raw);
  return {
    title: '匯入的素食菜單',
    startDate: validated.days[0]?.date || today,
    data: validated,
  };
}

export function savePostManagePassword(postId: string, password: string): void {
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.postPasswords) || '{}');
    map[postId] = password;
    localStorage.setItem(KEYS.postPasswords, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getPostManagePassword(postId: string): string {
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.postPasswords) || '{}');
    return typeof map[postId] === 'string' ? map[postId] : '';
  } catch {
    return '';
  }
}

export function saveCommentDeleteToken(commentId: string, token: string): void {
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.commentTokens) || '{}');
    map[commentId] = token;
    localStorage.setItem(KEYS.commentTokens, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getCommentDeleteToken(commentId: string): string {
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.commentTokens) || '{}');
    return typeof map[commentId] === 'string' ? map[commentId] : '';
  } catch {
    return '';
  }
}

export function loadTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(KEYS.theme);
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(KEYS.theme, theme);
}

export function loadShoppingChecked(menuId: string): Record<string, boolean> {
  try {
    const all = JSON.parse(localStorage.getItem(KEYS.shoppingChecked) || '{}');
    return all[menuId] && typeof all[menuId] === 'object' ? all[menuId] : {};
  } catch {
    return {};
  }
}

export function saveShoppingChecked(menuId: string, checked: Record<string, boolean>): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEYS.shoppingChecked) || '{}');
    all[menuId] = checked;
    localStorage.setItem(KEYS.shoppingChecked, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function loadShoppingPrices(menuId: string): Record<string, string> {
  try {
    const all = JSON.parse(localStorage.getItem(KEYS.shoppingPrices) || '{}');
    return all[menuId] && typeof all[menuId] === 'object' ? all[menuId] : {};
  } catch {
    return {};
  }
}

export function saveShoppingPrices(menuId: string, prices: Record<string, string>): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEYS.shoppingPrices) || '{}');
    all[menuId] = prices;
    localStorage.setItem(KEYS.shoppingPrices, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function removeShoppingDataForMenu(menuId: string): void {
  try {
    const checkedAll = JSON.parse(localStorage.getItem(KEYS.shoppingChecked) || '{}');
    if (checkedAll && typeof checkedAll === 'object' && menuId in checkedAll) {
      delete checkedAll[menuId];
      localStorage.setItem(KEYS.shoppingChecked, JSON.stringify(checkedAll));
    }
  } catch {
    // ignore
  }
  try {
    const pricesAll = JSON.parse(localStorage.getItem(KEYS.shoppingPrices) || '{}');
    if (pricesAll && typeof pricesAll === 'object' && menuId in pricesAll) {
      delete pricesAll[menuId];
      localStorage.setItem(KEYS.shoppingPrices, JSON.stringify(pricesAll));
    }
  } catch {
    // ignore
  }
}

export function loadLastMenuFormDraft(): Partial<MenuFormDraft> | null {
  try {
    const raw = localStorage.getItem(KEYS.lastMenuSettings);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<MenuFormDraft>) : null;
  } catch {
    return null;
  }
}

export function saveLastMenuFormDraft(draft: MenuFormDraft): void {
  try {
    localStorage.setItem(KEYS.lastMenuSettings, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function clearLastMenuFormDraft(): void {
  try {
    localStorage.removeItem(KEYS.lastMenuSettings);
  } catch {
    // ignore
  }
}

export function loadFridgeDraft(): Partial<FridgeDraft> | null {
  try {
    const raw = localStorage.getItem(KEYS.fridgeDraft);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<FridgeDraft>) : null;
  } catch {
    return null;
  }
}

export function saveFridgeDraft(draft: FridgeDraft): void {
  try {
    localStorage.setItem(KEYS.fridgeDraft, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function clearFridgeDraft(): void {
  try {
    localStorage.removeItem(KEYS.fridgeDraft);
  } catch {
    // ignore
  }
}

export function loadSavedNickname(): string {
  try {
    return localStorage.getItem(KEYS.nickname) || '';
  } catch {
    return '';
  }
}

export function saveNickname(nickname: string): void {
  const trimmed = nickname.trim();
  if (!trimmed) return;
  try {
    localStorage.setItem(KEYS.nickname, trimmed);
  } catch {
    // ignore
  }
}
