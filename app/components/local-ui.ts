import { toZhHans } from "../../lib/zh-convert.mjs";
import { contentHref, parseSiteLang, type SiteLang } from "../site";

export type LocaleQuery = Promise<{lang?:string|string[]}>;

export function localizedUI(query:Awaited<LocaleQuery>) {
  const lang = parseSiteLang(Array.isArray(query.lang) ? query.lang[0] : query.lang);
  const text = (zh:string, en:string, ja:string, ko:string) =>
    lang === "zh-Hans" ? toZhHans(zh) : lang === "en" ? en : lang === "ja" ? ja : lang === "ko" ? ko : zh;
  return {
    lang, text, international:!lang.startsWith("zh"),
    local:(value:string)=>lang==="zh-Hans" ? toZhHans(value) : value,
    link:(path:string)=>contentHref(path,lang),
  };
}

export function postLabels(lang:SiteLang) {
  const { text } = localizedUI({lang});
  const areas:Record<string,string> = {
    台灣:text("台灣","Taiwan","台湾","대만"), 中國:text("中國","China","中国","중국"),
    台北:text("台北","Taipei","台北","타이베이"), 高雄:text("高雄","Kaohsiung","高雄","가오슝"),
    上海:text("上海","Shanghai","上海","상하이"), 跨城市:text("跨城市","Multiple cities","複数の都市","여러 도시")
  };
  return {
    title:text("城市貼文","City posts","街の投稿","도시 이야기"),
    description:text("收錄 Savvy 在 Threads 分享的美食清單與散步筆記。","Food lists and walks from Savvy on Threads. Original posts in Traditional Chinese.","Savvy のグルメ情報と街歩きの記録。Threads の原文は繁体字中国語です。","Savvy의 맛집 목록과 산책 기록입니다. 스레드 원문은 중국어 번체로 제공됩니다."),
    area:(value:string)=>value.split(" · ").map(v=>areas[v] ?? v).join(" · "),
    source:text("Threads 原文","View on Threads","Threads で読む","스레드에서 보기"),
    count:(n:number)=>text(n+" 篇",n+(n===1?" post":" posts"),n+"件",n+"개"),
  };
}
