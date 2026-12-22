import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { buildExploreHomeSchema } from "./ExploreHomeView";
import { getCuratedHomeData } from "../../lib/home-curated";
import { exploreTopics } from "../../lib/explore-topics.mjs";
import { cityLabel, foodCopy, stationLabel } from "./food-copy";
import { TESTFLIGHT_STATE, TESTFLIGHT_URL, getAppCtaCopy } from "../../lib/release-state.mjs";
import { APP_STORE_URL, hrefWithLang, metroHref, localePathPrefix, type SiteLang } from "../site";
import TopicRail from "./TopicRail";
import DishGallery from "./DishGallery";
import RecentFoodMapsStrip from "./RecentFoodMapsStrip";
import "./food-home.css";

function Arrow() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>;
}

function Noodles() {
  return <svg className="noodles" viewBox="0 0 98 76" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 40q36 6 68-1c-4 17-17 27-34 27S13 58 8 40Zm21 25-1 5q13 3 27 0l-1-5M9 39q22-9 63-1M49 40 88 8m-31 32L94 16"/>
    <path d="M21 29C12 21 29 18 21 10m13 17C25 17 44 15 35 4m12 24C40 21 53 18 48 12M20 50q3 5 9 7"/>
  </svg>;
}

const zhGuides = [
  ["shanghai-streets-disney","/trips/news-assets/wukang-wide.webp","上海散步","沿著武康路，走進梧桐樹下的老上海"],
  ["taipei-traditional-breakfast","/metro/images/06-shilin/photos/danbing.webp","台北早餐","為了這頓早餐，早起去吃粉漿蛋餅"],
  ["taipei-dec-2026-exhibitions","/trips/news-assets/taipei-dec-exhibitions-hero.webp","台北看展","從莫內到幾米，12 月值得看的六場特展"],
];

function SectionTitle({title,href,more}:{ title:string; href:string; more:string }) {
  return <div className="fh-heading"><h2>{title}</h2><a href={href}>{more}<Arrow/></a></div>;
}

export default function FoodHome({locale="zh-Hant"}:{locale?:SiteLang}) {
  const curated = getCuratedHomeData(locale);
  const { stats, flagshipCities, metroPicks, moreCities, seasonalGuides } = curated;
  const copy = foodCopy[locale];
  const appCta = getAppCtaCopy(locale);
  const picks = exploreTopics(locale);
  const prefix = localePathPrefix(locale);
  const cities = new Map(flagshipCities.map(city => [city.id,cityLabel(city,locale)]));
  const guides = locale === "zh-Hant" ? zhGuides.map(([slug,photo,where,title])=>({
    href: "/zh-tw/travel/"+slug, photo, where, title, code:""
  })) : seasonalGuides.filter(guide=>!guide.isFallbackEn)
    .sort((a,b)=>Number(b.cover.kind==="photo")-Number(a.cover.kind==="photo"))
    .slice(0,3).map(guide=>({
      href:guide.href, photo:guide.cover.kind==="photo" ? guide.cover.src : null,
      where:guide.city, title:guide.title, code:guide.cover.kind==="plate"?guide.cover.code:"",
    }));
  return <main id="main-content" className="food-home" lang={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(buildExploreHomeSchema(locale, curated)) }} />
    <TopicRail picks={picks}/>
    <div className="fh-hero">
      <section className="fh-intro">
        <h1>{copy.heading[0]}<Noodles/><br/>{copy.heading[1]}</h1>
        <p>{copy.intro(stats.totalCities)}</p>
        <form action="/explore" role="search" method="get">
          {locale !== "zh-Hant" && <input type="hidden" name="lang" value={locale}/>}
          <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>
          <input type="search" name="q" placeholder={copy.placeholder} aria-label={copy.placeholder} />
          <button type="submit">{copy.search}</button>
        </form>
        <div className="fh-quick">
          <span>{copy.tryLabel}</span>
          {copy.examples.map(label=><a key={label} href={hrefWithLang("/explore?q="+encodeURIComponent(label), locale)}>{label}</a>)}
        </div>
      </section>
      <DishGallery locale={locale} taipei={cities.get("taipei")!} winter={picks.winter}/>
    </div>
    <RecentFoodMapsStrip locale={locale} variant="food-home" />
    <section className="fh-section">
      <SectionTitle title={copy.popular} href={hrefWithLang("/explore",locale)} more={copy.allCities(stats.totalCities)}/>
      <div className="fh-cities">
        {flagshipCities.map(city=><a key={city.id} href={hrefWithLang(city.href,locale)}>
          <img src={city.artwork?.src} alt="" width="640" height="480"/>
          <div><h3>{cityLabel(city,locale)}</h3><span lang={locale==="en"?"zh-Hant":"en"}>{locale==="en"?city.labelZh:city.labelEn}</span></div>
        </a>)}
      </div>
      <div className="fh-more">{moreCities.map(city=><a key={city.id} href={hrefWithLang(city.href,locale)}>{cityLabel(city,locale)}</a>)}</div>
    </section>
    <section className="fh-section">
      <SectionTitle title={copy.metro} href={metroHref(locale)} more={copy.stations}/>
      <div className="fh-metro">{metroPicks.map(s=><a key={s.slug} href={s.href}>
        <img src={s.photo} alt="" width="88" height="88" loading="lazy"/>
        <div><h3>{stationLabel(s.slug,locale,s.nameEn)}</h3>
        <span>{cities.get(s.city)} · {copy.spots(s.shopCount)}</span></div>
      </a>)}</div>
    </section>
    <section className="fh-section">
      <SectionTitle title={copy.travel} href={prefix+"/travel"} more={copy.more}/>
      <div className="fh-guide">{guides.map(({href,photo,where,title,code})=>
        <a key={href} href={href}>{photo ? <img src={photo} alt="" loading="lazy" width="600" height="350"/> : <div className="fh-cover" aria-hidden="true">{code}</div>}
        <span>{where}</span><h3>{title}</h3></a>)}</div>
    </section>
    <section className="fh-app">
      <div><h2>{copy.save}</h2>
      <p>{copy.share} {appCta.storeSubnote}</p>
      <div><a href={locale==="zh-Hant"?"/":prefix}>{copy.about} <Arrow/></a><a href={APP_STORE_URL} data-swap="appstore-url" target="_blank" rel="noopener noreferrer">{appCta.storePrimaryLabel}</a>{appCta.testflightDirectEnabled ? <a href={TESTFLIGHT_URL} target="_blank" rel="noopener noreferrer">{appCta.testflightLabel}</a> : TESTFLIGHT_STATE === "full" ? <a href={hrefWithLang("/earlyaccess", locale)}>{appCta.testflightLabel}</a> : null}</div></div>
      <img loading="lazy" src={`/landing/assets/app/map-pins-${locale.startsWith("zh")?"zh":"en"}.webp`} alt={copy.map} width="280" height="570"/>
    </section>
  </main>;
}
