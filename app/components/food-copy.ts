import type { SiteLang } from "../site";

type FoodLabels = {
  heading: [string,string]; intro: (n:number)=>string; placeholder:string; search:string; tryLabel:string;
  examples: [string,string,string]; popular:string; allCities:(n:number)=>string;
  metro:string; stations:string; spots:(n:number)=>string; travel:string; more:string;
  save:string; share:string; about:string; preorder:string; test:string; map:string;
  carousel:string; previous:string; next:string; illustration:string; dishes:string[];
};
export const foodCopy:Record<SiteLang,FoodLabels> = {
  "zh-Hant": {
    heading:["下一餐，","想吃點什麼？"], intro:n=>`精選 ${n} 座城市的無業配口碑，發現在地好店。`,
    placeholder:"城市、餐廳、捷運站或料理",search:"搜尋",tryLabel:"試試看",examples:["永康牛肉麵","小籠包","東門站"],
    popular:"熱門美食城市",allCities:n=>`全部 ${n} 座城市`,metro:"跟著捷運吃",stations:"全部捷運站",spots:n=>`${n} 家好店`,
    travel:"旅行靈感",more:"更多旅行攻略",save:"把想吃的店，存進地圖。",share:"分享 IG、Threads 或小紅書連結，出門就能順路吃。",
    about:"認識 Savvy",preorder:"App Store 預購",test:"TestFlight 試用",map:"Savvy 地圖上的收藏店家",
    carousel:"捷運站附近吃什麼",previous:"上一道",next:"下一道",illustration:"料理示意",dishes:["紅燒牛肉麵","花生粉刈包","古早味燒麻糬"],
  },
  "zh-Hans": {
    heading:["下一餐，","想吃点什么？"],intro:n=>`从 ${n} 座城市的真实口碑中，发掘当地好店。`,
    placeholder:"城市、餐厅、地铁站或菜品",search:"搜索",tryLabel:"试试看",examples:["永康牛肉面","小笼包","东门站"],
    popular:"热门美食城市",allCities:n=>`全部 ${n} 座城市`,metro:"跟着地铁吃",stations:"全部地铁站",spots:n=>`${n} 家好店`,
    travel:"旅行灵感",more:"更多旅行攻略",save:"把想吃的店，存进地图。",share:"分享 IG、Threads 或小红书链接，出门就能顺路吃。",
    about:"了解 Savvy",preorder:"App Store 预订",test:"TestFlight 试用",map:"Savvy 地图上的收藏店铺",
    carousel:"地铁站附近吃什么",previous:"上一道",next:"下一道",illustration:"菜品示意",dishes:["红烧牛肉面","花生粉刈包","古早味烧麻糬"],
  },
  en: {
    heading:["Where to","eat next?"],intro:n=>`Find local favorites in ${n} cities with recommendations free of paid promotions.`,
    placeholder:"City, place or dish",search:"Search",tryLabel:"Try",examples:["Beef noodles","Xiaolongbao","Dongmen"],
    popular:"Popular cities",allCities:n=>`All ${n} cities`,metro:"Eat by metro",stations:"All stations",spots:n=>`${n} spots`,
    travel:"Travel ideas",more:"All guides",save:"Save your next stop on the map.",share:"Share a link from Instagram, Threads or RedNote to find it again when you’re nearby.",
    about:"Meet Savvy",preorder:"Pre-order on the App Store",test:"Try TestFlight",map:"Saved places on the Savvy map",
    carousel:"Food near metro stations",previous:"Previous dish",next:"Next dish",illustration:"Illustration",dishes:["Braised beef noodles","Peanut pork belly bun","Warm mochi"],
  },
  ja: {
    heading:["次は、","何食べる？"],intro:n=>`広告を除いた口コミから、${n}都市の地元で人気のお店を探そう。`,
    placeholder:"都市・店名・駅・料理",search:"検索",tryLabel:"例えば",examples:["牛肉麺","小籠包","東門駅"],
    popular:"人気のグルメ都市",allCities:n=>`全${n}都市`,metro:"駅から探す",stations:"駅一覧",spots:n=>`${n}軒`,
    travel:"旅のヒント",more:"ガイド一覧",save:"気になるお店を地図に保存。",share:"Instagram、Threads、小紅書のリンクを共有して、近くを通ったときに立ち寄ろう。",
    about:"Savvy について",preorder:"App Store で予約",test:"TestFlight で試す",map:"Savvy の地図に保存したお店",
    carousel:"駅近グルメ",previous:"前の料理",next:"次の料理",illustration:"イメージ",dishes:["紅焼牛肉麺","ピーナッツ入り割包","台湾風あったか餅"],
  },
  ko: {
    heading:["다음 끼니,","뭐 먹을까요?"],intro:n=>`광고를 제외한 후기로 ${n}개 도시의 현지 맛집을 찾아보세요.`,
    placeholder:"도시, 식당, 지하철역, 음식",search:"검색",tryLabel:"추천 검색",examples:["우육면","샤오룽바오","둥먼역"],
    popular:"인기 미식 도시",allCities:n=>`전체 ${n}개 도시`,metro:"역 주변 맛집",stations:"모든 역",spots:n=>`맛집 ${n}곳`,
    travel:"여행 아이디어",more:"모든 가이드",save:"가고 싶은 맛집을 지도에 저장하세요.",share:"인스타그램, 스레드, 샤오홍슈 링크를 공유하고 근처에 갔을 때 찾아보세요.",
    about:"Savvy 소개",preorder:"App Store 사전 예약",test:"TestFlight 체험",map:"Savvy 지도에 저장한 맛집",
    carousel:"지하철역 주변 맛집",previous:"이전 음식",next:"다음 음식",illustration:"예시 이미지",dishes:["홍샤오 우육면","땅콩 가루 과바오","따뜻한 모찌"],
  }
};

