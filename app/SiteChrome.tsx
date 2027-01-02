"use client";

import ReaderTitle from "./components/ReaderTitle";
import { SITE_ORIGIN } from "../lib/site-content";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  APP_STORE_URL,
  SITE_LANG_OPTIONS,
  getAppCtaCopy,
  getFeaturedBofuGuideLinks,
  contentHref,
  discoveryHref,
  metroHref,
  hrefWithLang,
  localeFromPathname,
  localePathPrefix,
  parseSiteLang,
  parseSiteLangStrict,
  pickLang,
  resolveDistinctNavigationUrl,
  resolveLocaleNavigationPath,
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

export type MultiLangProps = {
  zh: string;
  zhHans?: string;
  en: string;
  ja?: string;
  ko?: string;
};

function resolveMultiLang(props: MultiLangProps, lang: SiteLang): string {
  switch (lang) {
    case "zh-Hant":
      return props.zh;
    case "zh-Hans":
      return props.zhHans ?? props.zh;
    case "en":
      return props.en;
    case "ja":
      return props.ja ?? props.en;
    case "ko":
      return props.ko ?? props.en;
  }
}

function syncThemeColor(theme: "dark" | "light") {
  const color = theme === "dark" ? "#0a0a0a" : "#ffffff";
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

export function BilingualText(props: MultiLangProps & { headline?: boolean }) {
  const { lang } = useSiteLang();
  const text = resolveMultiLang(props, lang);
  return props.headline ? <ReaderTitle title={text} /> : <>{text}</>;
}

export const LocalizedText = BilingualText;

export function DocumentTitleSync(props: MultiLangProps) {
  const { lang } = useSiteLang();
  const { zh, zhHans, en, ja, ko } = props;
  useEffect(() => {
    const expected = resolveMultiLang({ zh, zhHans, en, ja, ko }, lang);
    const apply = () => {
      if (document.title !== expected) {
        document.title = expected;
      }
    };
    apply();
    if (typeof MutationObserver === "undefined" || !document.head) return;
    // Next.js 16 async generateMetadata() can stream <title> after client hydration,
    // clobbering the translated document.title; keep it synchronized while mounted.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [lang, zh, zhHans, en, ja, ko]);
  return null;
}

function persistLang(lang: SiteLang) {
  document.documentElement.lang = lang;
  const url = new URL(window.location.href);
  if (lang === "zh-Hant") url.searchParams.delete("lang");
  else url.searchParams.set("lang", lang);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The food rewrite exposes /discover/<locale> during SSR and the public path in the browser.
  const routeDefaultLang: SiteLang = (pathname.startsWith("/discover/")
    ? parseSiteLangStrict(pathname.slice("/discover/".length))
    : localeFromPathname(pathname)) ?? "zh-Hant";
  const [lang, setLangState] = useState<SiteLang>(routeDefaultLang);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const read = (): SiteLang => {
      const param = parseSiteLangStrict(new URLSearchParams(window.location.search).get("lang"));
      if (param) return param;
      return localeFromPathname(window.location.pathname) ?? "zh-Hant";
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
    try {
      localStorage.setItem("savvy.workspace.locale", next);
    } catch {}
    const navigateTo = (targetUrl: string) => {
      const distinct = resolveDistinctNavigationUrl(window.location.href, targetUrl);
      if (distinct) {
        window.location.assign(distinct);
        return;
      }
      setLangState(next);
      persistLang(next);
    };
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "food" && (currentPath === "/" || currentPath === localePathPrefix(lang))) {
      navigateTo(`${next === "zh-Hant" ? "/" : localePathPrefix(next)}?view=food`);
      return;
    }
    if (currentPath === "/shanghai" && next !== "zh-Hant") {
      navigateTo(contentHref(currentPath, next));
      return;
    }
    if (currentPath === "/metro" || currentPath.startsWith("/metro/")) {
      navigateTo(metroHref(next) + currentPath.slice(6) + window.location.hash);
      return;
    }
    if (/^\/(?:zh-tw\/posts|place|explore\/[^/]+)(?:\/|$)/.test(currentPath)) {
      navigateTo(hrefWithLang(currentPath + window.location.search + window.location.hash, next));
      return;
    }
    const alternates: Partial<Record<SiteLang, string>> = {};
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')
      .forEach((linkEl) => {
        const hrefLang = parseSiteLangStrict(linkEl.getAttribute("hreflang"));
        if (!hrefLang || !linkEl.href) return;
        try {
          const parsed = new URL(linkEl.href, window.location.origin);
          if (parsed.origin === window.location.origin || parsed.origin === SITE_ORIGIN) {
            alternates[hrefLang] = parsed.pathname;
          }
        } catch {}
      });
    const navPath = resolveLocaleNavigationPath(currentPath, next, alternates);
    if (navPath) {
      navigateTo(`${navPath}${window.location.hash}`);
      return;
    }
    setLangState(next);
    persistLang(next);
  }, [lang]);

  useEffect(() => {
    const page = document.documentElement;
    if (!page.hasAttribute("data-atlas-metro")) return;
    const syncWorkspace = (event: StorageEvent) => {
      if (event.key === "savvy.workspace.locale") {
        const next = parseSiteLang(event.newValue);
        setLangState(next);
        persistLang(next);
      }
      if (event.key === "savvy.workspace.theme") {
        const nextTheme = event.newValue === "dark" ? "dark" : "light";
        page.dataset.theme = nextTheme;
        syncThemeColor(nextTheme);
      }
    };
    window.addEventListener("storage", syncWorkspace);
    return () => window.removeEventListener("storage", syncWorkspace);
  }, []);

  return (
    <LangContext.Provider value={{ lang, hydrated, setLang }}>
      {pathname !== "/earlyaccess" && <SiteNav />}
      {children}
      {pathname !== "/earlyaccess" && <SiteFooter />}
    </LangContext.Provider>
  );
}

const NAV_ARIA = {
  home: {
    "zh-Hant": "Savvy 首頁",
    "zh-Hans": "Savvy 首页",
    en: "Savvy home",
    ja: "Savvy ホーム",
    ko: "Savvy 홈",
  },
  mainNav: {
    "zh-Hant": "主導覽",
    "zh-Hans": "主导航",
    en: "Main navigation",
    ja: "メインナビゲーション",
    ko: "기본 탐색",
  },
  menu: {
    "zh-Hant": "選單",
    "zh-Hans": "菜单",
    en: "Menu",
    ja: "メニュー",
    ko: "메뉴",
  },
  darkMode: {
    "zh-Hant": "深色模式",
    "zh-Hans": "深色模式",
    en: "Dark mode",
    ja: "ダークモード",
    ko: "다크 모드",
  },
  language: {
    "zh-Hant": "語言",
    "zh-Hans": "语言",
    en: "Language",
    ja: "言語",
    ko: "언어",
  },
  resources: {
    "zh-Hant": "Savvy 資源",
    "zh-Hans": "Savvy 资源",
    en: "Savvy resources",
    ja: "Savvy リソース",
    ko: "Savvy 리소스",
  },
  social: {
    "zh-Hant": "Savvy 社群",
    "zh-Hans": "Savvy 社区",
    en: "Savvy social",
    ja: "Savvy SNS",
    ko: "Savvy 소셜",
  },
  rednote: {
    "zh-Hant": "小紅書",
    "zh-Hans": "小红书",
    en: "RedNote",
    ja: "RED（小紅書）",
    ko: "샤오홍슈",
  },
} as const;

function useThemeMode() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const update = () => {
      const current = document.documentElement.dataset.theme;
      const isDark = current === "dark";
      setDark(isDark);
      if (current === "dark" || current === "light") syncThemeColor(current);
      else syncThemeColor("light");
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const toggleTheme = useCallback(() => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    syncThemeColor(next);
    setDark(next === "dark");
    try {
      localStorage.setItem("savvy.workspace.theme", next);
    } catch {}
  }, []);

  return { dark, toggleTheme };
}

