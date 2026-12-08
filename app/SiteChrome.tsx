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

function syncThemeColor(theme: "dark" | "light") {
  const color = theme === "dark" ? "#0a0a09" : "#faf9f4";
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

export function BilingualText({ zh, en }: { zh: string; en: string }) {
  const { lang, hydrated } = useSiteLang();
  if (hydrated) return <>{lang === "en" ? en : zh}</>;
  return (
    <>
      <span className="zh">{zh}</span>
      <span className="en">{en}</span>
    </>
  );
}

export function LocalizedText({ zh, en }: { zh: string; en: string }) {
  const { lang } = useSiteLang();
  return <>{lang === "en" ? en : zh}</>;
}

export function DocumentTitleSync({ zh, en }: { zh: string; en: string }) {
  const { lang } = useSiteLang();
  useEffect(() => {
    document.title = lang === "en" ? en : zh;
  }, [lang, zh, en]);
  return null;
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
      <SiteNav />
      {children}
      <SiteFooter />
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

  const primaryNav = [
    { key: "explore", href: "/explore", zh: "探索", en: "Explore" },
    { key: "metro", href: "/metro", zh: "捷運美食", en: "Metro" },
    { key: "travel", href: "/zh-tw/travel", enHref: "/en/travel", zh: "旅行攻略", en: "Travel" },
    { key: "posts", href: "/zh-tw/posts", zh: "城市貼文", en: "Posts" },
    { key: "app", href: "/#app", zh: "App", en: "App" },
  ] as const;
  const primaryLinks = primaryNav.map((item) => {
    const isCurrent =
      (item.key === "explore" && (pathname === "/explore" || pathname.startsWith("/explore/"))) ||
      (item.key === "metro" &&
        (pathname === "/metro" ||
          pathname.startsWith("/metro/") ||
          pathname === "/shanghai" ||
          pathname.startsWith("/shanghai/"))) ||
      (item.key === "travel" &&
        (pathname === "/zh-tw/travel" ||
          pathname.startsWith("/zh-tw/travel/") ||
          pathname === "/en/travel" ||
          pathname.startsWith("/en/travel/"))) ||
      (item.key === "posts" && (pathname === "/zh-tw/posts" || pathname.startsWith("/zh-tw/posts/")));
    const resolvedHref =
      "enHref" in item && lang === "en"
        ? item.enHref
        : item.key === "explore" || item.key === "metro" || item.key === "app"
          ? hrefWithLang(item.href, lang)
          : item.href;
    return (
      <a key={item.key} href={resolvedHref} aria-current={isCurrent ? "page" : undefined}>
        <BilingualText zh={item.zh} en={item.en} />
      </a>
    );
  });
  const hubs = [
    ["/explore", "創作者地圖", "Creator Map"],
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
    const resolvedHref =
      href === "/zh-tw/travel"
        ? lang === "en"
          ? "/en/travel"
          : "/zh-tw/travel"
        : href === "/explore" || href === "/metro" || href === "/shanghai"
          ? hrefWithLang(href, lang)
          : href;
    return (
      <a key={href} href={resolvedHref} aria-current={isCurrent ? "page" : undefined}>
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
        <div className="editorial-tabs">{primaryLinks}</div>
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
            {primaryLinks}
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
        <a href={hrefWithLang("/explore", lang)}>
          <BilingualText zh="無業配創作者地圖" en="Creator Map" />
        </a>
        <a href="/zh-tw/travel" lang="zh-Hant">旅行攻略</a>
        <a href="/en/travel" lang="en">Travel Guides</a>
        <a href="/zh-tw/posts" lang="zh-Hant">城市貼文</a>
        <a href="/zh-tw/guides" lang="zh-Hant">收藏整理指南（繁體中文）</a>
        <a href={hrefWithLang("/metro", lang)}>
          <BilingualText zh="台北捷運美食" en="Taipei MRT Food" />
        </a>
        <a href={hrefWithLang("/shanghai", lang)}>
          <BilingualText zh="上海地鐵美食" en="Shanghai Metro Food" />
        </a>
        <a href={hrefWithLang("/privacy", lang)}>Savvy Privacy Policy</a>
        <a href={hrefWithLang("/support", lang)}>Savvy Support</a>
      </nav>
      <nav className="editorial-social" aria-label={lang === "en" ? "Savvy social" : "Savvy 社群"}>
        <a href="https://x.com/savvysave_" aria-label="X" title="X" rel="noopener noreferrer">
          <svg aria-hidden="true" focusable="false">
            <use href="/trips/assets/savvy-social-icons.svg#x" />
          </svg>
        </a>
        <a href="https://www.instagram.com/savvysave_/" aria-label="Instagram" title="Instagram" rel="noopener noreferrer">
          <svg aria-hidden="true" focusable="false">
            <use href="/trips/assets/savvy-social-icons.svg#instagram" />
          </svg>
        </a>
        <a href="https://www.threads.com/@savvysave_" aria-label="Threads" title="Threads" rel="noopener noreferrer">
          <svg aria-hidden="true" focusable="false">
            <use href="/trips/assets/savvy-social-icons.svg#threads" />
          </svg>
        </a>
        <a
          href="https://xhslink.cn/o/19TJXmbP1bp"
          aria-label={lang === "en" ? "RedNote" : "小紅書"}
          title={lang === "en" ? "RedNote" : "小紅書"}
          rel="noopener noreferrer"
        >
          <svg className="social-rednote" aria-hidden="true" focusable="false">
            <use href="/trips/assets/savvy-social-icons.svg#xiaohongshu" />
          </svg>
        </a>
      </nav>
      <button type="button" className="chip editorial-theme" role="switch" aria-checked={dark} onClick={toggleTheme}>
        <BilingualText zh="深色模式" en="Dark mode" />
      </button>
      <a href="/about">About Savvy</a>
      <a href="/contact">Contact</a>
      <a href="/docs">Savvy API documentation</a>
      <a href="https://github.com/jh1nresh/SAV-E-landing">GitHub</a>
      <span>Savvy (savvy.jeezlabs.io) · JeezLabs</span>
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
