import type { MenuDay } from './types';

export interface ParsedIngredient {
  name: string;
  amount: number | null;
  unit: string;
}

export type ShoppingCategoryId =
  | 'produce'
  | 'mushroom'
  | 'protein'
  | 'grain'
  | 'other'
  | 'pantry';

export interface ShoppingCategoryMeta {
  id: ShoppingCategoryId;
  label: string;
  isPantry?: boolean;
}

export const SHOPPING_CATEGORIES: ShoppingCategoryMeta[] = [
  { id: 'produce', label: '生鮮蔬果' },
  { id: 'mushroom', label: '菇類／根莖瓜果' },
  { id: 'protein', label: '豆蛋奶／冷藏' },
  { id: 'grain', label: '主食／乾貨堅果' },
  { id: 'other', label: '其他食材' },
  { id: 'pantry', label: '常備調味（家裡先確認，缺再買）', isPantry: true },
];

export interface ShoppingItem {
  name: string;
  count: number;
  quantitySummary: string;
  purchaseSuggestion: string;
  purchaseHint?: string;
  category: ShoppingCategoryId;
  isPantryStaple: boolean;
  dishes: string[];
}

export interface WeeklyShoppingGroup {
  weekNumber: number;
  dayRangeLabel: string;
  items: ShoppingItem[];
}

export interface DailyShoppingGroup {
  dayIndex: number;
  date?: string;
  label: string;
  items: ShoppingItem[];
}

const UNIT_PATTERN =
  '(?:kg|ml|g|l|公克|公斤|公升|毫升|台斤|半斤|克|斤|兩|顆|粒|條|根|片|塊|盒|包|袋|罐|瓶|朵|把|束|匙|大匙|小匙|茶匙|湯匙|杯|碗|株|棵|瓣|段|份)';

const TRAILING_QTY_RE = new RegExp(
  `^(.*?)[\\s:：]*(半|\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*(${UNIT_PATTERN})?$`,
  'i',
);

const LEADING_QTY_RE = new RegExp(
  `^(半|\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*(${UNIT_PATTERN})\\s*(.+)$`,
  'i',
);

function parseNumberToken(token: string): number | null {
  if (token === '半') return 0.5;
  if (token.includes('/')) {
    const [a, b] = token.split('/').map(Number);
    if (Number.isFinite(a) && Number.isFinite(b) && b > 0) {
      return a / b;
    }
    return null;
  }
  const n = Number(token);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeUnit(rawUnit: string): string {
  const lower = rawUnit.trim().toLowerCase();
  if (lower === '公克' || lower === '克' || lower === 'g') return 'g';
  if (lower === '公斤' || lower === 'kg') return 'kg';
  if (lower === '毫升' || lower === 'ml') return 'ml';
  if (lower === '公升' || lower === 'l') return 'L';
  return rawUnit.trim();
}

function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function parseIngredientWithQuantity(raw: string): ParsedIngredient {
  const cleaned = raw
    .trim()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { name: '', amount: null, unit: '' };
  }

  const trailing = cleaned.match(TRAILING_QTY_RE);
  if (trailing && trailing[1].trim()) {
    const amount = parseNumberToken(trailing[2]);
    const unit = trailing[3] ? normalizeUnit(trailing[3]) : '';
    if (amount !== null && unit) {
      return {
        name: trailing[1].trim(),
        amount,
        unit,
      };
    }
  }

  const leading = cleaned.match(LEADING_QTY_RE);
  if (leading && leading[3].trim()) {
    const amount = parseNumberToken(leading[1]);
    const unit = normalizeUnit(leading[2]);
    if (amount !== null && unit) {
      return {
        name: leading[3].trim(),
        amount,
        unit,
      };
    }
  }

  return {
    name: cleaned,
    amount: null,
    unit: '',
  };
}

const INGREDIENT_SYNONYMS: Record<string, string> = {
  紅蘿蔔: '胡蘿蔔',
  蕃茄: '番茄',
  豆乾: '豆干',
  豆腐干: '豆干',
  青花菜: '花椰菜',
  綠花椰: '花椰菜',
  綠花椰菜: '花椰菜',
  包心菜: '高麗菜',
  番薯: '地瓜',
  牛乳: '鮮奶',
};