function SiteNav() {
  const { lang } = useSiteLang();
  const { dark, toggleTheme } = useThemeMode();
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

  const homeHref = lang === "zh-Hant" ? "/" : localePathPrefix(lang);
  const [foodView, setFoodView] = useState(false);
  useEffect(() => {
    setFoodView(pathname === homeHref && new URLSearchParams(window.location.search).get("view") === "food");
  }, [pathname, homeHref]);

  const primaryNav = [
    { key: "explore", href: discoveryHref(lang), zh: "探索", zhHans: "探索", en: "Explore", ja: "探索", ko: "탐색" },
    { key: "metro", href: metroHref(lang), zh: "捷運美食", zhHans: "地铁美食", en: "Metro", ja: "駅グルメ", ko: "역 맛집" },
    { key: "travel", href: `${localePathPrefix(lang)}/travel`, zh: "旅行攻略", zhHans: "旅行攻略", en: "Travel", ja: "旅ガイド", ko: "여행" },
    { key: "posts", href: hrefWithLang("/zh-tw/posts", lang), zh: "城市貼文", zhHans: "城市贴文", en: "Posts", ja: "街ポスト", ko: "포스트" },
  ] as const;
  const primaryLinks = primaryNav.map((item) => {
    const isCurrent =
      (item.key === "explore" &&
        (foodView ||
          pathname.startsWith("/discover/") ||
          pathname === "/explore" ||
          pathname.startsWith("/explore/") ||
          pathname.startsWith("/place/"))) ||
      (item.key === "metro" &&
        (pathname === "/metro" ||
          pathname.startsWith("/metro/") ||
          pathname === "/shanghai" ||
          pathname.startsWith("/shanghai/") ||
          /^\/(?:zh-cn|en|ja|ko)\/metro(?:\/|$)/.test(pathname))) ||
      (item.key === "travel" &&
        /^\/(?:zh-tw|zh-cn|en|ja|ko)\/travel(?:\/|$)/.test(pathname)) ||
      (item.key === "posts" && (pathname === "/zh-tw/posts" || pathname.startsWith("/zh-tw/posts/")));
    return (
      <a key={item.key} href={item.href} aria-current={isCurrent ? "page" : undefined}>
        <BilingualText zh={item.zh} zhHans={item.zhHans} en={item.en} ja={item.ja} ko={item.ko} />
      </a>
    );
  });

  const darkLabel = pickLang(NAV_ARIA.darkMode, lang);

  return (
    <header className="site-chrome">
      <nav className="top editorial-nav" aria-label={pickLang(NAV_ARIA.mainNav, lang)}>
        <a className="brand" href={homeHref} aria-label={pickLang(NAV_ARIA.home, lang)}>
          <img className="brand-icon" src="/icon.png" alt="" width={28} height={28} />
          <img className="brand-wordmark" src="/assets/savvy-wordmark.webp" alt="Savvy" width={66} height={22} />
        </a>
        <div className="editorial-tabs">{primaryLinks}</div>
        <div className="header-actions">
          <LanguageSelector />
          <button
            type="button"
            className="header-theme-btn theme-switch"
            role="switch"
            aria-checked={dark}
            aria-label={darkLabel}
            title={darkLabel}
            onClick={toggleTheme}
          >
            <svg className="icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
              <path
                d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg className="icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
              <path
                d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <a className="header-cta app-download" href={APP_STORE_URL} data-swap="appstore-url" data-cta-surface="header_nav" target="_blank" rel="noopener noreferrer">
            {getAppCtaCopy(lang).navbarLabel}
          </a>
        </div>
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
          <summary aria-label={pickLang(NAV_ARIA.menu, lang)}>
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
            <button
              type="button"
              className="mobile-nav-theme"
              role="switch"
              aria-checked={dark}
              onClick={toggleTheme}
            >
              <span>{darkLabel}</span>
              <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
            </button>
          </div>
        </details>
      </nav>
    </header>
  );
}

