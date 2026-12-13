/**
 * Shared SEO / AEO / GEO metadata, Schema.org JSON-LD, FAQ, and Markdown builders
 * for verified-only `/place/[slug]` landing pages.
 *
 * Pure ES module (no Node fs imports) so Server Components, markdown/proxy handlers,
 * and `node --test` unit tests share the exact same canonical output.
 */

import { getCityRegistryEntry } from "./explore-cities.mjs";
import {
  EXPLORE_CATEGORY_LABELS,
  formatChinaKitInlineSummary,
  schemaTypeForCategory,
} from "./explore-seo.mjs";
import { safeTruncate } from "./social-places-filter.mjs";

export const PLACE_STATIC_LIMIT = 180;
export const PLACE_SLUG_RE = /^[A-Za-z0-9_-]{1,120}$/;

const RAW_SOCIAL_NOISE_RE =
  /^\d+\s*(?:likes?|comments?|replies?|views?)\b|座標已對齊|已透過\s*Overture|未驗證欄位標示為\s*unknown|View all \d+|#\S+\s+#\S+|\b\d+(?:\.\d+)?K?\s*(?:Replies|Views|Likes)\b/i;

function trimText(value, maxLen = 240) {
  if (typeof value !== "string") return "";
  return safeTruncate(value.replace(/\s+/g, " ").trim(), maxLen);
}

function stripHighlightPrefix(text) {
  return text
    .replace(/^(?:推薦重點|推荐重点|參考價位|参考价位|交通便利)[:：]\s*/, "")
    .trim();
}

