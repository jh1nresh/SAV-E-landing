"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { pickLang, type SiteLang } from "../site";
import type { LangMap } from "./landing-data";

interface ConveyorItem {
  id: string;
  kind: "orb" | "pill";
  lane: -1 | 0 | 1;
  initialP: number;
  icon: "ig" | "threads" | "rednote" | "link" | "bookmark";
  rawLabel?: LangMap;
  placeName?: LangMap;
  meta?: string;
  photo: string;
}

const CONVEYOR_ITEMS: ReadonlyArray<ConveyorItem> = [
  {
    id: "orb-beefnoodle",
    kind: "orb",
    lane: -1,
    initialP: 0.04,
    icon: "ig",
    photo: "/metro/images/04-dongmen/photos/beefnoodle.webp",
  },
  {
    id: "pill-dtf",
    kind: "pill",
    lane: 1,
    initialP: 0.16,
    icon: "bookmark",
    rawLabel: {
      "zh-Hant": "IG 珍藏夾",
      "zh-Hans": "IG 收藏夹",
      en: "IG Saved",
      ja: "IG 保存済み",
      ko: "IG 저장함",
    },
    placeName: {
      "zh-Hant": "鼎泰豐",
      "zh-Hans": "鼎泰丰",
      en: "Din Tai Fung",
      ja: "鼎泰豊",
      ko: "딘타이펑",
    },
    meta: "3m",
    photo: "/metro/images/04-dongmen/photos/dtf.webp",
  },
  {
    id: "orb-danbing",
    kind: "orb",
    lane: 0,
    initialP: 0.29,
    icon: "threads",
    photo: "/metro/images/06-shilin/photos/danbing.webp",
  },
  {
    id: "pill-mango",
    kind: "pill",
    lane: -1,
    initialP: 0.42,
    icon: "rednote",
    rawLabel: {
      "zh-Hant": "小紅書連結",
      "zh-Hans": "小红书链接",
      en: "RedNote Link",
      ja: "小紅書リンク",
      ko: "샤오홍슈 링크",
    },
    placeName: {
      "zh-Hant": "思慕昔冰",
      "zh-Hans": "思慕昔冰",
      en: "Smoothie Ice",
      ja: "思慕昔氷",
      ko: "스무시 빙수",
    },
    meta: "2m",
    photo: "/metro/images/04-dongmen/photos/mango.webp",
  },
  {
    id: "orb-jiajia",
    kind: "orb",
    lane: 1,
    initialP: 0.55,
    icon: "rednote",
    photo: "/metro/images/shanghai/03-shanghai-jingan-temple/photos/jiajia.webp",
  },
  {
    id: "pill-scallion",
    kind: "pill",
    lane: 0,
    initialP: 0.68,
    icon: "threads",
    rawLabel: {
      "zh-Hant": "Threads 貼文",
      "zh-Hans": "Threads 帖子",
      en: "Threads Post",
      ja: "Threads 投稿",
      ko: "Threads 글",
    },
    placeName: {
      "zh-Hant": "天津蔥抓餅",
      "zh-Hans": "天津葱抓饼",
      en: "Scallion Pie",
      ja: "天津葱抓餅",
      ko: "천진 총좌빙",
    },
    meta: "4m",
    photo: "/metro/images/04-dongmen/photos/scallion.webp",
  },
  {
    id: "orb-dusche",
    kind: "orb",
    lane: -1,
    initialP: 0.81,
    icon: "link",
    photo: "/metro/images/shanghai/03-shanghai-jingan-temple/photos/dusche.webp",
  },
  {
    id: "pill-wukang",
    kind: "pill",
    lane: 1,
    initialP: 0.93,
    icon: "link",
    rawLabel: {
      "zh-Hant": "網頁食記",
      "zh-Hans": "网页食记",
      en: "Web Article",
      ja: "Web記事",
      ko: "웹 아티클",
    },
    placeName: {
      "zh-Hant": "武康路咖啡",
      "zh-Hans": "武康路咖啡",
      en: "Wukang Café",
      ja: "武康路カフェ",
      ko: "우캉루 카페",
    },
    meta: "3m",
    photo: "/trips/news-assets/wukang-wide.webp",
  },
];

