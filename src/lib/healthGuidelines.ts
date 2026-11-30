export interface HealthGuidelineItem {
  number: number;
  title: string;
  detail: string;
}

export const HPA_OFFICIAL_URL = 'https://www.hpa.gov.tw/';

export const VEGETARIAN_DIET_GUIDELINES: HealthGuidelineItem[] = [
  {
    number: 1,
    title: '依據指南擇素食，食物種類多樣化',
    detail: '依照個人素食類型與熱量需求，均衡攝取六大類食物，不偏食並廣泛選擇多種天然食材。',
  },
  {
    number: 2,
    title: '全穀雜糧為主食，豆類搭配食更佳',
    detail: '優先選擇糙米、燕麥、藜麥等未精製全穀雜糧，並搭配黃豆、黑豆、毛豆等豆類，達到胺基酸互補、確保蛋白質品質。',
  },
  {
    number: 3,
    title: '烹調用油常變化，堅果種子不可少',
    detail: '輪替使用橄欖油、苦茶油、芥花油等植物油，每日適量補充芝麻、核桃、杏仁、亞麻仁籽等堅果種子。',
  },
  {
    number: 4,
    title: '深色蔬菜營養高，菇藻紫菜應俱全',
    detail: '每日攝取深綠色與彩色蔬菜，並將香菇、木耳、海帶、紫菜等菇藻類納入三餐，補充維生素 D、B12 及微量礦物質。',
  },
  {
    number: 5,
    title: '水果正餐同食用，當季在地份量足',
    detail: '隨正餐一起食用富含維生素 C 的當季新鮮水果（如芭樂、奇異果、柑橘），有助提升植物性鐵質吸收率。',
  },
  {
    number: 6,
    title: '口味清淡保健康，飲食減少油鹽糖',
    detail: '多採用蒸、煮、燉、烤或涼拌等低油烹調，減少過多鹽分、糖分與醬料，降低身體代謝負擔。',
  },
  {
    number: 7,
    title: '粗食原味少精製，加工食品慎選食',
    detail: '以原型食材為主，減少過度加工、高鈉或高油的素料製品，保留食物完整膳食纖維與營養。',
  },
  {
    number: 8,
    title: '健康運動 30 分，適度日曬 20 分',
    detail: '每天維持至少 30 分鐘規律身體活動，並適度戶外日曬約 20 分鐘，幫助體內合成維生素 D 並促進鈣質吸收。',
  },
];