const cityNames:Record<string,[string,string]> = {
  taipei:["台北","타이베이"], shanghai:["上海","상하이"], tokyo:["東京","도쿄"], seoul:["ソウル","서울"],
  osaka:["大阪","오사카"],busan:["釜山","부산"],fukuoka:["福岡","후쿠오카"],beijing:["北京","베이징"],
  guangzhou:["広州","광저우"],tainan:["台南","타이난"],kaohsiung:["高雄","가오슝"],new_taipei:["新北","신베이"]
};
export function cityLabel(city:{id:string;labelZh:string;labelEn:string;labelZhHans?:string},lang:SiteLang) {
  if (lang==="zh-Hant") return city.labelZh;
  if (lang==="zh-Hans") return city.labelZhHans || city.labelZh;
  if (lang==="en") return city.labelEn;
  return cityNames[city.id]?.[lang==="ja"?0:1] ?? city.labelEn;
}

const stations:Record<string,[string,string,string,string,string]> = {
  dongmen:["東門","东门","Dongmen","東門","둥먼"], gongguan:["公館","公馆","Gongguan","公館","궁관"],
  shuanglian:["雙連","双连","Shuanglian","双連","솽롄"], ximen:["西門","西门","Ximen","西門","시먼"],
  shilin:["士林","士林","Shilin","士林","스린"], zhongshan:["中山","中山","Zhongshan","中山","중산"],
  daan:["大安","大安","Daan","大安","다안"], "shanghai-jingan-temple":["靜安寺","静安寺","Jing’an Temple","静安寺","징안쓰"],
  "shanghai-yuyuan":["豫園","豫园","Yuyuan Garden","豫園","위위안"],
};
export function stationLabel(slug:string,locale:SiteLang,fallback:string) {
  const index = {"zh-Hant":0,"zh-Hans":1,en:2,ja:3,ko:4}[locale];
  const label = stations[slug]?.[index];
  return label ? label+["站","站","","駅","역"][index] : fallback;
}