export function canonicalizeIngredientName(rawName: string): string {
  const compact = rawName.replace(/\s+/g, '');
  return INGREDIENT_SYNONYMS[compact] ?? compact;
}

export function normalizeIngredientName(raw: string): string {
  return canonicalizeIngredientName(parseIngredientWithQuantity(raw).name);
}

function normalizeUnitTotals(unitTotals: Map<string, number>): Map<string, number> {
  const normalizedTotals = new Map<string, number>();

  for (const [unit, total] of unitTotals.entries()) {
    if (unit === 'kg') {
      normalizedTotals.set('g', (normalizedTotals.get('g') ?? 0) + total * 1000);
    } else if (unit === 'L') {
      normalizedTotals.set('ml', (normalizedTotals.get('ml') ?? 0) + total * 1000);
    } else {
      normalizedTotals.set(unit, (normalizedTotals.get(unit) ?? 0) + total);
    }
  }
  return normalizedTotals;
}

function formatQuantitySummary(
  normalizedTotals: Map<string, number>,
  unmeasuredCount: number,
  totalDishes: number,
): string {
  const parts: string[] = [];
  for (const [unit, total] of normalizedTotals.entries()) {
    if (unit === 'g' && total >= 1000) {
      parts.push(`${formatNumber(total / 1000)} kg`);
    } else if (unit === 'ml' && total >= 1000) {
      parts.push(`${formatNumber(total / 1000)} L`);
    } else {
      parts.push(`${formatNumber(total)} ${unit}`);
    }
  }

  if (parts.length === 0) {
    return `約 ${totalDishes} 份`;
  }
  if (unmeasuredCount > 0) {
    parts.push(`另有 ${unmeasuredCount} 份未標數量`);
  }
  return `約 ${parts.join(' ＋ ')}`;
}

const PANTRY_NAME_RE =
  /(醬油|素蠔油|蠔油|烏醋|白醋|米醋|果醋|陳醋|醋|味醂|味霖|味噌|豆腐乳|豆瓣醬|沙茶醬|芝麻醬|番茄醬|辣椒醬|甜辣醬|辣豆瓣|咖哩塊|咖哩粉|油膏|香油|麻油|橄欖油|苦茶油|玄米油|酪梨油|椰子油|沙拉油|食用油|植物油|葵花油|辣油|紅油|油蔥|食鹽|海鹽|玫瑰鹽|岩鹽|椒鹽|^鹽$|冰糖|黑糖|紅糖|二砂|白糖|砂糖|糖粉|^糖$|蜂蜜|楓糖|白胡椒|黑胡椒|胡椒|花椒|八角|肉桂|五香|七味|月桂葉|孜然|義式香料|香料|太白粉|地瓜粉|玉米粉|番薯粉|樹薯粉|麵粉|中筋|高筋|低筋|小蘇打|泡打粉|酵母|芝麻|素高湯粉|香菇精|昆布粉|高湯塊|辣椒粉)/;

const SPOON_UNIT_RE = /^(?:匙|大匙|小匙|茶匙|湯匙)$/;
const NON_PANTRY_STAPLE_RE = /(牛奶|鮮奶|牛乳|豆漿|豆奶|燕麥奶|杏仁奶|植物奶|優格|燕麥|地瓜|馬鈴薯|豆腐)/;

const PROTEIN_NAME_RE =
  /(鮮奶|牛奶|牛乳|豆漿|豆奶|燕麥奶|杏仁奶|植物奶|椰奶|優格|優酪|起司|起士|乳酪|奶油|雞蛋|鴨蛋|皮蛋|鹹蛋|蛋(?!餅|糕|黃醬)|板豆腐|嫩豆腐|雞蛋豆腐|凍豆腐|百頁豆腐|臭豆腐|豆腐|豆干|豆乾|豆包|豆皮|腐竹|干絲|豆腸|麵腸|麵輪|烤麩|素肉|素雞|素鴨|素火腿|素魚|素丸|素燥|天貝|毛豆|黃豆(?!芽)|黑豆|鷹嘴豆|納豆|植物肉|未來肉)/;

