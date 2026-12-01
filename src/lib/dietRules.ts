import type { DietType, Dish, MealType } from './types';

export interface DietRuleInfo {
  id: DietType;
  label: string;
  shortDesc: string;
  allowEgg: boolean;
  allowDairy: boolean;
  allowFivePungent: boolean;
  allowAlcohol: boolean;
  allowHoney: boolean;
  promptRule: string;
}

export const DIET_RULES: Record<DietType, DietRuleInfo> = {
  vegan: {
    id: 'vegan',
    label: '全素（純素）',
    shortDesc: '不含肉魚海鮮、蛋、奶、蜂蜜、五辛及酒類調味',
    allowEgg: false,
    allowDairy: false,
    allowFivePungent: false,
    allowAlcohol: false,
    allowHoney: false,
    promptRule:
      '嚴格全素（純素）：絕對禁止任何肉類、禽類、魚蝦海鮮、動物油脂/高湯、明膠、蛋類、奶製品、蜂蜜，以及五辛（蔥、蒜、韭、蕎頭、興渠、洋蔥、紅蔥頭）與酒類調味（米酒、料理酒、紹興酒、味醂等）。',
  },
  ovo: {
    id: 'ovo',
    label: '蛋素',
    shortDesc: '可食蛋類；不含肉魚海鮮、奶製品、五辛及酒類調味',
    allowEgg: true,
    allowDairy: false,
    allowFivePungent: false,
    allowAlcohol: false,
    allowHoney: true,
    promptRule:
      '蛋素：可包含蛋類（雞蛋、鴨蛋等），但絕對禁止肉類、海鮮、動物油脂/高湯、奶製品（牛奶、起司、奶油、鮮奶油等）、五辛（蔥、蒜、韭、蕎頭、興渠、洋蔥、紅蔥頭）與酒類調味（米酒、料理酒、味醂等）。',
  },
  lacto: {
    id: 'lacto',
    label: '奶素',
    shortDesc: '可食奶製品；不含肉魚海鮮、蛋類、五辛及酒類調味',
    allowEgg: false,
    allowDairy: true,
    allowFivePungent: false,
    allowAlcohol: false,
    allowHoney: true,
    promptRule:
      '奶素：可包含乳製品（牛奶、起司、優格、奶油等），但絕對禁止肉類、海鮮、動物油脂/高湯、蛋類（雞蛋、鴨蛋、美乃滋等）、五辛（蔥、蒜、韭、蕎頭、興渠、洋蔥、紅蔥頭）與酒類調味（米酒、料理酒、味醂等）。',
  },
  ovo_lacto: {
    id: 'ovo_lacto',
    label: '蛋奶素',
    shortDesc: '可食蛋類與奶製品；不含肉魚海鮮、五辛及酒類調味',
    allowEgg: true,
    allowDairy: true,
    allowFivePungent: false,
    allowAlcohol: false,
    allowHoney: true,
    promptRule:
      '蛋奶素：可包含蛋類與奶製品，但絕對禁止肉類、海鮮、動物油脂/高湯，以及五辛（蔥、蒜、韭、蕎頭、興渠、洋蔥、紅蔥頭）與酒類調味（米酒、料理酒、味醂等）。',
  },
  five_pungent: {
    id: 'five_pungent',
    label: '植物五辛素',
    shortDesc: '可食蔥蒜韭洋蔥等五辛；不含肉魚海鮮、蛋類與奶製品',
    allowEgg: false,
    allowDairy: false,
    allowFivePungent: true,
    allowAlcohol: true,
    allowHoney: true,
    promptRule:
      '植物五辛素（依衛福部標示，不含蛋奶）：可使用蔥、蒜、韭、洋蔥等植物五辛，但絕對禁止肉類、禽類、魚蝦海鮮、動物油脂/高湯，以及蛋類與奶製品。',
  },
};

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '點心',
};

export interface ViolationItem {
  keyword: string;
  category: string;
}

