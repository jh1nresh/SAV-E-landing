"use client";

import dynamic from "next/dynamic";
import type { SiteLang } from "../site";
import "./interactive-photo-map.css";

export type InteractivePhotoMapPlace = {
  id: string;
  indexLabel: string;
  name: string;
  nameEn?: string;
  localAddress: string;
  metro?: string;
  curation: string;
  mapHref: string;
  mapLabel: string;
  lat: number;
  lng: number;
  photoSrc?: string;
  rating?: number;
  reviewCount?: number;
};

export type InteractivePhotoMapProps = {
  slug: string;
  title: string;
  city: string;
  guideHref: string;
  locale: SiteLang;
  places: InteractivePhotoMapPlace[];
  totalPlacesCount: number;
  saveListHref: string | null;
  saveListCount: number;
  saveListTruncated?: boolean;
};

const LOADING_LABELS: Record<SiteLang, string> = {
  "zh-Hant": "載入互動實拍地圖中…",
  "zh-Hans": "加载互动实拍地图中…",
  en: "Loading interactive photo map…",
  ja: "写真マップを読み込み中…",
  ko: "실사 사진 지도를 불러오는 중…",
};

const InteractivePhotoMapDynamic = dynamic<InteractivePhotoMapProps>(
  () => import("./InteractivePhotoMap"),
  {
    ssr: false,
    loading: () => (
      <section className="ipm-shell" id="interactive-map" aria-busy="true">
        <div className="ipm-skeleton-map">載入互動實拍地圖中…</div>
        <div className="ipm-skeleton-cards" aria-hidden="true">
          <div className="ipm-skeleton-card" />
          <div className="ipm-skeleton-card" />
          <div className="ipm-skeleton-card" />
        </div>
      </section>
    ),
  },
);

export default function InteractivePhotoMapMount(props: InteractivePhotoMapProps) {
  if (!props.places.length) return null;
  return (
    <div data-ipm-loading-label={LOADING_LABELS[props.locale]}>
      <InteractivePhotoMapDynamic {...props} />
    </div>
  );
}