const MUSHROOM_ROOT_RE =
  /(金針菇|鴻喜菇|雪白菇|秀珍菇|杏鮑菇|鮮香菇|香菇|洋菇|舞菇|松茸|猴頭菇|菇|黑木耳|白木耳|木耳|銀耳|雪耳|紅蘿蔔|胡蘿蔔|白蘿蔔|菜頭|蘿蔔|馬鈴薯|地瓜|番薯|芋頭|山藥|蓮藕|竹筍|綠竹筍|筍|洋蔥|薑|嫩薑|老薑|蒜頭|大蒜|蒜|紅蔥頭|南瓜|冬瓜|絲瓜|苦瓜|大黃瓜|小黃瓜|黃瓜|櫛瓜|瓠瓜|佛手瓜|茄子|牛番茄|聖女番茄|番茄|蕃茄|甜椒|青椒|紅椒|黃椒|彩椒|青龍椒|辣椒|秋葵|四季豆|敏豆|長豆|豇豆|豌豆|甜豆|玉米筍|玉米|荸薺|牛蒡|菱角|蘆筍)/;

const PRODUCE_NAME_RE =
  /(高麗菜|大白菜|小白菜|白菜|包心菜|青江菜|空心菜|地瓜葉|菠菜|A菜|大陸妹|萵苣|美生菜|蘿蔓|芥蘭|芥藍|油菜|莧菜|皇宮菜|龍鬚菜|過貓|山蘇|水蓮|茼蒿|芹菜|香菜|九層塔|羅勒|薄荷|青蔥|蔥|韭菜|韭黃|花椰菜|青花菜|白花椰|羽衣甘藍|青菜|時蔬|青椒|豆芽|綠豆芽|黃豆芽|芽菜|苜蓿芽|蘋果|香蕉|芭樂|木瓜|橘子|柳丁|檸檬|百香果|鳳梨|奇異果|藍莓|草莓|葡萄|梨|桃|棗|酪梨|芒果|火龍果|西瓜|水果|生菜)/;

const GRAIN_NUTS_RE =
  /(白米|糙米|紫米|胚芽米|糯米|小米|藜麥|燕麥|麥片|蕎麥|薏仁|紅豆|綠豆|花豆|蓮子|芡實|麵條|麵線|意麵|拉麵|烏龍麵|油麵|冬粉|粉絲|米粉|河粉|粄條|義大利麵|通心粉|麵|吐司|麵包|饅頭|水餃皮|餛飩皮|蛋餅皮|春捲皮|潤餅皮|海苔|紫菜|昆布|海帶|紅棗|枸杞|核桃|杏仁|腰果|松子|南瓜子|葵花子|開心果|夏威夷豆|花生|堅果|米)/;

export function classifyShoppingCategory(
  name: string,
  unitTotals: Map<string, number>,
): ShoppingCategoryId {
  if (PANTRY_NAME_RE.test(name)) {
    return 'pantry';
  }
  if (unitTotals.size > 0 && !NON_PANTRY_STAPLE_RE.test(name)) {
    const units = Array.from(unitTotals.keys());
    if (units.every((u) => SPOON_UNIT_RE.test(u))) {
      return 'pantry';
    }
  }
  if (PROTEIN_NAME_RE.test(name) && !/(奶油白菜|海帶芽)/.test(name)) {
    return 'protein';
  }
  if (MUSHROOM_ROOT_RE.test(name)) {
    return 'mushroom';
  }
  if (PRODUCE_NAME_RE.test(name)) {
    return 'produce';
  }
  if (GRAIN_NUTS_RE.test(name)) {
    return 'grain';
  }
  return 'other';
}

