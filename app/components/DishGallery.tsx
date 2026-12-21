"use client";

import { foodCopy, stationLabel } from "./food-copy";
import { metroHref, type SiteLang } from "../site";
import { useRef, useState } from "react";

const dishes = [
  { slug: "dongmen", image: "04-dongmen/photos/beefnoodle" },
  { slug: "gongguan", image: "07-gongguan/photos/guabao" },
  { slug: "shuanglian", image: "03-shuanglian/photos/yuanzai" },
];

export default function DishGallery({ locale, taipei, winter }: { locale:SiteLang; taipei:string; winter:boolean }) {
  const copy = foodCopy[locale];
  const first = winter ? 2 : 0;
  const [current, setCurrent] = useState(first);
  const start = useRef<number | null>(null);
  const slide = dishes[current];
  const shift = (delta: number) => setCurrent(i => (i + delta + dishes.length) % dishes.length);

  return (
    <section className="dish-gallery" aria-label={copy.carousel}
      onTouchStart={e => { start.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (start.current === null) return;
        const distance = start.current - e.changedTouches[0].clientX;
        if (Math.abs(distance) > 45) shift(Math.sign(distance));
        start.current = null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onKeyDown={e => {
        if (e.key === "ArrowRight") shift(1);
        if (e.key === "ArrowLeft") shift(-1);
      }}>
      <a href={metroHref(locale) + "/" + slide.slug} aria-live="polite" aria-atomic="true">
        {dishes.map((item,i) => <img key={item.slug} src={"/metro/images/" + item.image + ".webp"}
          alt="" width="1080" height="608" fetchPriority={i === first ? "high" : "low"}
          className={i === current ? "shown" : ""} />)}
        <div className="dish-place">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>
          </svg>{taipei} · {stationLabel(slide.slug,locale,slide.slug)}
        </div>
        <strong>{copy.dishes[current]}<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 19 19 5 M5 5h14v14"/>
        </svg></strong>
        <span className="dish-note">{copy.illustration}</span>
      </a>
      <div className="dish-controls">
        {[-1,1].map(dir => <button key={dir} type="button" aria-label={dir < 0 ? copy.previous : copy.next} onClick={() => shift(dir)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
            <path d={dir < 0 ? "M14.5 5 7.5 12l7 7" : "m9.5 5 7 7-7 7"}/>
          </svg>
        </button>)}
      </div>
    </section>
  );
}