function compactDedupKey(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function isValidPlaceSlug(slug) {
  return typeof slug === "string" && PLACE_SLUG_RE.test(slug);
}

/**
 * Tier-1 / Tier-2 verified-only gate.
 * Strictly rejects Tier-3 `directory_only` records (zero verified links / zero sources).
 */
export function isVerifiedPlaceEligible(place) {
  if (!place || typeof place !== "object") return false;
  if (!isValidPlaceSlug(place.savvy_place_id)) return false;
  if (place.pack_version === "directory-98k-v1") return false;
  if (!Array.isArray(place.links) || place.links.length === 0) return false;
  const consensus = place.unbiased_consensus;
  if (!consensus || typeof consensus !== "object") return false;
  if (typeof consensus.source_count !== "number" || consensus.source_count <= 0) return false;
  const verifiedLinkCount = place.links.filter(
    (link) =>
      link &&
      (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
      (!Array.isArray(link.anti_shill_flags) || link.anti_shill_flags.length === 0),
  ).length;
  return verifiedLinkCount > 0;
}

export function scorePlaceSignal(place) {
  if (!isVerifiedPlaceEligible(place)) return -1;
  const c = place.unbiased_consensus;
  const creatorCount = Number.isFinite(c.creator_count) ? c.creator_count : 0;
  const sourceCount = Number.isFinite(c.source_count) ? c.source_count : 0;
  const caveatsCount = Math.min(Array.isArray(c.caveats) ? c.caveats.length : 0, 5);
  const mustOrderCount = Math.min(Array.isArray(c.must_order) ? c.must_order.length : 0, 5);
  const quarantinedCount = Math.min(
    Number.isFinite(c.anti_ad_badge?.quarantined_count) ? c.anti_ad_badge.quarantined_count : 0,
    10,
  );
  let hasExternal = false;
  let maxEngagement = 0;
  let hasViral = false;
  for (const link of place.links) {
    if (link.ownership !== "owned") hasExternal = true;
    const eng = link.virality_signals?.engagement_score;
    if (typeof eng === "number" && Number.isFinite(eng) && eng > maxEngagement) {
      maxEngagement = eng;
    }
    if (link.virality_signals?.is_viral_threshold_met) hasViral = true;
  }

  return (
    creatorCount * 12 +
    sourceCount * 6 +
    caveatsCount * 4 +
    mustOrderCount * 5 +
    (c.summary_en ? 8 : 0) +
    (place.cover_image?.url ? 4 : 0) +
    quarantinedCount * 2 +
    (hasExternal ? 10 : 0) +
    (hasViral ? 8 : 0) +
    (maxEngagement > 0 ? Math.min(20, Math.log10(maxEngagement + 1) * 5) : 0)
  );
}

export function rankPlacesForStaticGen(places, limit = PLACE_STATIC_LIMIT) {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : PLACE_STATIC_LIMIT;
  return places
    .filter(isVerifiedPlaceEligible)
    .map((place) => ({ place, score: scorePlaceSignal(place) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.place.savvy_place_id.localeCompare(b.place.savvy_place_id);
    })
    .slice(0, safeLimit)
    .map((entry) => entry.place);
}

export function cleanPlaceHighlights(place, maxItems = 5) {
  const consensus = place.unbiased_consensus;
  const prefer = (list) => {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
      if (typeof raw !== "string") continue;
      const trimmed = raw.trim();
      if (!trimmed || trimmed.length > 160 || RAW_SOCIAL_NOISE_RE.test(trimmed)) continue;
      const cleaned = stripHighlightPrefix(trimmed);
      if (!cleaned) continue;
      const key = compactDedupKey(cleaned);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
    return out;
  };

  const en = prefer(consensus?.highlights_en);
  const zh = prefer(consensus?.highlights);
  return {
    en,
    zh,
    primary: en.length > 0 ? en : zh,
  };
}

export function cleanPlaceCaveats(place, maxItems = 5) {
  const consensus = place.unbiased_consensus;
  const prefer = (list) => {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
      if (typeof raw !== "string") continue;
      const cleaned = raw.trim();
      if (!cleaned) continue;
      if (/未驗證欄位標示為\s*unknown/.test(cleaned) && list.length > 1) continue;
      const key = compactDedupKey(cleaned);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
    return out;
  };

  const en = prefer(consensus?.caveats_en);
  const zh = prefer(consensus?.caveats);
  return {
    en,
    zh,
    primary: en.length > 0 ? en : zh,
  };
}

export function formatPlaceHeadlineName(place) {
  const canonical = place.canonical_name.trim();
  const enName = place.localized_names?.en?.trim() || "";
  const hasDistinctEn = Boolean(enName) && enName.toLowerCase() !== canonical.toLowerCase();
  return {
    canonical,
    enName: hasDistinctEn ? enName : null,
    hasDistinctEn,
    bilingual: hasDistinctEn ? `${canonical} (${enName})` : canonical,
  };
}

export function buildPlaceMeta({ origin, place, city }) {
  const canonicalPath = `/place/${place.savvy_place_id}`;
  const canonicalUrl = `${origin}${canonicalPath}`;
  const entry = getCityRegistryEntry(place.city);
  const isMainland = place.region_jurisdiction === "CN_MAINLAND" || Boolean(entry?.isMainland);
  const regionId = entry?.regionId ?? (isMainland ? "cn" : "tw");
  const countryCode =
    entry?.countryCode ??
    (isMainland ? "CN" : place.region_jurisdiction === "HK_MO" ? "HK" : "TW");
  const countryNameEn = entry?.countryNameEn ?? (isMainland ? "Mainland China" : "Taiwan");
  const countryNameZh = entry?.countryNameZh ?? (isMainland ? "中國大陸" : "台灣");
  const catLabel = EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;

  const names = formatPlaceHeadlineName(place);
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const filtered = consensus.anti_ad_badge?.quarantined_count ?? 0;

  const title = `${names.bilingual} — ${city.labelEn} (${city.labelZh}) Ad-Free Reviews | Savvy`;

  const mustOrderNames = (consensus.must_order ?? [])
    .slice(0, 3)
    .map((d) => (d.en && d.local && d.en !== d.local ? `${d.en} (${d.local})` : d.en || d.local))
    .filter(Boolean);

  const summaryBit = consensus.summary_en?.trim() || consensus.summary?.trim() || "";
  const dishBit = mustOrderNames.length > 0 ? ` Must-order: ${mustOrderNames.join(", ")}.` : "";
  const filterBit = filtered > 0 ? ` (${filtered} suspected ads filtered)` : "";
  const chinaBit = isMainland
    ? " Includes Mainland China taxi card, metro exit & Alipay/WeChat Pay tips."
    : "";

  const description = trimText(
    summaryBit
      ? `${names.bilingual} in ${city.labelEn} (${city.labelZh}): ${summaryBit} Distilled from ${sources} ad-free reviews by ${creators} independent creator${creators === 1 ? "" : "s"}${filterBit}.${dishBit}${chinaBit}`
      : `${names.bilingual} in ${city.labelEn} (${city.labelZh}): ad-free local review consensus from ${sources} verified source${sources === 1 ? "" : "s"} across ${creators} independent creator${creators === 1 ? "" : "s"}${filterBit}.${dishBit}${chinaBit}`,
    240,
  );

  return {
    title,
    description,
    canonicalPath,
    canonicalUrl,
    displayName: names.canonical,
    englishName: names.enName,
    hasDistinctEnglishName: names.hasDistinctEn,
    bilingualName: names.bilingual,
    categoryLabelEn: catLabel.en,
    categoryLabelZh: catLabel.zh,
    regionId,
    countryCode,
    countryNameEn,
    countryNameZh,
    isMainland,
  };
}

export function buildPlaceFaq({ place, city, meta, highlights, caveats }) {
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const filtered = consensus.anti_ad_badge?.quarantined_count ?? 0;
  const name = meta.bilingualName;

  const summaryText = consensus.summary_en?.trim() || consensus.summary?.trim() || "";
  const topHighlights = (highlights?.primary ?? []).slice(0, 3);
  const topCaveats = (caveats?.primary ?? []).slice(0, 3);
  const mustOrder = (consensus.must_order ?? []).slice(0, 4);

  const faqs = [
    {
      question: `Is ${name} in ${city.labelEn} worth visiting according to ad-free reviews?`,
      answer: [
        summaryText ||
          `${name} is a verified ${meta.categoryLabelEn.toLowerCase()} spot in ${city.labelEn} (${city.labelZh}).`,
        `Savvy's consensus distills ${sources} organic post${sources === 1 ? "" : "s"} from ${creators} independent creator${creators === 1 ? "" : "s"} with zero paid ads${filtered > 0 ? ` (${filtered} suspected sponsored link${filtered === 1 ? "" : "s"} quarantined)` : ""}.`,
        topHighlights.length > 0 ? `Top highlights: ${topHighlights.join("; ")}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    },
    mustOrder.length > 0
      ? {
          question: `What are the must-order dishes at ${name}?`,
          answer: `Frequently recommended items at ${name} include ${mustOrder
            .map((d) =>
              d.en && d.local && d.en !== d.local ? `${d.en} (${d.local})` : d.en || d.local,
            )
            .join(", ")}. You can show the local dish name directly to staff when ordering.`,
        }
      : {
          question: `What is ${name} best known for?`,
          answer:
            topHighlights.length > 0
              ? `Independent creator reviews highlight: ${topHighlights.join("; ")}.`
              : `${name} is indexed in Savvy's verified ${city.labelEn} (${city.labelZh}) ${meta.categoryLabelEn.toLowerCase()} catalog across ${sources} organic source${sources === 1 ? "" : "s"}.`,
        },
    {
      question: `What should visitors watch out for before going to ${name}?`,
      answer:
        topCaveats.length > 0
          ? `Honest watch-outs noted by reviewers: ${topCaveats.join("; ")}.${place.place_info?.opening_hours ? ` Listed hours: ${place.place_info.opening_hours}.` : ""}`
          : `No major caveats have been flagged yet. Verify current hours${place.place_info?.opening_hours ? ` (listed: ${place.place_info.opening_hours})` : ""} and peak queue times before visiting.`,
    },
  ];

  if (meta.isMainland && place.inbound_china_kit) {
    const kit = place.inbound_china_kit;
    const kitSummary = formatChinaKitInlineSummary(kit);
    const taxiNote =
      kit.zh_taxi_card && kit.zh_taxi_card !== "unknown"
        ? ` Show drivers the Simplified Chinese taxi card: "${kit.zh_taxi_card}".`
        : "";
    const metroNote =
      kit.nearest_metro_exit && kit.nearest_metro_exit !== "unknown"
        ? ` Nearest metro exit: ${kit.nearest_metro_exit}.`
        : place.nearest_transit
          ? ` Nearest transit: ${place.nearest_transit}.`
          : "";
    faqs.push({
      question: `How do foreign travelers get to, pay, and order at ${name} in ${city.labelEn}?`,
      answer: `${kitSummary ? `${kitSummary}.` : `Alipay and WeChat Pay linked to international cards are standard across ${city.labelEn}.`}${metroNote}${taxiNote} Direct Amap and Apple Maps links are included on this page for offline-ready navigation.`,
    });
  } else {
    const locationParts = [
      place.address ? `Address: ${place.address}.` : null,
      place.district ? `Area: ${place.district}, ${city.labelEn} (${city.labelZh}).` : `City: ${city.labelEn} (${city.labelZh}).`,
      place.nearest_transit ? `Nearest transit: ${place.nearest_transit}.` : null,
      Number.isFinite(place.canonical_wgs84?.lat) && Number.isFinite(place.canonical_wgs84?.lng)
        ? `Verified WGS-84 coordinates: ${place.canonical_wgs84.lat}, ${place.canonical_wgs84.lng}.`
        : null,
    ].filter(Boolean);
    faqs.push({
      question: `Where is ${name} located and how do I get there?`,
      answer: locationParts.join(" "),
    });
  }

  return faqs;
}

function isSafeExternalUrl(url) {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Schema.org JSON-LD graph for `/place/[slug]`.
 * Emits category-matched Restaurant/LocalBusiness + WebPage + BreadcrumbList + FAQPage.
 * NEVER fabricates aggregateRating, ratingValue, or reviewCount.
 */
export function buildPlaceSchema({ origin, place, city, meta, faqs, generatedAt }) {
  const canonicalUrl = meta.canonicalUrl;
  const schemaType = schemaTypeForCategory(place.category);

  const publisher = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Savvy",
    url: origin,
  };

  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  const hasValidGeo =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const streetAddress = place.address || place.district || city.labelEn;
  const placeEntity = {
    "@type": schemaType,
    "@id": `${canonicalUrl}#place`,
    name: place.canonical_name,
    url: canonicalUrl,
    description: meta.description,
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: place.district ? `${place.district}, ${city.labelEn}` : city.labelEn,
      addressCountry: meta.countryCode,
    },
    ...(hasValidGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          },
        }
      : {}),
  };

  if (meta.hasDistinctEnglishName && meta.englishName) {
    placeEntity.alternateName = meta.englishName;
  }

  if (place.place_info?.phone) {
    placeEntity.telephone = place.place_info.phone;
  }

  if (place.place_info?.opening_hours) {
    placeEntity.openingHours = place.place_info.opening_hours;
  }

  if (place.cover_image?.url) {
    placeEntity.image = place.cover_image.url.startsWith("/")
      ? `${origin}${place.cover_image.url}`
      : place.cover_image.url;
  }

  const sameAs = [];
  if (isSafeExternalUrl(place.place_info?.website)) {
    sameAs.push(place.place_info.website);
  }
  for (const socialUrl of place.place_info?.official_socials ?? []) {
    if (isSafeExternalUrl(socialUrl) && !sameAs.includes(socialUrl)) {
      sameAs.push(socialUrl);
    }
  }
  if (sameAs.length > 0) {
    placeEntity.sameAs = sameAs;
  }

  const dateModified = place.updated_at || generatedAt;

  return {
    "@context": "https://schema.org",
    "@graph": [
      placeEntity,
      {
        "@type": "WebPage",
        "@id": `${canonicalUrl}#webpage`,
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
        inLanguage: ["en", "zh-Hant"],
        dateModified,
        publisher,
        mainEntity: { "@id": `${canonicalUrl}#place` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Explore Ad-Free Map (無業配創作者地圖)",
            item: `${origin}/explore`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${city.labelEn} (${city.labelZh})`,
            item: `${origin}/explore/${city.id}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: place.canonical_name,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: ["en", "zh-Hant"],
        mainEntity: faqs.map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: entry.answer,
          },
        })),
      },
    ],
  };
}