const LIQUID_CARTON_RE = /(鮮奶|牛奶|牛乳|豆漿|豆奶|燕麥奶|杏仁奶|植物奶|椰奶)/;
const EGG_NAME_RE = /(?:雞蛋|鴨蛋|蛋)$/;
const HALF_SELLABLE_PRODUCE_RE = /(高麗菜|大白菜|南瓜|冬瓜)/;
const LEAFY_GREENS_RE =
  /(青江菜|空心菜|地瓜葉|菠菜|小白菜|A菜|大陸妹|芥蘭|芥藍|油菜|莧菜|皇宮菜|龍鬚菜|過貓|山蘇|水蓮|茼蒿|芹菜|韭菜|青蔥|青菜)/;
const PACKAGED_MUSHROOM_RE =
  /(金針菇|鴻喜菇|雪白菇|秀珍菇|鮮香菇|香菇|洋菇|舞菇|杏鮑菇|黑木耳|木耳)/;
const INDIVISIBLE_UNITS = new Set([
  '盒',
  '包',
  '袋',
  '罐',
  '瓶',
  '顆',
  '粒',
  '條',
  '根',
  '塊',
  '把',
  '束',
  '株',
  '棵',
]);

function formatHalfStepCount(val: number, unit: string): string {
  const halfSteps = Math.ceil(val * 2);
  if (halfSteps <= 1) return `半${unit}`;
  if (halfSteps % 2 === 0) return `${halfSteps / 2} ${unit}`;
  const whole = Math.floor(halfSteps / 2);
  return `${whole} ${unit}半`;
}

