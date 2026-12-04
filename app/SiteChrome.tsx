"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  SUPPORT_EMAIL,
  hrefWithLang,
  parseSiteLang,
  type SiteLang,
} from "./site";

const LangContext = createContext<{
  lang: SiteLang;
  hydrated: boolean;
  setLang: (lang: SiteLang) => void;
}>({
  lang: "zh-Hant",
  hydrated: false,
  setLang: () => undefined,
});

export function useSiteLang() {
  return useContext(LangContext);
}

export type CityId = "taipei" | "shanghai";
const CityContext = createContext<{ city: CityId; setCity: (city: CityId) => void }>({ city: "taipei", setCity: () => undefined });
export function useSiteCity() { return useContext(CityContext); }

function syncThemeColor(theme: "dark" | "light") {
  const color = theme === "dark" ? "#251f36" : "#ffffff";
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  if (metas.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
    return;
  }
  metas.forEach((meta) => {
    meta.content = color;
  });
}

function BilingualText({ zh, en }: { zh: string; en: string }) {
  const { lang, hydrated } = useSiteLang();
  if (hydrated) return <>{lang === "en" ? en : zh}</>;
  return (
    <>
      <span className="zh">{zh}</span>
      <span className="en">{en}</span>
    </>
  );
}

function persistLang(lang: SiteLang) {
  document.documentElement.lang = lang;
  const url = new URL(window.location.href);
  if (lang === "en") url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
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
    const target = next === "shanghai" ? "/shanghai" : "/metro";
    if (window.location.pathname !== target) {
      window.location.assign(target);
      return;
    }
    setCityState(next);
  }, []);

  const [lang, setLangState] = useState<SiteLang>("zh-Hant");
  const [hydrated, setHydrated] = useState(false);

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
      setHydrated(true);
      document.documentElement.lang = next;
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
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
      if (event.key === "savvy.workspace.theme") {
        const nextTheme = event.newValue === "dark" ? "dark" : "light";
        page.dataset.theme = nextTheme;
        syncThemeColor(nextTheme);
      }
    };
    window.addEventListener("storage", syncWorkspace);
    return () => window.removeEventListener("storage", syncWorkspace);
  }, [setLang]);

  return (
    <LangContext.Provider value={{ lang, hydrated, setLang }}>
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
  const mobileNavRef = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const menu = mobileNavRef.current;
      if (!menu || !menu.open) return;
      if (event.target instanceof Node && menu.contains(event.target)) return;
      menu.open = false;
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [menuOpen]);

  const workspace = [
    ["trips", "探索", "Explore"],
    ["atlas", "城市圖鑑", "Atlas"],
    ["collection", "收藏", "Collections"],
    ["journey", "遊記", "Journey"],
    ["app", "App", "App"],
  ] as const;
  const workspaceLinks = workspace.map(([route, zh, en]) => (
    <a key={route} href={`${hrefWithLang("/", lang)}#${route}`}>
      <BilingualText zh={zh} en={en} />
    </a>
  ));
  const hubs = [
    ["/metro", "台北捷運美食", "Taipei MRT"],
    ["/shanghai", "上海地鐵美食", "Shanghai Metro"],
    ["/zh-tw/travel", "旅行攻略", "Travel"],
    ["/zh-tw/posts", "城市貼文", "Posts"],
    ["/zh-tw/guides", "整理指南", "Guides"],
  ] as const;
  const hubLinks = hubs.map(([href, zh, en]) => {
    const isCurrent =
      pathname === href ||
      (href === "/zh-tw/travel" &&
        (pathname.startsWith("/zh-tw/travel/") ||
          pathname === "/en/travel" ||
          pathname.startsWith("/en/travel/"))) ||
      (href !== "/metro" && href !== "/shanghai" && pathname.startsWith(`${href}/`));
    return (
      <a key={href} href={href} aria-current={isCurrent ? "page" : undefined}>
        <BilingualText zh={zh} en={en} />
      </a>
    );
  });

  return (
    <header className="site-chrome">
      <nav className="top editorial-nav" aria-label={lang === "en" ? "Main navigation" : "主導覽"}>
        <a className="brand" href={hrefWithLang("/", lang)}>
          <img src="/icon.png" alt="" width={28} height={28} />
          Savvy
        </a>
        <div className="editorial-tabs">{workspaceLinks}</div>
        <LanguageChips />
        <details
          ref={mobileNavRef}
          className="mobile-nav"
          onToggle={(event) => setMenuOpen(event.currentTarget.open)}
          onKeyDown={(event) => {
            const menu = event.currentTarget;
            if (event.key !== "Escape" || !menu.open) return;
            menu.open = false;
            menu.querySelector("summary")?.focus();
          }}
        >
          <summary aria-label={lang === "en" ? "Menu" : "選單"}>
            <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true" focusable="false">
              <path
                d="M1 1h16M1 7h16M1 13h16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </summary>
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
    </header>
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
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const update = () => {
      const current = document.documentElement.dataset.theme;
      setDark(current === "dark");
      if (current === "dark" || current === "light") syncThemeColor(current);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    syncThemeColor(theme);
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
        <a href="/metro" lang="zh-Hant">台北捷運美食</a>
        <a href="/shanghai" lang="zh-Hant">上海地鐵美食</a>
        <a href={hrefWithLang("/privacy", lang)}>Savvy Privacy Policy</a>
        <a href={hrefWithLang("/support", lang)}>Savvy Support</a>
      </nav>
      <button type="button" className="chip editorial-theme" role="switch" aria-checked={dark} onClick={toggleTheme}>
        <BilingualText zh="深色模式" en="Dark mode" />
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
          data-testid="osm-attribution"
        >
          Map data © OpenStreetMap contributors
        </a>
      </p>
    </footer>
  );
}