const TOGGLE_LABELS = {
  pause: {
    "zh-Hant": "暫停流動畫廊",
    "zh-Hans": "暂停流动展示",
    en: "Pause conveyor animation",
    ja: "アニメーションを一時停止",
    ko: "애니메이션 일시 정지",
  },
  play: {
    "zh-Hant": "播放流動畫廊",
    "zh-Hans": "播放流动展示",
    en: "Play conveyor animation",
    ja: "アニメーションを再生",
    ko: "애니메이션 재생",
  },
} as const;

const MIN_TRACK_WIDTH = 920;

function computeInitialStyle(item: ConveyorItem): CSSProperties {
  const dx = (item.initialP - 0.5) * 2;
  const spread = 0.4 + 0.6 * dx * dx;
  const deltaP = item.initialP - 0.5;
  const topPct = 50 + item.lane * 31 * spread;
  const rot = item.kind === "pill" ? item.lane * dx * 10 : 0;
  return {
    left: `calc(50% + ${deltaP.toFixed(4)} * max(100%, ${MIN_TRACK_WIDTH}px))`,
    top: `${topPct.toFixed(2)}%`,
    transform: `translate3d(-50%, -50%, 0) rotate(${rot.toFixed(2)}deg)`,
  };
}

const CONVEYOR_SOCIAL_PATHS = {
  ig: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  threads:
    "M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z",
  rednote:
    "M22.405 9.879c.002.016.01.02.07.019h.725a.797.797 0 0 0 .78-.972.794.794 0 0 0-.884-.618.795.795 0 0 0-.692.794c0 .101-.002.666.001.777zm-11.509 4.808c-.203.001-1.353.004-1.685.003a2.528 2.528 0 0 1-.766-.126.025.025 0 0 0-.03.014L7.7 16.127a.025.025 0 0 0 .01.032c.111.06.336.124.495.124.66.01 1.32.002 1.981 0 .01 0 .02-.006.023-.015l.712-1.545a.025.025 0 0 0-.024-.036zM.477 9.91c-.071 0-.076.002-.076.01a.834.834 0 0 0-.01.08c-.027.397-.038.495-.234 3.06-.012.24-.034.389-.135.607-.026.057-.033.042.003.112.046.092.681 1.523.787 1.74.008.015.011.02.017.02.008 0 .033-.026.047-.044.147-.187.268-.391.371-.606.306-.635.44-1.325.486-1.706.014-.11.021-.22.03-.33l.204-2.616.022-.293c.003-.029 0-.033-.03-.034zm7.203 3.757a1.427 1.427 0 0 1-.135-.607c-.004-.084-.031-.39-.235-3.06a.443.443 0 0 0-.01-.082c-.004-.011-.052-.008-.076-.008h-1.48c-.03.001-.034.005-.03.034l.021.293c.076.982.153 1.964.233 2.946.05.4.186 1.085.487 1.706.103.215.223.419.37.606.015.018.037.051.048.049.02-.003.742-1.642.804-1.765.036-.07.03-.055.003-.112zm3.861-.913h-.872a.126.126 0 0 1-.116-.178l1.178-2.625a.025.025 0 0 0-.023-.035l-1.318-.003a.148.148 0 0 1-.135-.21l.876-1.954a.025.025 0 0 0-.023-.035h-1.56c-.01 0-.02.006-.024.015l-.926 2.068c-.085.169-.314.634-.399.938a.534.534 0 0 0-.02.191.46.46 0 0 0 .23.378.981.981 0 0 0 .46.119h.59c.041 0-.688 1.482-.834 1.972a.53.53 0 0 0-.023.172.465.465 0 0 0 .23.398c.15.092.342.12.475.12l1.66-.001c.01 0 .02-.006.023-.015l.575-1.28a.025.025 0 0 0-.024-.035zm-6.93-4.937H3.1a.032.032 0 0 0-.034.033c0 1.048-.01 2.795-.01 6.829 0 .288-.269.262-.28.262h-.74c-.04.001-.044.004-.04.047.001.037.465 1.064.555 1.263.01.02.03.033.051.033.157.003.767.009.938-.014.153-.02.3-.06.438-.132.3-.156.49-.419.595-.765.052-.172.075-.353.075-.533.002-2.33 0-4.66-.007-6.991a.032.032 0 0 0-.032-.032zm11.784 6.896c0-.014-.01-.021-.024-.022h-1.465c-.048-.001-.049-.002-.05-.049v-4.66c0-.072-.005-.07.07-.07h.863c.08 0 .075.004.075-.074V8.393c0-.082.006-.076-.08-.076h-3.5c-.064 0-.075-.006-.075.073v1.445c0 .083-.006.077.08.077h.854c.075 0 .07-.004.07.07v4.624c0 .095.008.084-.085.084-.37 0-1.11-.002-1.304 0-.048.001-.06.03-.06.03l-.697 1.519s-.014.025-.008.036c.006.01.013.008.058.008 1.748.003 3.495.002 5.243.002.03-.001.034-.006.035-.033v-1.539zm4.177-3.43c0 .013-.007.023-.02.024-.346.006-.692.004-1.037.004-.014-.002-.022-.01-.022-.024-.005-.434-.007-.869-.01-1.303 0-.072-.006-.071.07-.07l.733-.003c.041 0 .081.002.12.015.093.025.16.107.165.204.006.431.002 1.153.001 1.153zm2.67.244a1.953 1.953 0 0 0-.883-.222h-.18c-.04-.001-.04-.003-.042-.04V10.21c0-.132-.007-.263-.025-.394a1.823 1.823 0 0 0-.153-.53 1.533 1.533 0 0 0-.677-.71 2.167 2.167 0 0 0-1-.258c-.153-.003-.567 0-.72 0-.07 0-.068.004-.068-.065V7.76c0-.031-.01-.041-.046-.039H17.93s-.016 0-.023.007c-.006.006-.008.012-.008.023v.546c-.008.036-.057.015-.082.022h-.95c-.022.002-.028.008-.03.032v1.481c0 .09-.004.082.082.082h.913c.082 0 .072.128.072.128V11.19s.003.117-.06.117h-1.482c-.068 0-.06.082-.06.082v1.445s-.01.068.064.068h1.457c.082 0 .076-.006.076.079v3.225c0 .088-.007.081.082.081h1.43c.09 0 .082.007.082-.08v-3.27c0-.029.006-.035.033-.035l2.323-.003c.098 0 .191.02.28.061a.46.46 0 0 1 .274.407c.008.395.003.79.003 1.185 0 .259-.107.367-.33.367h-1.218c-.023.002-.029.008-.028.033.184.437.374.871.57 1.303a.045.045 0 0 0 .04.026c.17.005.34.002.51.003.15-.002.517.004.666-.01a2.03 2.03 0 0 0 .408-.075c.59-.18.975-.698.976-1.313v-1.981c0-.128-.01-.254-.034-.38 0 .078-.029-.641-.724-.998z",
} as const;