function computeSingleUnitRecommendation(
  name: string,
  unit: string,
  total: number,
  quantitySummary: string,
): { purchaseSuggestion: string; purchaseHint?: string } {
  // 1. 液態乳品／植物奶（常見 400–500ml 小瓶、930ml–1L、1.85L 家庭號）
  if (LIQUID_CARTON_RE.test(name) && unit === 'ml') {
    if (total <= 450) {
      return { purchaseSuggestion: '建議買 1 瓶小瓶（約 400–500ml）' };
    }
    if (total <= 1000) {
      return { purchaseSuggestion: '建議買 1 瓶（約 930ml–1L）' };
    }
    if (total <= 1250) {
      return {
        purchaseSuggestion: '建議買 1 瓶家庭號（或 1L 裝 2 瓶）',
        purchaseHint: `只比 1L 裝多約 ${Math.round(total - 1000)} ml，也可買 1 瓶並略微調整食譜`,
      };
    }
    if (total <= 1850) {
      return { purchaseSuggestion: '建議買 1 瓶家庭號（約 1.85L）或 1L 裝 2 瓶' };
    }
    const family = Math.ceil(total / 1850);
    const liters = Math.ceil(total / 1000);
    const rem = total % 1000;
    return {
      purchaseSuggestion: `建議買 ${family} 瓶家庭號（或 1L 裝 ${liters} 瓶）`,
      purchaseHint:
        rem > 0 && rem <= 200
          ? `略超出整公升約 ${Math.round(rem)} ml，可視冰箱空間少拿 1 瓶`
          : undefined,
    };
  }

  // 2. 雞蛋／鴨蛋（常見 6 顆／10 顆盒裝）
  if (
    EGG_NAME_RE.test(name) &&
    !/(蛋餅|豆腐|茄子|蛋糕|蛋白粉)/.test(name) &&
    (unit === '顆' || unit === '粒')
  ) {
    if (total <= 6) {
      return { purchaseSuggestion: '建議買 1 盒（6–10 顆裝）' };
    }
    if (total <= 10) {
      return { purchaseSuggestion: '建議買 1 盒（10 顆裝）' };
    }
    if (total <= 12) {
      return {
        purchaseSuggestion: '建議買 2 盒（或 1 盒 10 顆裝＋散買）',
        purchaseHint: `只比 1 盒（10 顆裝）多 ${formatNumber(total - 10)} 顆，可補散蛋或略調菜色`,
      };
    }
    const boxes = Math.ceil(total / 10);
    const rem = total % 10;
    return {
      purchaseSuggestion: `建議買 ${boxes} 盒（10 顆裝）`,
      purchaseHint:
        rem > 0 && rem <= 2
          ? `只多出約 ${formatNumber(rem)} 顆，也可少買 1 盒再略調菜色`
          : undefined,
    };
  }

  // 3. 豆腐類（盒裝約 300g）
  if (/豆腐/.test(name) && !/豆腐乳/.test(name)) {
    if (unit === '塊' || unit === '盒') {
      const boxes = Math.ceil(total);
      const frac = total - Math.floor(total);
      return {
        purchaseSuggestion: `建議買 ${boxes} 盒`,
        purchaseHint:
          total > 1 && frac > 0 && frac <= 0.25
            ? `只比 ${Math.floor(total)} 盒多一點，也可買 ${Math.floor(total)} 盒略調份量`
            : undefined,
      };
    }
    if (unit === 'g') {
      const boxes = Math.ceil(total / 300);
      const rem = total % 300;
      return {
        purchaseSuggestion: `建議買 ${boxes} 盒（約 300g/盒）`,
        purchaseHint:
          total > 300 && rem > 0 && rem <= 60
            ? `只比 ${boxes - 1} 盒多約 ${Math.round(rem)} g，也可買 ${boxes - 1} 盒`
            : undefined,
      };
    }
  }

  // 4. 豆干（包裝約 250g/包）
  if (/(豆干|豆乾)/.test(name) && unit === 'g') {
    const packs = Math.ceil(total / 250);
    return { purchaseSuggestion: `建議買 ${packs} 包（約 250g/包）` };
  }

  // 5. 可買半顆的大型蔬果（高麗菜、大白菜、南瓜、冬瓜）
  if (HALF_SELLABLE_PRODUCE_RE.test(name)) {
    if (unit === 'g') {
      const unitG = /南瓜/.test(name) ? 900 : 1000;
      const halfG = unitG / 2;
      if (total <= halfG * 1.1) {
        return { purchaseSuggestion: '建議買 半顆' };
      }
      if (total <= unitG * 1.1) {
        return {
          purchaseSuggestion: '建議買 1 顆',
          purchaseHint:
            total <= halfG * 1.3 ? '略超過半顆，挑較大的半顆通常夠用' : undefined,
        };
      }
      const rem = total % unitG;
      return {
        purchaseSuggestion: `建議買 ${formatHalfStepCount(total / unitG, '顆')}`,
        purchaseHint:
          rem > 0 && rem <= 150
            ? `略超過整顆約 ${Math.round(rem)} g，可視大小微調少買一點`
            : undefined,
      };
    }
    if (unit === '顆') {
      if (total <= 0.5) {
        return { purchaseSuggestion: '建議買 半顆' };
      }
      return { purchaseSuggestion: `建議買 ${formatHalfStepCount(total, '顆')}` };
    }
  }

  // 6. 葉菜類（約 250g/把或袋）
  if (LEAFY_GREENS_RE.test(name) && unit === 'g') {
    const bags = Math.ceil(total / 250);
    const rem = total % 250;
    return {
      purchaseSuggestion: `建議買 ${bags} 把／袋（約 250g/袋）`,
      purchaseHint:
        total > 250 && rem > 0 && rem <= 50
          ? `只多出約 ${Math.round(rem)} g，挑大把一點的 ${bags - 1} 把通常就夠了`
          : undefined,
    };
  }

  // 7. 包裝菇類／木耳（杏鮑菇約 300g、其餘約 200g）
  if (PACKAGED_MUSHROOM_RE.test(name) && unit === 'g') {
    const packG = /杏鮑菇/.test(name) ? 300 : 200;
    const packs = Math.ceil(total / packG);
    const rem = total % packG;
    return {
      purchaseSuggestion: `建議買 ${packs} 包／盒（約 ${packG}g/包）`,
      purchaseHint:
        total > packG && rem > 0 && rem <= 40
          ? `只比 ${packs - 1} 包多約 ${Math.round(rem)} g，也可買 ${packs - 1} 包`
          : undefined,
    };
  }

  // 8. 豆芽菜（約 300g/包）
  if (/豆芽/.test(name) && unit === 'g') {
    const packs = Math.ceil(total / 300);
    return { purchaseSuggestion: `建議買 ${packs} 包（約 300g/包）` };
  }

  // 9. 優格（約 200–250g 小盒 / 450–500g 中桶）
  if (/優格/.test(name) && (unit === 'g' || unit === 'ml')) {
    if (total <= 250) {
      return { purchaseSuggestion: '建議買 1 小盒（約 200–250g）' };
    }
    if (total <= 500) {
      return { purchaseSuggestion: '建議買 1 桶中盒（約 450–500g）' };
    }
    const tubs = Math.ceil(total / 500);
    return { purchaseSuggestion: `建議買 ${tubs} 桶（約 500g/桶）` };
  }

  // 10. 常見可換算個數的蔬果（公克轉顆／朵／條）
  if (unit === 'g') {
    if (/(花椰菜|青花菜|白花椰)/.test(name)) {
      return { purchaseSuggestion: `建議買 ${Math.ceil(total / 300)} 朵` };
    }
    if (/(番茄|蕃茄)/.test(name)) {
      return { purchaseSuggestion: `建議買 ${Math.ceil(total / 150)} 顆` };
    }
    if (/(紅蘿蔔|胡蘿蔔)/.test(name)) {
      return { purchaseSuggestion: `建議買 ${Math.ceil(total / 180)} 條` };
    }
    if (/(馬鈴薯|洋蔥)/.test(name)) {
      return { purchaseSuggestion: `建議買 ${Math.ceil(total / 180)} 顆` };
    }
  }

  // 11. 其餘不可拆賣的個體單位（無條件進位）
  if (INDIVISIBLE_UNITS.has(unit)) {
    const qty = Math.ceil(total);
    const frac = total - Math.floor(total);
    return {
      purchaseSuggestion: `建議買 ${qty} ${unit}`,
      purchaseHint:
        total > 1 && frac > 0 && frac <= 0.25
          ? `只比 ${Math.floor(total)} ${unit} 多一點，也可買 ${Math.floor(total)} ${unit} 略調份量`
          : undefined,
    };
  }

  return {
    purchaseSuggestion: `依賣場規格選購（${quantitySummary}）`,
  };
}

