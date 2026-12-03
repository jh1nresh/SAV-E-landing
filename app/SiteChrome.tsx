"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import CitySwitch from "./CitySwitch";
import {
  METRO_MAP_COPY,
  SUPPORT_EMAIL,
  isMetroMapPath,
  hrefWithLang,
  parseSiteLang,
  type SiteLang,
} from "./site";

const LangContext = createContext<{
  lang: SiteLang;
  setLang: (lang: SiteLang) => void;
}>({
  lang: "zh-Hant",
  setLang: () => undefined,
});

export function useSiteLang() {
  return useContext(LangContext);
}

export type CityId = "taipei" | "shanghai";
const CityContext = createContext<{ city: CityId; setCity: (city: CityId) => void }>({ city: "taipei", setCity: () => undefined });
export function useSiteCity() { return useContext(CityContext); }

function applyMapMeta(lang: SiteLang) {
  const { pathname, search } = window.location;
  if (!isMetroMapPath(pathname)) return;
  const city = new URLSearchParams(search).get("city");
  const { title, description } = METRO_MAP_COPY[city === "shanghai" || (!city && pathname === "/shanghai") ? "shanghai" : "taipei"][lang];
  if (document.title !== title) document.title = title;
  // Next can render duplicate metadata during hydration. Keep the nodes
  // attached so React can reconcile them, with only one description exposed.
  const [first, ...rest] = document.querySelectorAll('meta[name="description"], meta[data-savvy-description]');
  if (!first) return;
  if (first.getAttribute("name") !== "description") first.setAttribute("name", "description");
  if (first.getAttribute("content") !== description) first.setAttribute("content", description);
  for (const extra of rest) {
    if (!extra.hasAttribute("name")) continue;
    extra.setAttribute("data-savvy-description", "");
    extra.removeAttribute("name");
  }
}

function persistLang(lang: SiteLang) {
  document.documentElement.lang = lang;
  const url = new URL(window.location.href);
  if (lang === "en") url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  applyMapMeta(lang);
}

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [city, setCityState] = useState<CityId>(pathname === "/shanghai" ? "shanghai" : "taipei");
  useEffect(() => {
    const readCity = () => {
      const query = new URLSearchParams(window.location.search).get("city");
      setCityState(query === "shanghai" || (!query && window.location.pathname === "/shanghai") ? "shanghai" : "taipei");
    };
    readCity();
    window.addEventListener("popstate", readCity);
    return () => window.removeEventListener("popstate", readCity);
  }, [pathname]);
  const setCity = useCallback((next: CityId) => {
    const url = new URL(window.location.href);
    if (next === "shanghai") url.searchParams.set("city", next);
    else url.searchParams.delete("city");
    url.hash = "";
    // /shanghai has a map-only server tree; load /metro's combined directory.
    if (url.pathname !== "/metro") {
      window.location.assign(`/metro${url.search}`);
      return;
    }
    window.history.pushState(null, "", `/metro${url.search}`);
    setCityState(next);
    applyMapMeta(parseSiteLang(url.searchParams.get("lang")));
  }, []);
  const [lang, setLangState] = useState<SiteLang>("zh-Hant");

  useEffect(() => {
    const read = (): SiteLang => {
      const param = new URLSearchParams(window.location.search).get("lang");
      if (param === "en" || param === "zh-Hant") return param;
      return window.location.pathname === "/en" || window.location.pathname.startsWith("/en/")
        ? "en"
        : "zh-Hant";
    };
    const sync = () => {
      const next = read();
      setLangState(next);
      document.documentElement.lang = next;
      applyMapMeta(next);
    };
    sync();
    window.addEventListener("popstate", sync);
    // Next applies the prerendered Chinese metadata after this effect. Keep the
    // title and description on the language the URL already chose.
    const observer = new MutationObserver(() => applyMapMeta(read()));
    observer.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true });
    return () => { observer.disconnect(); window.removeEventListener("popstate", sync); };
  }, [pathname]);

  const setLang = useCallback((next: SiteLang) => {
    const currentPath = window.location.pathname;
    if (next === "en" && (currentPath === "/zh-tw/travel" || currentPath.startsWith("/zh-tw/travel/"))) {
      const enLink = document.querySelector<HTMLLinkElement>('link[rel="alternate"][hreflang="en"]');
      if (enLink?.href) {
        const target = new URL(enLink.href, window.location.origin);
        if (target.pathname.startsWith("/en/")) {
          window.location.assign(`${target.pathname}${window.location.hash}`);
          return;
        }
      }
    }
    if (next === "zh-Hant" && (currentPath === "/en/travel" || currentPath.startsWith("/en/travel/"))) {
      const zhLink = document.querySelector<HTMLLinkElement>('link[rel="alternate"][hreflang="zh-Hant"]');
      const targetPath = zhLink?.href
        ? new URL(zhLink.href, window.location.origin).pathname
        : currentPath.replace(/^\/en\//, "/zh-tw/");
      window.location.assign(`${targetPath}${window.location.hash}`);
      return;
    }
    setLangState(next);
    persistLang(next);
  }, []);

  useEffect(() => {
    const page = document.documentElement;
    if (!page.hasAttribute("data-atlas-metro")) return;
    const syncWorkspace = (event: StorageEvent) => {
      if (event.key === "savvy.workspace.locale") setLang(parseSiteLang(event.newValue));
      if (event.key === "savvy.workspace.theme") page.dataset.theme = event.newValue === "dark" ? "dark" : "light";
    };
    window.addEventListener("storage", syncWorkspace);
    return () => window.removeEventListener("storage", syncWorkspace);
  }, [setLang]);

  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <CityContext.Provider value={{ city, setCity }}>
        <SiteNav />
        {children}
        <SiteFooter />
      </CityContext.Provider>
    </LangContext.Provider>
  );
}