function RawIcon({ kind, compact = false }: { kind: ConveyorItem["icon"]; compact?: boolean }) {
  const xhsMaskId = `${useId().replace(/:/g, "")}-cxhs`;

  if (kind === "ig") {
    const size = compact ? 13 : 19;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d={CONVEYOR_SOCIAL_PATHS.ig} />
      </svg>
    );
  }
  if (kind === "threads") {
    const size = compact ? 13 : 19;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d={CONVEYOR_SOCIAL_PATHS.threads} />
      </svg>
    );
  }
  if (kind === "rednote") {
    const size = compact ? 15 : 21;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <mask id={xhsMaskId}>
            <rect x="0" y="0" width="24" height="24" fill="#ffffff" />
            <g transform="translate(2.4 2.4) scale(0.8)">
              <path d={CONVEYOR_SOCIAL_PATHS.rednote} fill="#000000" />
            </g>
          </mask>
        </defs>
        <rect
          x="1"
          y="1"
          width="22"
          height="22"
          rx="5.5"
          fill="currentColor"
          mask={`url(#${xhsMaskId})`}
        />
      </svg>
    );
  }
  if (kind === "bookmark") {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  const size = compact ? 14 : 18;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function PinCheckSvg() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 8.5 6.5 12 13 4.5" />
    </svg>
  );
}

