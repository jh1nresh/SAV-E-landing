"use client";

import { Children, useState, type ReactNode } from "react";

import type { SiteLang } from "../site";

const labels = {
  "zh-Hant":["搜尋城市、景點或主題","依目的地篩選","全部","篇攻略","找不到符合的攻略，試試其他地名或主題。","清除篩選"],
  "zh-Hans":["搜索城市、景点或主题","按目的地筛选","全部","篇攻略","没有符合的攻略，试试其他地名或主题。","清除筛选"],
  en:["Search cities, places or topics","Filter by destination","All","guides","No matching guides. Try another city or topic.","Clear filters"],
  ja:["都市・観光地・テーマを検索","目的地で絞り込む","すべて","件のガイド","該当するガイドがありません。","リセット"],
  ko:["도시, 명소, 주제 검색","여행지별 필터","전체","개의 가이드","일치하는 가이드가 없습니다.","필터 초기화"],
};
export default function TravelShelf({entries,children,locale}:{locale:SiteLang;entries:{region:string;title:string}[];children:ReactNode}) {
  const [region,setRegion]=useState("");
  const [query,setQuery]=useState("");
  const [search,filter,all,unit,empty,reset]=labels[locale];
  const areas=[...new Set(entries.map(entry=>entry.region))].sort((a,b)=>
    entries.filter(e=>e.region===b).length-entries.filter(e=>e.region===a).length);
  const cards=Children.toArray(children);
  const visible=cards.filter((_,i)=>{
    const entry=entries[i];
    return entry && (!region || entry.region===region) && entry.title.toLowerCase().includes(query.trim().toLowerCase());
  });
  return <>
    <div className="travel-controls">
      <label>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" aria-label={search} placeholder={search} value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <div role="group" aria-label={filter}>
        {["",...areas.slice(0,6)].map(area=><button type="button" key={area} aria-pressed={region===area} onClick={()=>setRegion(area)}>{area || all}</button>)}
      </div>
    </div>
    {(query || region) && <div className="travel-status" role="status">
      {visible.length ? visible.length+" "+(locale==="en" && visible.length===1 ? "guide" : unit) : empty}
      <button type="button" onClick={()=>{setQuery("");setRegion("")}}>{reset}</button>
    </div>}
    <div className="guide-grid">{visible}</div>
  </>;
}