const SAFE_VEG_TERMS = [
  '素肉',
  '素雞',
  '素魚',
  '素鴨',
  '素火腿',
  '素培根',
  '素香腸',
  '素肉鬆',
  '素肉燥',
  '素燥',
  '素蠔油',
  '素高湯',
  '素雞粉',
  '素蝦',
  '素蟹',
  '素排骨',
  '素排',
  '杏鮑菇',
  '猴頭菇',
  '雞腿菇',
  '鮑魚菇',
  '素干貝',
  '素丸',
  '素貢丸',
  '素鮪魚',
  '素魷魚',
  '無蛋',
  '無奶',
  '植物肉',
  '未來肉',
  '素肉片',
  '素食肉燥',
  '素魚板',
];

const SAFE_EGG_TERMS = ['蛋白質', '蛋白粉', '蛋黃果', '鐵蛋素', '高蛋白', '素蛋', '植物蛋', '純素美乃滋'];

const SAFE_DAIRY_TERMS = [
  '豆奶',
  '椰奶',
  '燕麥奶',
  '杏仁奶',
  '植物奶',
  '堅果奶',
  '核桃奶',
  '米奶',
  '豆乳',
  '腐乳',
  '乳化',
  '奶白菜',
  '奶油白菜',
  '奶油南瓜',
  '花生奶油',
  '植物性奶油',
  '純素奶油',
  '純素起司',
  '植物起司',
  '木瓜牛奶無奶',
];

const MEAT_SEAFOOD_KEYWORDS = [
  '豬肉',
  '牛肉',
  '羊肉',
  '雞肉',
  '鴨肉',
  '鵝肉',
  '培根',
  '火腿',
  '香腸',
  '肉鬆',
  '肉燥',
  '排骨',
  '五花肉',
  '絞肉',
  '里肌',
  '雞胸',
  '雞腿',
  '牛排',
  '鮭魚',
  '鮪魚',
  '鱈魚',
  '鯖魚',
  '虱目魚',
  '吳郭魚',
  '吻仔魚',
  '柴魚',
  '鰹魚',
  '魚露',
  '魚丸',
  '魚板',
  '蝦仁',
  '蝦米',
  '鮮蝦',
  '明蝦',
  '螃蟹',
  '蟹肉',
  '蛤蜊',
  '蚵仔',
  '牡蠣',
  '干貝',
  '魷魚',
  '透抽',
  '花枝',
  '章魚',
  '蠔油',
  '豬油',
  '牛油',
  '雞湯',
  '雞粉',
  '排骨湯',
  '大骨湯',
  '明膠',
  '吉利丁',
  '肉片',
  '海鮮',
];

const EGG_KEYWORDS = [
  '雞蛋',
  '鴨蛋',
  '皮蛋',
  '鹹蛋',
  '鵪鶉蛋',
  '鳥蛋',
  '蛋黃',
  '蛋白',
  '蛋液',
  '蛋花',
  '煎蛋',
  '荷包蛋',
  '水煮蛋',
  '炒蛋',
  '蒸蛋',
  '烘蛋',
  '歐姆蛋',
  '玉子燒',
  '茶葉蛋',
  '溫泉蛋',
  '溏心蛋',
  '美乃滋',
  '蛋餅皮',
  '蛋酥',
  '蛋',
];

const DAIRY_KEYWORDS = [
  '牛奶',
  '鮮奶',
  '乳酪',
  '起司',
  '起士',
  '芝士',
  '奶油',
  '鮮奶油',
  '優格',
  '優酪乳',
  '煉乳',
  '奶粉',
  '乳清',
  '莫札瑞拉',
  '帕瑪森',
  '切達',
  '奶酪',
  '白醬',
  '奶蓋',
];

const FIVE_PUNGENT_KEYWORDS = [
  '青蔥',
  '蔥花',
  '蔥段',
  '蔥末',
  '大蔥',
  '珠蔥',
  '紅蔥頭',
  '油蔥酥',
  '油蔥',
  '蔥',
  '蒜頭',
  '蒜末',
  '蒜泥',
  '蒜苗',
  '蒜蓉',
  '大蒜',
  '蒜香',
  '蒜',
  '韭菜',
  '韭黃',
  '韭菜花',
  '韭',
  '洋蔥',
  '蕎頭',
  '薤',
  '興渠',
];

