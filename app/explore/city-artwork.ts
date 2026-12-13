export interface CityArtwork {
  src: string;
  altZh: string;
  altEn: string;
  objectPosition?: string;
}

export const CITY_ATLAS_ARTWORK: Record<string, CityArtwork> = {
  taipei: {
    src: "/assets/editorial/city-taipei.webp",
    altZh: "台北永康巷弄紅燒牛肉麵與蔥抓餅",
    altEn: "Taipei Yongkang alley braised beef noodle and scallion pancake",
  },
  shanghai: {
    src: "/assets/editorial/city-shanghai.webp",
    altZh: "上海梧桐洋房庭院生煎包與烏龍茶",
    altEn: "Shanghai brick courtyard pan-fried soup buns and oolong tea",
  },
  tokyo: {
    src: "/assets/editorial/city-tokyo.webp",
    altZh: "東京雨夜木質吧台拉麵",
    altEn: "Tokyo cedar counter ramen overlooking a rainy backstreet",
  },
  seoul: {
    src: "/assets/editorial/city-seoul.webp",
    altZh: "首爾聖水洞陽光木桌韓式定食",
    altEn: "Seoul Seongsu-dong sunlit oak table modern Korean dining",
  },
  taichung: {
    src: "/assets/food/shuanglian-1.jpg",
    altZh: "台中溫潤木桌古早味湯麵與溏心蛋",
    altEn: "Taichung artisanal noodle soup and soft-boiled egg",
  },
  kaohsiung: {
    src: "/assets/food/songshan-1.jpg",
    altZh: "高雄夜市現炸金黃熱氣街頭小吃",
    altEn: "Kaohsiung steaming crispy night market street food",
  },
  tainan: {
    src: "/assets/food/gongguan-1.jpg",
    altZh: "台南滷肉刈包與酸菜花生粉街頭小吃",
    altEn: "Tainan braised pork belly gua bao street food",
  },
  beijing: {
    src: "/assets/food/dongmen-1.jpg",
    altZh: "北京竹籠手工小籠包與薑絲醋",
    altEn: "Beijing bamboo steamer handmade dumplings with ginger vinegar",
  },
};

export function getCityAtlasArtwork(cityId: string): CityArtwork | null {
  return CITY_ATLAS_ARTWORK[cityId] ?? null;
}

export function formatCoordPair(
  coord: { lat: number; lng: number } | null | undefined,
): string | null {
  if (!coord || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lng)) {
    return null;
  }
  if (Math.abs(coord.lat) > 90 || Math.abs(coord.lng) > 180) {
    return null;
  }
  const ns = coord.lat >= 0 ? "N" : "S";
  const ew = coord.lng >= 0 ? "E" : "W";
  return `${Math.abs(coord.lat).toFixed(2)}°${ns} · ${Math.abs(coord.lng).toFixed(2)}°${ew}`;
}