function LanguageSelector() {
  const { lang, hydrated, setLang } = useSiteLang();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentOption =
    SITE_LANG_OPTIONS.find((opt) => opt.code === lang) ?? SITE_LANG_OPTIONS[0];
  const langAriaLabel = pickLang(NAV_ARIA.language, lang);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        containerRef.current.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const activeIdx = SITE_LANG_OPTIONS.findIndex((opt) => opt.code === lang);
      const targetIdx = activeIdx >= 0 ? activeIdx : 0;
      window.requestAnimationFrame(() => optionRefs.current[targetIdx]?.focus());
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = SITE_LANG_OPTIONS.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      optionRefs.current[(index + 1) % count]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      optionRefs.current[(index - 1 + count) % count]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      optionRefs.current[count - 1]?.focus();
    }
  }

  function selectLanguage(code: SiteLang) {
    setOpen(false);
    setLang(code);
    triggerRef.current?.focus();
  }

  return (
    <div className="chips lang-switcher" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="chip lang-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="site-lang-menu"
        aria-label={`${langAriaLabel}: ${currentOption.label}`}
        data-lang-trigger=""
        data-lang-hydrated={hydrated ? "true" : "false"}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
      >
        <svg
          className="lang-globe"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M2.5 12h19M12 2.5c2.7 2.8 4.2 6 4.2 9.5s-1.5 6.7-4.2 9.5c-2.7-2.8-4.2-6-4.2-9.5s1.5-6.7 4.2-9.5z"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
        <span className="lang-label-full">{currentOption.label}</span>
        <span className="lang-label-short" aria-hidden="true">
          {currentOption.shortLabel}
        </span>
        <svg
          className="lang-chevron"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M3 4.5 6 7.5 9 4.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <ul
          id="site-lang-menu"
          className="lang-menu"
          role="listbox"
          aria-label={langAriaLabel}
        >
          {SITE_LANG_OPTIONS.map((opt, index) => {
            const active = lang === opt.code;
            return (
              <li key={opt.code} role="none">
                <button
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-l={opt.code}
                  lang={opt.code}
                  className="lang-option"
                  onClick={() => selectLanguage(opt.code)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                >
                  <span>{opt.label}</span>
                  {active && (
                    <span className="lang-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SiteFooter() {
  const { lang } = useSiteLang();

  return (
    <footer className="site">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <a
            className="brand site-footer-logo"
            href={lang === "zh-Hant" ? "/" : localePathPrefix(lang)}
            aria-label={pickLang(NAV_ARIA.home, lang)}
          >
            <img className="brand-icon" src="/icon.png" alt="" width={22} height={22} />
            <img className="brand-wordmark" src="/assets/savvy-wordmark.webp" alt="Savvy" width={54} height={18} />
          </a>

          <nav className="editorial-social" aria-label={pickLang(NAV_ARIA.social, lang)}>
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
              aria-label={pickLang(NAV_ARIA.rednote, lang)}
              title={pickLang(NAV_ARIA.rednote, lang)}
              rel="noopener noreferrer"
            >
              <svg className="social-rednote" aria-hidden="true" focusable="false">
                <use href="/trips/assets/savvy-social-icons.svg#xiaohongshu" />
              </svg>
            </a>
          </nav>

          <div className="site-footer-meta">
            <span>Savvy (savvy.jeezlabs.io) · JeezLabs</span>
            <p className="site-footer-osm">
              <a
                href="https://www.openstreetmap.org/copyright"
                rel="noopener noreferrer"
                data-testid="osm-attribution"
              >
                Map data © OpenStreetMap contributors
              </a>
            </p>
          </div>
        </div>

        <nav className="editorial-links site-footer-cols" aria-label={pickLang(NAV_ARIA.resources, lang)}>
          <div className="site-footer-col">
            <p className="site-footer-col-title">
              <BilingualText zh="探索地圖" zhHans="探索地图" en="Explore" ja="探索" ko="탐색" />
            </p>
            <a href={lang === "zh-Hant" ? "/app" : `${localePathPrefix(lang)}/app`}>
              <BilingualText
                zh="Savvy iOS App"
                zhHans="Savvy iOS App"
                en="Savvy iOS App"
                ja="Savvy iOS アプリ"
                ko="Savvy iOS 앱"
              />
            </a>
            <a href={hrefWithLang("/explore", lang)}>
              <BilingualText
                zh="無業配創作者地圖"
                zhHans="无广创作者地图"
                en="Creator Map"
                ja="広告なしマップ"
                ko="광고 없는 지도"
              />
            </a>
            <a href={metroHref(lang)}>
              <BilingualText
                zh="台北捷運美食"
                zhHans="台北捷运美食"
                en="Taipei MRT Food"
                ja="台北MRTグルメ"
                ko="타이베이 MRT 맛집"
              />
            </a>
            <a href={contentHref("/shanghai", lang)}>
              <BilingualText
                zh="上海地鐵美食"
                zhHans="上海地铁美食"
                en="Shanghai Metro Food"
                ja="上海地下鉄グルメ"
                ko="상하이 지하철 맛집"
              />
            </a>
            <a href={hrefWithLang("/explore?tab=planner", lang)}>
              <BilingualText
                zh="行程工作台"
                zhHans="行程工作台"
                en="Trip Planner"
                ja="旅程プランナー"
                ko="여행 플래너"
              />
            </a>
            <a href={hrefWithLang("/docs", lang)}>
              <BilingualText
                zh="Savvy API 文件"
                zhHans="Savvy API 文档"
                en="Savvy API documentation"
                ja="Savvy API ドキュメント"
                ko="Savvy API 문서"
              />
            </a>
          </div>

          <div className="site-footer-col">
            <p className="site-footer-col-title">
              <BilingualText zh="攻略指南" zhHans="攻略指南" en="Guides" ja="ガイド" ko="가이드" />
            </p>
            <a href="/zh-tw/travel" lang="zh-Hant">旅行攻略（繁中）</a>
            <a href="/zh-cn/travel" lang="zh-Hans">旅行攻略（简中）</a>
            <a href="/en/travel" lang="en">Travel Guides</a>
            <a href="/ja/travel" lang="ja">旅行ガイド</a>
            <a href="/ko/travel" lang="ko">여행 가이드</a>
            <a href={hrefWithLang("/zh-tw/posts", lang)}>
              <BilingualText zh="城市貼文" zhHans="城市贴文" en="City Posts" ja="街ポスト" ko="도시 포스트" />
            </a>
            <a href={`${localePathPrefix(lang)}/guides`}>
              <BilingualText
                zh="收藏整理指南"
                zhHans="收藏整理指南"
                en="Saving Guides"
                ja="保存・整理ガイド"
                ko="저장·정리 가이드"
              />
            </a>
            {getFeaturedBofuGuideLinks(lang).map((item) => (
              <a key={item.href} href={item.href} lang={item.lang}>
                {item.label}
              </a>
            ))}
          </div>

          <div className="site-footer-col">
            <p className="site-footer-col-title">
              <BilingualText zh="關於與條款" zhHans="关于与条款" en="Company & Legal" ja="運営・規約" ko="정보 및 약관" />
            </p>
            <a href={hrefWithLang("/about", lang)}>
              <BilingualText zh="關於 Savvy" zhHans="关于 Savvy" en="About Savvy" ja="Savvy について" ko="Savvy 소개" />
            </a>
            <a href={hrefWithLang("/contact", lang)}>
              <BilingualText zh="聯絡我們" zhHans="联系我们" en="Contact" ja="お問い合わせ" ko="문의하기" />
            </a>
            <a href={hrefWithLang("/support", lang)}>
              <BilingualText
                zh="Savvy 支援"
                zhHans="Savvy 支持"
                en="Savvy Support"
                ja="Savvy サポート"
                ko="Savvy 고객지원"
              />
            </a>
            <a href={hrefWithLang("/privacy", lang)}>
              <BilingualText
                zh="Savvy 隱私權政策"
                zhHans="Savvy 隐私政策"
                en="Savvy Privacy Policy"
                ja="Savvy プライバシーポリシー"
                ko="Savvy 개인정보처리방침"
              />
            </a>
            <a href={hrefWithLang("/terms", lang)}>
              <BilingualText
                zh="Savvy 服務條款"
                zhHans="Savvy 服务条款"
                en="Savvy Terms of Use"
                ja="Savvy 利用規約"
                ko="Savvy 이용약관"
              />
            </a>
            <a href="https://github.com/jh1nresh/SAV-E-landing">GitHub</a>
          </div>
        </nav>
      </div>
    </footer>
  );
}
