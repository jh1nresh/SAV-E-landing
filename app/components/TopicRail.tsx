"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { exploreTopics } from "../../lib/explore-topics.mjs";

type Picks = ReturnType<typeof exploreTopics>;

export default function TopicRail({ picks }: { picks: Picks }) {
  const router = useRouter();
  // Re-evaluate publication dates and campaign windows for tabs left open.
  useEffect(() => {
    const interval = 15 * 60 * 1000;
    let lastCheck = Date.now();
    const refresh = () => {
      if (document.hidden || Date.now() - lastCheck < interval) return;
      lastCheck = Date.now();
      router.refresh();
    };
    const timer = window.setInterval(refresh, interval);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const [first, setFirst] = useState(0);
  const [direction, setDirection] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touch = useRef<{x:number; y:number} | null>(null);
  const count = picks.topics.length;
  const stopped = reduced || paused;
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (stopped || hover || direction) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setDirection(1);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [stopped, hover, direction]);

  function advance(step: number) {
    setFirst(i => (i + count + step) % count);
    setDirection(0);
  }
  function move(step: number) {
    setPaused(true);
    if (reduced) advance(step);
    else if (!direction) setDirection(step);
  }

  // Move one card at a time, rotating the array only when the slide settles.
  // No duplicate links or animated rewind at the end of the list.
  const start = (first + count + Math.min(direction, 0)) % count;
  const ordered = picks.topics.slice(start).concat(picks.topics.slice(0, start));
  return (
    <section className="fh-topics" aria-label={picks.title}>
      <div className="topic-toolbar">
        <h2>
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m2 18 7-7 4 4 9-10m-7 0h7v7"/>
          </svg>{picks.title}
        </h2>
        <div>
          <span>{first + 1} / {count}</span>
          {!reduced && <button type="button" aria-label={paused ? picks.play : picks.pause} onClick={() => setPaused(v => !v)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={paused ? "M4 2 14 8 4 14Z" : "M3 2h3v12H3zm7 0h3v12h-3z"}/>
            </svg>
          </button>}
          {[-1, 1].map(step => <button type="button" key={step} aria-label={step < 0 ? picks.previous : picks.next} onClick={() => move(step)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={step < 0 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"}/>
            </svg>
          </button>)}
        </div>
      </div>
      <div className="topic-window" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        onFocus={() => setPaused(true)}
        onTouchStart={event => {
          const {clientX:x, clientY:y} = event.touches[0];
          touch.current = {x,y};
          setPaused(true);
        }}
        onTouchCancel={() => {touch.current = null;}}
        onTouchEnd={event => {
          const from = touch.current;
          touch.current = null;
          if (!from) return;
          const dx = from.x - event.changedTouches[0].clientX;
          if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(from.y - event.changedTouches[0].clientY)) move(Math.sign(dx));
        }}>
        <div className="topic-track" data-slide={direction} onAnimationEnd={e => {
          if (e.target === e.currentTarget) advance(direction);
        }}>
          {ordered.map(({href, image, label, tag, action, kind}) =>
            <article key={href} className="topic-story" data-kind={kind}>
              {image && <img src={image} alt="" className={image.startsWith("/posts/") ? "topic-poster" : ""}/>}
              <a className="topic-title" href={href}>
                {tag && <span>{tag}</span>}
                <h3>{label}</h3>
              </a>
              {action && <a className="topic-action" href={href+"#places"} aria-label={action+" · "+label}>
                {action}<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
              </a>}
            </article>)}
        </div>
      </div>
    </section>
  );
}