export function buildPlaceMarkdown({
  origin,
  place,
  city,
  meta,
  faqs,
  highlights,
  caveats,
  generatedAt,
  resourcesBlock = "",
}) {
  const consensus = place.unbiased_consensus;
  const mustOrder = consensus.must_order ?? [];
  const highlightList = highlights?.primary ?? [];
  const caveatList = caveats?.primary ?? [];
  const verifiedLinks = (place.links ?? []).filter(
    (link) =>
      (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
      (!Array.isArray(link.anti_shill_flags) || link.anti_shill_flags.length === 0),
  );
  const kitSummary = formatChinaKitInlineSummary(place.inbound_china_kit);

  const facts = [
    `- City: [${city.labelEn} (${city.labelZh})](${origin}/explore/${city.id})`,
    `- Category: ${meta.categoryLabelEn} (${meta.categoryLabelZh})`,
    place.district ? `- District: ${place.district}` : null,
    place.address ? `- Address: ${place.address}` : null,
    place.nearest_transit ? `- Nearest transit: ${place.nearest_transit}` : null,
    place.place_info?.opening_hours ? `- Opening hours: ${place.place_info.opening_hours}` : null,
    place.place_info?.phone ? `- Phone: ${place.place_info.phone}` : null,
    Number.isFinite(place.canonical_wgs84?.lat) && Number.isFinite(place.canonical_wgs84?.lng)
      ? `- Coordinates (WGS-84): ${place.canonical_wgs84.lat}, ${place.canonical_wgs84.lng}`
      : null,
  ].filter(Boolean);

  const lines = [
    `# ${meta.bilingualName} — ${city.labelEn} (${city.labelZh}) | Savvy`,
    meta.description,
    [
      `Canonical: ${meta.canonicalUrl}`,
      `Ad-free sources: ${consensus.source_count}`,
      `Independent creators: ${consensus.creator_count}`,
      `Suspected ads filtered: ${consensus.anti_ad_badge?.quarantined_count ?? 0}`,
      `Updated: ${(place.updated_at || generatedAt).slice(0, 10)}`,
    ].join(" · "),
    `Browse more: [${city.labelEn} (${city.labelZh}) Ad-Free City Guide](${origin}/explore/${city.id}) · [All Verified Cities](${origin}/explore)`,
    "## Zero-Paid-Ads Consensus",
    consensus.summary_en?.trim() || null,
    consensus.summary?.trim() && consensus.summary.trim() !== consensus.summary_en?.trim()
      ? consensus.summary.trim()
      : null,
    "## Location & Practical Info",
    facts.join("\n"),
    mustOrder.length > 0
      ? `## Must-Order Dishes (Point & Order)\n\n${mustOrder
          .map((d) =>
            d.en && d.local && d.en !== d.local ? `- **${d.en}** (${d.local})` : `- **${d.local || d.en}**`,
          )
          .join("\n")}`
      : null,
    highlightList.length > 0
      ? `## Highlights\n\n${highlightList.map((h) => `- ${h}`).join("\n")}`
      : null,
    caveatList.length > 0
      ? `## Honest Watch-Outs\n\n${caveatList.map((c) => `- ${c}`).join("\n")}`
      : null,
    meta.isMainland && place.inbound_china_kit
      ? [
          "## Mainland China Survival Kit",
          place.inbound_china_kit.zh_taxi_card &&
          place.inbound_china_kit.zh_taxi_card !== "unknown"
            ? `- Taxi card (zh-Hans): ${place.inbound_china_kit.zh_taxi_card}`
            : null,
          place.inbound_china_kit.nearest_metro_exit &&
          place.inbound_china_kit.nearest_metro_exit !== "unknown"
            ? `- Nearest metro exit: ${place.inbound_china_kit.nearest_metro_exit}`
            : null,
          kitSummary ? `- Practical info: ${kitSummary}` : null,
          place.inbound_china_kit.amap_map_url
            ? `- [Open in Amap (高德地圖)](${place.inbound_china_kit.amap_map_url})`
            : null,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
    verifiedLinks.length > 0
      ? `## Verifiable Creator Sources (${verifiedLinks.length})\n\n${verifiedLinks
          .slice(0, 12)
          .map((link) => {
            const quote = trimText(link.evidence_quote || "", 180);
            return `- [${link.creator_handle} (${link.platform})](${link.canonical_url})${quote ? ` — ${quote}` : ""}`;
          })
          .join("\n")}`
      : null,
    "## Frequently Asked Questions",
    ...faqs.map((faq) => `### ${faq.question}\n\n${faq.answer}`),
    resourcesBlock,
  ].filter(Boolean);

  return lines.join("\n\n") + "\n";
}