function tryMergeMixedUnitsToGrams(
  name: string,
  normalizedTotals: Map<string, number>,
): number | null {
  let totalGrams = 0;
  for (const [unit, amount] of normalizedTotals.entries()) {
    if (unit === 'g') {
      totalGrams += amount;
    } else if (/豆腐/.test(name) && !/豆腐乳/.test(name) && (unit === '塊' || unit === '盒')) {
      totalGrams += amount * 300;
    } else if (HALF_SELLABLE_PRODUCE_RE.test(name) && unit === '顆') {
      totalGrams += amount * (/南瓜/.test(name) ? 900 : 1000);
    } else if (/(花椰菜|青花菜|白花椰)/.test(name) && unit === '朵') {
      totalGrams += amount * 300;
    } else if (/(番茄|蕃茄)/.test(name) && unit === '顆') {
      totalGrams += amount * 150;
    } else if (/(紅蘿蔔|胡蘿蔔)/.test(name) && unit === '條') {
      totalGrams += amount * 180;
    } else if (/(馬鈴薯|洋蔥)/.test(name) && unit === '顆') {
      totalGrams += amount * 180;
    } else if (LEAFY_GREENS_RE.test(name) && (unit === '把' || unit === '束' || unit === '袋')) {
      totalGrams += amount * 250;
    } else {
      return null;
    }
  }
  return totalGrams > 0 ? totalGrams : null;
}

function computePurchaseRecommendation(
  name: string,
  normalizedTotals: Map<string, number>,
  totalDishes: number,
  category: ShoppingCategoryId,
  quantitySummary: string,
): { purchaseSuggestion: string; purchaseHint?: string } {
  if (category === 'pantry') {
    return { purchaseSuggestion: '先確認家裡庫存，缺再買' };
  }

  if (normalizedTotals.size === 0) {
    return {
      purchaseSuggestion:
        totalDishes > 1
          ? `依賣場包裝選購（共用於 ${totalDishes} 道）`
          : '建議買 1 份（依賣場包裝選購）',
    };
  }

  if (normalizedTotals.size === 1) {
    const [[unit, total]] = Array.from(normalizedTotals.entries());
    return computeSingleUnitRecommendation(name, unit, total, quantitySummary);
  }

  const mergedGrams = tryMergeMixedUnitsToGrams(name, normalizedTotals);
  if (mergedGrams !== null) {
    return computeSingleUnitRecommendation(name, 'g', mergedGrams, quantitySummary);
  }

  return {
    purchaseSuggestion: `依賣場規格選購（${quantitySummary}）`,
  };
}

