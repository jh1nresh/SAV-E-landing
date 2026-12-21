import type { ReactNode } from "react";
import type { FoodStation } from "../../lib/metro";
import { TAIPEI_LINES } from "../../lib/metro-lines-network.mjs";
import { guideStationName, shopPhoto, stationNameEn } from "../../lib/metro-guide.mjs";
import { topDishesEn, topDishesLabel, stationLineBadges } from "../../lib/metro-editorial";
import { toZhHans } from "../../lib/zh-convert.mjs";
import MetroGuideDirectory from "../metro/MetroGuideDirectory";
import type { SiteLang } from "../site";
import { stationLabel } from "./food-copy";

export default function MetroDirectory({stations,locale,lineLabels,children}:{
  stations:FoodStation[]; locale:SiteLang; lineLabels?:Record<string,{short:string}>; children:ReactNode;
}) {
  const shanghai = {code:"SH",name:"上海",nameEn:"Shanghai",shortName:"上海",shortNameEn:locale==="ja"?"上海":locale==="ko"?"상하이":"Shanghai",color:"#593fa3",textColor:"#fff"};
  const lines = [...TAIPEI_LINES.map(({code,name,nameEn,shortName,shortNameEn,color,textColor})=>({
    code,name,nameEn,shortName:lineLabels?.[code]?.short ?? shortName,shortNameEn:lineLabels?.[code]?.short ?? shortNameEn,color,textColor
  })),shanghai];
  const items = stations.map(station=>{
    const name=guideStationName(station).replace(/站$/,"");
    const en=stationNameEn(station.slug,station.name_en);
    const display=stationLabel(station.slug,locale,locale==="zh-Hans"?toZhHans(name)+"站":locale==="ja"?name+"駅":en);
    return {
      s:station.slug,n:name,ne:en,a:display+" "+toZhHans(name),display,
      l:station.city==="shanghai"?["SH"]:stationLineBadges(station).map(b=>b.code),
      c:true, k:station.shops.length, photo:shopPhoto(station,station.shops[0]),
      d:toZhHans(topDishesLabel(station)),de:topDishesEn(station),
      q:station.shops.map(shop=>[shop.name,shop.dish].join(" ")).join(" "),
    };
  });
  return <MetroGuideDirectory items={items} lines={lines} totalLiveCount={stations.length}
    cityLabelEn="Taipei & Shanghai" cityLabelZhHans="台北与上海" cityLabelJa="台北・上海" cityLabelKo="타이베이·상하이"
    placeholderEn="Search stations, dishes or neighborhoods" placeholderZhHans="搜索车站、菜品或区域"
    placeholderJa="駅名・料理名・エリアで検索" placeholderKo="역, 메뉴, 지역 검색">
    {children}
  </MetroGuideDirectory>;
}