export function LinksToPinsConveyor({ lang }: { lang: SiteLang }) {
  const uid = useId().replace(/:/g, "");
  const topWashId = `${uid}-top-wash`;
  const botWashId = `${uid}-bot-wash`;
  const edgeGradId = `${uid}-edge-grad`;
  const edgeMaskId = `${uid}-edge-mask`;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);
  const beforeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const afterRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [isPaused, setIsPaused] = useState(false);
  const pausedRef = useRef(false);
  const syncLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    pausedRef.current = isPaused;
    syncLoopRef.current?.();
  }, [isPaused]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = CONVEYOR_ITEMS.map((item) => ({
      p: item.initialP,
      lane: item.lane,
      kind: item.kind,
      crossed: item.initialP >= 0.5,
    }));

    let stageW = stage.clientWidth || 960;
    let stageH = stage.clientHeight || 292;
    let isVisible = true;
    let isReduced = mq.matches;
    let isHidden = document.hidden;

    let rafId = 0;
    let pulseTimer: number | null = null;
    let lastTs = performance.now();

    // Switch SSR percentage positioning once to zero-origin GPU translate3d
    for (let i = 0; i < state.length; i += 1) {
      const bNode = beforeRefs.current[i];
      const aNode = afterRefs.current[i];
      if (bNode) {
        bNode.style.left = "0px";
        bNode.style.top = "0px";
      }
      if (aNode) {
        aNode.style.left = "0px";
        aNode.style.top = "0px";
      }
    }

    function positionNodes(dt: number) {
      const W = stageW;
      const H = stageH;
      const trackW = Math.max(W, MIN_TRACK_WIDTH);
      const offsetX = (W - trackW) * 0.5;
      const speed = dt > 0 ? 1 / 21 : 0;

      for (let i = 0; i < state.length; i += 1) {
        const n = state[i];
        if (speed > 0) {
          n.p += dt * speed;
          if (n.p > 1.07) {
            n.p = -0.07;
            n.crossed = false;
          }
          if (!n.crossed && n.p >= 0.5) {
            n.crossed = true;
            if (beamRef.current && !isReduced) {
              beamRef.current.classList.add("is-crossing");
              if (pulseTimer !== null) window.clearTimeout(pulseTimer);
              pulseTimer = window.setTimeout(() => {
                beamRef.current?.classList.remove("is-crossing");
              }, 320);
            }
          }
        }

        const dx = (n.p - 0.5) * 2;
        const spread = 0.4 + 0.6 * dx * dx;
        const x = offsetX + n.p * trackW;
        const y = H * 0.5 + n.lane * (H * 0.31) * spread;
        const rot = n.kind === "pill" ? n.lane * dx * 10 : 0;
        const tf = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg)`;

        const bNode = beforeRefs.current[i];
        const aNode = afterRefs.current[i];
        if (bNode) bNode.style.transform = tf;
        if (aNode) aNode.style.transform = tf;
      }
    }

    function frame(now: number) {
      rafId = 0;
      if (isReduced || !isVisible || isHidden || pausedRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      positionNodes(dt);
      rafId = window.requestAnimationFrame(frame);
    }

    function syncLoop() {
      const shouldRun = !isReduced && isVisible && !isHidden && !pausedRef.current;
      if (shouldRun) {
        if (rafId === 0) {
          lastTs = performance.now();
          rafId = window.requestAnimationFrame(frame);
        }
      } else {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (isReduced && beamRef.current) {
          beamRef.current.classList.remove("is-crossing");
        }
      }
    }

    syncLoopRef.current = syncLoop;
    positionNodes(0);
    syncLoop();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const nextW = entry.contentRect.width;
        const nextH = entry.contentRect.height;
        if (nextW > 0 && nextH > 0 && (nextW !== stageW || nextH !== stageH)) {
          stageW = nextW;
          stageH = nextH;
          positionNodes(0);
        }
      });
      ro.observe(stage);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isVisible = entry.isIntersecting;
          syncLoop();
        },
        { threshold: 0.01 },
      );
      io.observe(stage);
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      isReduced = event.matches;
      syncLoop();
    }

    function handleVisibilityChange() {
      isHidden = document.hidden;
      syncLoop();
    }

    mq.addEventListener("change", handleMotionChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      syncLoopRef.current = null;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      ro?.disconnect();
      io?.disconnect();
      mq.removeEventListener("change", handleMotionChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <div className="sk-conveyor-wrap">
      <button
        type="button"
        className="sk-conveyor-toggle"
        aria-pressed={isPaused}
        onClick={() => setIsPaused((prev) => !prev)}
      >
        {pickLang(isPaused ? TOGGLE_LABELS.play : TOGGLE_LABELS.pause, lang)}
      </button>

      <div className="sk-conveyor" ref={stageRef} aria-hidden="true">
        {/* Seamless concave hourglass lensing with horizontal edge dissolve */}
        <svg
          className="sk-hourglass-bg"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={topWashId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="sk-wash-stop-c" />
              <stop offset="44%" className="sk-wash-stop-b" />
              <stop offset="100%" className="sk-wash-stop-a" />
            </linearGradient>
            <linearGradient id={botWashId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" className="sk-wash-stop-c" />
              <stop offset="44%" className="sk-wash-stop-b" />
              <stop offset="100%" className="sk-wash-stop-a" />
            </linearGradient>
            <linearGradient id={edgeGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#000000" />
              <stop offset="16%" stopColor="#ffffff" />
              <stop offset="84%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <mask id={edgeMaskId}>
              <rect x="0" y="0" width="1200" height="320" fill={`url(#${edgeGradId})`} />
            </mask>
          </defs>
          <g mask={`url(#${edgeMaskId})`}>
            <path d="M 0 0 L 1200 0 L 1200 10 Q 600 116 0 10 Z" fill={`url(#${topWashId})`} />
            <path d="M 0 320 L 1200 320 L 1200 310 Q 600 204 0 310 Z" fill={`url(#${botWashId})`} />
            <path d="M 0 10 Q 600 116 1200 10" fill="none" className="sk-hourglass-rim" />
            <path d="M 0 310 Q 600 204 1200 310" fill="none" className="sk-hourglass-rim" />
          </g>
        </svg>

        {/* Dual-layer edge-masked conveyor: identical silhouettes morph cleanly across center beam */}
        <div className="sk-conveyor-mask">
          <div className="sk-layer sk-layer--before">
            {CONVEYOR_ITEMS.map((item, index) => (
              <div
                key={`${item.id}-b`}
                ref={(el) => {
                  beforeRefs.current[index] = el;
                }}
                className="sk-node"
                style={computeInitialStyle(item)}
              >
                {item.kind === "orb" ? (
                  <div className="sk-orb-before">
                    <RawIcon kind={item.icon} />
                  </div>
                ) : (
                  <div className="sk-pill-before">
                    <span className="sk-pill-before-icon">
                      <RawIcon kind={item.icon} compact />
                    </span>
                    <span className="sk-pill-before-label">
                      {item.rawLabel ? pickLang(item.rawLabel, lang) : ""}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="sk-layer sk-layer--after">
            {CONVEYOR_ITEMS.map((item, index) => (
              <div
                key={`${item.id}-a`}
                ref={(el) => {
                  afterRefs.current[index] = el;
                }}
                className="sk-node"
                style={computeInitialStyle(item)}
              >
                {item.kind === "orb" ? (
                  <div className="sk-orb-after">
                    <img
                      src={item.photo}
                      alt=""
                      width={56}
                      height={56}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      fetchPriority={index === 0 ? "high" : undefined}
                    />
                    <span className="sk-orb-check">
                      <PinCheckSvg />
                    </span>
                  </div>
                ) : (
                  <div className="sk-pill-after">
                    <img
                      className="sk-pill-after-thumb"
                      src={item.photo}
                      alt=""
                      width={26}
                      height={26}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="sk-pill-after-name">
                      {item.placeName ? pickLang(item.placeName, lang) : ""}
                    </span>
                    <span className="sk-pill-after-meta">{item.meta}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Precision luminous vertical center beam */}
        <div className="sk-beam-wrap" ref={beamRef}>
          <div className="sk-beam-halo" />
          <div className="sk-beam-core" />
        </div>
      </div>
    </div>
  );
}
