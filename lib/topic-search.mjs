export const terms = {
  火鍋: ["火鍋", "火锅", "Hot pot", "火鍋", "훠궈"],
  拉麵: ["拉麵", "拉面", "Ramen", "ラーメン", "라멘"],
  夜市: ["夜市", "夜市", "Night markets", "夜市", "야시장"],
  咖啡: ["咖啡", "咖啡", "Coffee", "コーヒー", "커피"],
  甜點: ["甜點", "甜点", "Desserts", "スイーツ", "디저트"],
  燒肉: ["燒肉", "烧肉", "Yakiniku", "焼肉", "야키니쿠"],
};

export const topicAliases = Object.entries(terms).flatMap(([query, names]) =>
  names.map(name => [name.toLowerCase(), query])
);