const ALCOHOL_KEYWORDS = [
  '米酒',
  '料理酒',
  '紹興酒',
  '花雕酒',
  '紅酒',
  '白酒',
  '清酒',
  '味醂',
  '酒釀',
  '藥酒',
  '高粱酒',
  '啤酒',
  '黃酒',
  '白蘭地',
  '威士忌',
];

const HONEY_KEYWORDS = ['蜂蜜', '蜂王乳', '蜂膠'];

function stripTerms(text: string, terms: string[]): string {
  let out = text;
  for (const term of terms) {
    out = out.split(term).join(' ');
  }
  return out;
}

function collectMatches(
  text: string,
  keywords: string[],
  category: string,
  seen: Set<string>,
  results: ViolationItem[],
): void {
  for (const kw of keywords) {
    if (text.includes(kw)) {
      const key = `${category}:${kw}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ keyword: kw, category });
      }
      // 避免「雞蛋」命中後又重複命中「蛋」
      text = text.split(kw).join(' ');
    }
  }
}

function checkTextViolations(
  rawText: string,
  dietType: DietType,
  avoidList: string[] = [],
): ViolationItem[] {
  const rule = DIET_RULES[dietType];
  const seen = new Set<string>();
  const results: ViolationItem[] = [];

  // 1. 葷食檢查
  const meatText = stripTerms(rawText, SAFE_VEG_TERMS);
  collectMatches(meatText, MEAT_SEAFOOD_KEYWORDS, '葷食／海鮮', seen, results);

  // 2. 蛋類檢查
  if (!rule.allowEgg) {
    const eggText = stripTerms(stripTerms(rawText, SAFE_VEG_TERMS), SAFE_EGG_TERMS);
    collectMatches(eggText, EGG_KEYWORDS, '蛋類', seen, results);
  }

  // 3. 奶類檢查
  if (!rule.allowDairy) {
    const dairyText = stripTerms(stripTerms(rawText, SAFE_VEG_TERMS), SAFE_DAIRY_TERMS);
    collectMatches(dairyText, DAIRY_KEYWORDS, '奶類', seen, results);
  }

  // 4. 五辛檢查
  if (!rule.allowFivePungent) {
    collectMatches(rawText, FIVE_PUNGENT_KEYWORDS, '五辛', seen, results);
  }

  // 5. 酒類檢查（非五辛素一律避開）
  if (!rule.allowAlcohol) {
    collectMatches(rawText, ALCOHOL_KEYWORDS, '酒類調味', seen, results);
  }

  // 6. 蜂蜜檢查（全素避開）
  if (!rule.allowHoney) {
    collectMatches(rawText, HONEY_KEYWORDS, '蜂蜜製品', seen, results);
  }

  // 7. 使用者忌口／過敏食材
  const lowerRaw = rawText.toLowerCase();
  for (const rawAvoid of avoidList) {
    const kw = rawAvoid.trim();
    if (!kw) continue;
    if (lowerRaw.includes(kw.toLowerCase())) {
      const key = `忌口:${kw}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ keyword: kw, category: '忌口／過敏' });
      }
    }
  }

  return results;
}

export function checkDishViolations(
  dish: Pick<Dish, 'name' | 'desc' | 'ingredients' | 'recipe'>,
  dietType: DietType,
  avoidList: string[] = [],
): ViolationItem[] {
  const rawText = [
    dish.name,
    dish.desc,
    ...(dish.ingredients ?? []),
    ...(dish.recipe?.steps ?? []),
  ].join(' ');
  return checkTextViolations(rawText, dietType, avoidList);
}

export function checkTipViolations(
  tip: string,
  dietType: DietType,
  avoidList: string[] = [],
): ViolationItem[] {
  if (!tip.trim()) return [];
  return checkTextViolations(tip, dietType, avoidList);
}