export function groupItemsByAisle(
  items: ShoppingItem[],
): Array<{ meta: ShoppingCategoryMeta; items: ShoppingItem[] }> {
  const buckets = new Map<ShoppingCategoryId, ShoppingItem[]>();
  for (const item of items) {
    const list = buckets.get(item.category);
    if (list) {
      list.push(item);
    } else {
      buckets.set(item.category, [item]);
    }
  }
  return SHOPPING_CATEGORIES.flatMap((meta) => {
    const list = buckets.get(meta.id);
    return list && list.length > 0 ? [{ meta, items: list }] : [];
  });
}

export function aggregateDishesToItems(days: MenuDay[]): ShoppingItem[] {
  const itemMap = new Map<
    string,
    {
      displayName: string;
      count: number;
      unitTotals: Map<string, number>;
      unmeasuredCount: number;
      dishes: Set<string>;
    }
  >();

  for (const day of days) {
    for (const meal of day.meals) {
      for (const dish of meal.dishes) {
        for (const rawIng of dish.ingredients) {
          const parsed = parseIngredientWithQuantity(rawIng);
          const displayName = canonicalizeIngredientName(parsed.name);
          if (!displayName) continue;
          const key = displayName.toLowerCase();
          let entry = itemMap.get(key);
          if (!entry) {
            entry = {
              displayName,
              count: 0,
              unitTotals: new Map<string, number>(),
              unmeasuredCount: 0,
              dishes: new Set<string>(),
            };
            itemMap.set(key, entry);
          }
          entry.count += 1;
          entry.dishes.add(dish.name);
          if (parsed.amount !== null && parsed.unit) {
            entry.unitTotals.set(
              parsed.unit,
              (entry.unitTotals.get(parsed.unit) ?? 0) + parsed.amount,
            );
          } else {
            entry.unmeasuredCount += 1;
          }
        }
      }
    }
  }

  return Array.from(itemMap.values())
    .map((entry) => {
      const normalizedTotals = normalizeUnitTotals(entry.unitTotals);
      const quantitySummary = formatQuantitySummary(
        normalizedTotals,
        entry.unmeasuredCount,
        entry.count,
      );
      const category = classifyShoppingCategory(entry.displayName, entry.unitTotals);
      const { purchaseSuggestion, purchaseHint } = computePurchaseRecommendation(
        entry.displayName,
        normalizedTotals,
        entry.count,
        category,
        quantitySummary,
      );
      return {
        name: entry.displayName,
        count: entry.count,
        quantitySummary,
        purchaseSuggestion,
        ...(purchaseHint ? { purchaseHint } : {}),
        category,
        isPantryStaple: category === 'pantry',
        dishes: Array.from(entry.dishes),
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'));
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
    const minDay = weekDays[0]?.dayIndex ?? (weekNumber - 1) * 7 + 1;
    const maxDay = weekDays[weekDays.length - 1]?.dayIndex ?? minDay;

    result.push({
      weekNumber,
      dayRangeLabel: minDay === maxDay ? `第 ${minDay} 天` : `第 ${minDay}–${maxDay} 天`,
      items: aggregateDishesToItems(weekDays),
    });
  }

  return result;
}

export function buildDailyShoppingList(days: MenuDay[]): DailyShoppingGroup[] {
  const sortedDays = [...days].sort((a, b) => a.dayIndex - b.dayIndex);
  return sortedDays.map((day) => ({
    dayIndex: day.dayIndex,
    date: day.date,
    label: day.date ? `第 ${day.dayIndex} 天（${day.date}）` : `第 ${day.dayIndex} 天`,
    items: aggregateDishesToItems([day]),
  }));
}