function SiteNav() {
  const { lang } = useSiteLang();
  const pathname = usePathname();
  if (isMetroMapPath(pathname)) return <MetroMapNav />;
  const workspace = [
    ["trips", "探索", "Explore"],
    ["atlas", "城市圖鑑", "Atlas"],
    ["collection", "收藏", "Collections"],
    ["journey", "遊記", "Journey"],
    ["app", "App", "App"],
  ] as const;
  const workspaceLinks = workspace.map(([route, zh, en]) => (
    <a key={route} href={`${hrefWithLang("/", lang)}#${route}`}>{lang === "en" ? en : zh}</a>
  ));
  const hubs = [
    ["/metro", "台北捷運美食", "Taipei MRT"],
    ["/shanghai", "上海地鐵美食", "Shanghai Metro"],
    ["/zh-tw/travel", "旅行攻略", "Travel"],
    ["/zh-tw/posts", "城市貼文", "Posts"],
    ["/zh-tw/guides", "整理指南", "Guides"],
  ] as const;
  const hubLinks = hubs.map(([href, zh, en]) => (
    <a key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
      {lang === "en" ? en : zh}
    </a>
  ));

  return (
    <>
      <nav className="top editorial-nav" aria-label={lang === "en" ? "Main navigation" : "主導覽"}>
        <a className="brand" href={hrefWithLang("/", lang)}>
          <img src="/icon.png" alt="" width={44} height={44} />
          Savvy
        </a>
        <div className="editorial-tabs">{workspaceLinks}</div>
        <LanguageChips />
        <details className="mobile-nav" onKeyDown={event => {
          const menu = event.currentTarget;
          if (event.key !== "Escape" || !menu.open) return;
          menu.open = false;
          menu.querySelector("summary")?.focus();
        }}>
          <summary aria-label={lang === "en" ? "Menu" : "選單"} />
          <div className="mobile-nav-links" onClick={event => {
            if (!(event.target instanceof HTMLAnchorElement)) return;
            event.currentTarget.closest("details")?.removeAttribute("open");
          }}>
            {workspaceLinks}
            <hr className="mobile-nav-divider" />
            {hubLinks}
          </div>
        </details>
      </nav>
      <nav className="editorial-hubs" aria-label={lang === "en" ? "Guides and maps" : "攻略與美食地圖"}>
        {hubLinks}
      </nav>
    </>
  );
}

function MetroMapNav() {
  const { lang } = useSiteLang();
  const { city, setCity } = useSiteCity();
  return (
    <nav className="top metro-map-nav has-city" aria-label={lang === "en" ? "Metro map navigation" : "捷運地圖導覽"}>
      <a className="metro-map-back" href={city === "shanghai" ? "/metro#shanghai" : "/metro#taipei"}>
        {lang === "en" ? "← Food guides" : "← 捷運美食"}
      </a>
      <CitySwitch active={city} lang={lang} onSelect={setCity} />
      <LanguageChips />
    </nav>
  );
}

function LanguageChips() {
  const { lang, setLang } = useSiteLang();
  return (
    <div className="chips" role="group" aria-label="Language">
      <button
        type="button"
        className="chip"
        data-l="zh-Hant"
        aria-pressed={lang === "zh-Hant"}
        onClick={() => setLang("zh-Hant")}
      >
        中文
      </button>
      <button
        type="button"
        className="chip"
        data-l="en"
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        EN
      </button>
    </div>
  );
}

function SiteFooter() {
  const { lang } = useSiteLang();
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const update = () => setDark(document.documentElement.dataset.theme === "dark");
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem("savvy.workspace.theme", theme); } catch {}
  }

  return (
    <footer className="site">
      <nav className="editorial-links" aria-label={lang === "en" ? "Savvy resources" : "Savvy 資源"}>
        <a href="/explore" lang="zh-Hant">無業配創作者地圖</a>
        <a href="/zh-tw/travel" lang="zh-Hant">旅行攻略</a>
        <a href="/en/travel" lang="en">Travel Guides</a>
        <a href="/zh-tw/posts" lang="zh-Hant">城市貼文</a>
        <a href="/zh-tw/guides" lang="zh-Hant">收藏整理指南（繁體中文）</a>
        <a href="/metro" lang="zh-Hant">捷運美食清單</a>
        <a href="/shanghai" lang="zh-Hant">上海地鐵美食</a>
        <a href={hrefWithLang("/privacy", lang)}>Savvy Privacy Policy</a>
        <a href={hrefWithLang("/support", lang)}>Savvy Support</a>
      </nav>
      <button type="button" className="chip editorial-theme" role="switch" aria-checked={dark} onClick={toggleTheme}>
        {lang === "en" ? "Dark mode" : "深色模式"}
      </button>
      <a href="/about">About Savvy</a>
      <a href="/contact">Contact</a>
      <a href="/docs">Savvy API documentation</a>
      <a href="https://github.com/jh1nresh/SAV-E-landing">GitHub</a>
      <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      <p>
        <a
          href="https://www.openstreetmap.org/copyright"
          rel="noopener noreferrer"
          data-testid={isMetroMapPath(pathname) ? undefined : "osm-attribution"}
        >
          Map data © OpenStreetMap contributors
        </a>
      </p>
    </footer>
  );
}
