"use client";

import type { ReactNode } from "react";
import { hrefWithLang } from "./site";
import { useSiteLang } from "./SiteChrome";

export function LangHref({
  href,
  enHref,
  className,
  testId,
  children,
}: {
  href: string;
  enHref?: string;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  const { lang } = useSiteLang();
  const target = enHref
    ? lang === "en"
      ? enHref
      : lang === "ja" || lang === "ko"
        ? hrefWithLang(enHref, lang)
        : hrefWithLang(href, lang)
    : hrefWithLang(href, lang);
  return (
    <a className={className} data-testid={testId} href={target}>
      {children}
    </a>
  );
}
