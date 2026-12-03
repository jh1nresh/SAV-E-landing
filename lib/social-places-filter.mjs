const VERIFIED_TIERS = new Set(["verified_creator", "verified_viral"]);
const ALLOWED_PLATFORMS = new Set([
  "threads",
  "instagram",
  "youtube",
  "xiaohongshu",
  "reddit",
  "blog",
  "other",
]);
const ALLOWED_OWNERSHIP = new Set(["owned", "external_public", "external_viral"]);
const ALLOWED_RELATIONS = new Set(["same_place", "mentions_place"]);
const ALLOWED_JURISDICTIONS = new Set(["CN_MAINLAND", "TW", "HK_MO", "GLOBAL"]);
const ALLOWED_CATEGORIES = new Set([
  "restaurant",
  "cafe",
  "dessert",
  "bar",
  "night_market",
  "attraction",
  "hotel",
  "shopping",
  "street_walk",
  "other",
]);
const ALLOWED_PRECISIONS = new Set([
  "rooftop",
  "street",
  "station_anchor",
  "city_centroid",
]);
const ALLOWED_PAYMENTS = new Set([
  "alipay_foreign_card",
  "wechat_pay_foreign_card",
  "cash_cny",
  "unionpay",
  "visa_mastercard",
  "unknown",
]);
const ALLOWED_ORDERING = new Set([
  "wechat_mini_program",
  "alipay_mini_program",
  "qr_table_order",
  "counter_verbal",
  "paper_menu",
  "unknown",
]);
const ALLOWED_BOOKING = new Set([
  "walk_in_ok",
  "queue_number_on_site",
  "wechat_queue_needed",
  "china_phone_required",
  "passport_online_booking",
  "unknown",
]);

function isFiniteCoord(coord) {
  return (
    Boolean(coord) &&
    typeof coord === "object" &&
    typeof coord.lat === "number" &&
    typeof coord.lng === "number" &&
    Number.isFinite(coord.lat) &&
    Number.isFinite(coord.lng) &&
    coord.lat >= -90 &&
    coord.lat <= 90 &&
    coord.lng >= -180 &&
    coord.lng <= 180
  );
}

function isSafeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function cleanStringList(value, maxLen = 220) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const clipped = trimmed.length > maxLen ? `${trimmed.slice(0, maxLen - 1)}…` : trimmed;
    if (!seen.has(clipped)) {
      seen.add(clipped);
      out.push(clipped);
    }
  }
  return out;
}

function cleanOptionalString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function sanitizeInboundKit(raw, jurisdiction) {
  if (jurisdiction !== "CN_MAINLAND" || !raw || typeof raw !== "object") {
    return null;
  }
  const paymentRaw = Array.isArray(raw.payment_support)
    ? raw.payment_support.filter((item) => typeof item === "string" && ALLOWED_PAYMENTS.has(item))
    : [];
  const payment_support = paymentRaw.length > 0 ? [...new Set(paymentRaw)] : ["unknown"];
  const ordering_mode =
    typeof raw.ordering_mode === "string" && ALLOWED_ORDERING.has(raw.ordering_mode)
      ? raw.ordering_mode
      : "unknown";
  const booking_friction =
    typeof raw.booking_friction === "string" && ALLOWED_BOOKING.has(raw.booking_friction)
      ? raw.booking_friction
      : "unknown";
  const amap_map_url = isSafeHttpsUrl(raw.amap_map_url) ? raw.amap_map_url : null;

  return {
    zh_taxi_card: cleanOptionalString(raw.zh_taxi_card) ?? "unknown",
    nearest_metro_exit: cleanOptionalString(raw.nearest_metro_exit) ?? "unknown",
    payment_support,
    ordering_mode,
    booking_friction,
    amap_map_url,
  };
}

export function isVerifiedPublicLink(link) {
  if (!link || typeof link !== "object") return false;
  if (!VERIFIED_TIERS.has(link.trust_tier)) return false;
  if (Array.isArray(link.anti_shill_flags) && link.anti_shill_flags.length > 0) {
    return false;
  }
  if (!isSafeHttpsUrl(link.canonical_url)) return false;
  if (typeof link.savvy_place_id !== "string" || !link.savvy_place_id.startsWith("svp_")) {
    return false;
  }
  if (typeof link.creator_handle !== "string" || !link.creator_handle.startsWith("@")) {
    return false;
  }
  return true;
}

function sanitizeLink(raw) {
  if (!isVerifiedPublicLink(raw)) return null;
  const ownership = ALLOWED_OWNERSHIP.has(raw.ownership) ? raw.ownership : "external_public";
  const isExternal = ownership !== "owned";
  const maxQuoteLen = isExternal ? 160 : 220;
  const rawQuote = cleanOptionalString(raw.evidence_quote) ?? "";
  if (!rawQuote) return null;
  const evidence_quote =
    rawQuote.length > maxQuoteLen
      ? `${rawQuote.slice(0, maxQuoteLen - 1)}…`
      : rawQuote;

  const platform = ALLOWED_PLATFORMS.has(raw.platform) ? raw.platform : "other";
  const relation = ALLOWED_RELATIONS.has(raw.relation) ? raw.relation : "mentions_place";
  const creator_id =
    cleanOptionalString(raw.creator_id) ??
    raw.creator_handle.slice(1).toLowerCase();

  const virality = raw.virality_signals && typeof raw.virality_signals === "object"
    ? raw.virality_signals
    : {};

  const factsRaw = raw.extracted_facts && typeof raw.extracted_facts === "object"
    ? raw.extracted_facts
    : null;

  const extracted_facts = factsRaw
    ? {
        signature_items: cleanStringList(factsRaw.signature_items, 80),
        price_note: cleanOptionalString(factsRaw.price_note),
        hours_note: cleanOptionalString(factsRaw.hours_note),
        transit_note: cleanOptionalString(factsRaw.transit_note),
        caveat_notes: cleanStringList(factsRaw.caveat_notes, 140),
      }
    : undefined;

  return {
    link_id: String(raw.link_id ?? ""),
    savvy_place_id: raw.savvy_place_id,
    canonical_url: raw.canonical_url,
    platform,
    creator_id,
    creator_handle: raw.creator_handle,
    creator_display_name: cleanOptionalString(raw.creator_display_name),
    ownership,
    trust_tier: raw.trust_tier,
    relation,
    anti_shill_flags: [],
    virality_signals: {
      likes: typeof virality.likes === "number" ? virality.likes : null,
      replies: typeof virality.replies === "number" ? virality.replies : null,
      reposts: typeof virality.reposts === "number" ? virality.reposts : null,
      views: typeof virality.views === "number" ? virality.views : null,
      saves: typeof virality.saves === "number" ? virality.saves : null,
      engagement_score:
        typeof virality.engagement_score === "number"
          ? virality.engagement_score
          : null,
      is_viral_threshold_met: Boolean(virality.is_viral_threshold_met),
    },
    evidence_quote,
    ...(extracted_facts ? { extracted_facts } : {}),
    source_title: cleanOptionalString(raw.source_title),
    published_at:
      cleanOptionalString(raw.published_at) ?? new Date(0).toISOString(),
    freshness_weight:
      typeof raw.freshness_weight === "number" ? raw.freshness_weight : 1,
    attribution_required: isExternal ? true : Boolean(raw.attribution_required),
    media_rehosted: isExternal ? false : Boolean(raw.media_rehosted),
  };
}

function sanitizePlace(raw, linksForPlace) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.savvy_place_id !== "string" || !raw.savvy_place_id.startsWith("svp_")) {
    return null;
  }
  const canonical_name = cleanOptionalString(raw.canonical_name);
  if (!canonical_name) return null;
  if (!isFiniteCoord(raw.canonical_wgs84)) return null;

  const region_jurisdiction = ALLOWED_JURISDICTIONS.has(raw.region_jurisdiction)
    ? raw.region_jurisdiction
    : "GLOBAL";
  const display_gcj02 =
    region_jurisdiction === "CN_MAINLAND" && isFiniteCoord(raw.display_gcj02)
      ? { lat: raw.display_gcj02.lat, lng: raw.display_gcj02.lng }
      : null;

  const category = ALLOWED_CATEGORIES.has(raw.category) ? raw.category : "other";
  const coord_precision = ALLOWED_PRECISIONS.has(raw.coord_precision)
    ? raw.coord_precision
    : "city_centroid";
  const city = cleanOptionalString(raw.city)?.toLowerCase() ?? "unknown";

  const refs = raw.external_refs && typeof raw.external_refs === "object"
    ? raw.external_refs
    : {};
  const external_refs = {
    amap_id: cleanOptionalString(refs.amap_id),
    apple_muid: cleanOptionalString(refs.apple_muid),
    overture_id: cleanOptionalString(refs.overture_id),
    osm_id: cleanOptionalString(refs.osm_id),
  };

  const localized = raw.localized_names && typeof raw.localized_names === "object"
    ? {
        zh_hant: cleanOptionalString(raw.localized_names.zh_hant),
        zh_hans: cleanOptionalString(raw.localized_names.zh_hans),
        en: cleanOptionalString(raw.localized_names.en),
      }
    : {
        zh_hant: canonical_name,
        zh_hans: null,
        en: null,
      };

  const rawConsensus =
    raw.unbiased_consensus && typeof raw.unbiased_consensus === "object"
      ? raw.unbiased_consensus
      : {};
  const rawBadge =
    rawConsensus.anti_ad_badge && typeof rawConsensus.anti_ad_badge === "object"
      ? rawConsensus.anti_ad_badge
      : {};

  const platformBreakdown = {};
  const creatorHandles = new Set();
  for (const link of linksForPlace) {
    platformBreakdown[link.platform] = (platformBreakdown[link.platform] ?? 0) + 1;
    creatorHandles.add(link.creator_handle);
  }

  const verifiedCount = linksForPlace.length;
  const quarantinedCount =
    typeof rawBadge.quarantined_count === "number" && rawBadge.quarantined_count >= 0
      ? Math.floor(rawBadge.quarantined_count)
      : 0;

  return {
    savvy_place_id: raw.savvy_place_id,
    canonical_name,
    localized_names: localized,
    aliases: cleanStringList(raw.aliases, 120),
    category,
    amap_type_code:
      region_jurisdiction === "CN_MAINLAND"
        ? cleanOptionalString(raw.amap_type_code)
        : null,
    city,
    district: cleanOptionalString(raw.district),
    address: cleanOptionalString(raw.address),
    nearest_transit: cleanOptionalString(raw.nearest_transit),
    region_jurisdiction,
    canonical_wgs84: {
      lat: raw.canonical_wgs84.lat,
      lng: raw.canonical_wgs84.lng,
    },
    display_gcj02,
    coord_precision,
    external_refs,
    inbound_china_kit: sanitizeInboundKit(raw.inbound_china_kit, region_jurisdiction),
    unbiased_consensus: {
      summary:
        cleanOptionalString(rawConsensus.summary) ??
        `${canonical_name} 來自 ${verifiedCount} 則無業配核實來源。`,
      highlights: cleanStringList(rawConsensus.highlights, 180),
      caveats: cleanStringList(rawConsensus.caveats, 180),
      anti_ad_badge: {
        zero_paid_ads: rawBadge.zero_paid_ads !== false,
        label_zh: cleanOptionalString(rawBadge.label_zh) ?? "無業配過濾",
        label_en: cleanOptionalString(rawBadge.label_en) ?? "Zero Paid Ads",
        quarantined_count: quarantinedCount,
        verified_source_count: verifiedCount,
      },
      source_count: verifiedCount,
      creator_count: creatorHandles.size,
      platform_breakdown: platformBreakdown,
      freshness_updated_at:
        cleanOptionalString(rawConsensus.freshness_updated_at) ??
        cleanOptionalString(raw.updated_at) ??
        new Date(0).toISOString(),
      freshness_score:
        typeof rawConsensus.freshness_score === "number"
          ? rawConsensus.freshness_score
          : 1,
    },
    pack_version: cleanOptionalString(raw.pack_version) ?? "1.0",
    updated_at:
      cleanOptionalString(raw.updated_at) ?? new Date(0).toISOString(),
  };
}

function sanitizeCreator(raw) {
  if (!raw || typeof raw !== "object") return null;
  const creator_handle = cleanOptionalString(raw.creator_handle);
  if (!creator_handle || !creator_handle.startsWith("@")) return null;
  const default_trust_tier = cleanOptionalString(raw.default_trust_tier);
  if (default_trust_tier && !VERIFIED_TIERS.has(default_trust_tier)) return null;

  const profileUrls = {};
  if (raw.profile_urls && typeof raw.profile_urls === "object") {
    for (const [k, v] of Object.entries(raw.profile_urls)) {
      if (isSafeHttpsUrl(v)) profileUrls[k] = v;
    }
  }

  return {
    creator_id:
      cleanOptionalString(raw.creator_id) ??
      creator_handle.slice(1).toLowerCase(),
    creator_handle,
    display_name: cleanOptionalString(raw.display_name) ?? creator_handle,
    ownership: ALLOWED_OWNERSHIP.has(raw.ownership)
      ? raw.ownership
      : "external_public",
    default_trust_tier: default_trust_tier ?? "verified_creator",
    platforms: cleanStringList(raw.platforms, 40),
    profile_urls: profileUrls,
    cities: cleanStringList(raw.cities, 40).map((c) => c.toLowerCase()),
  };
}

export function sanitizeSocialPlacePack(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const rawLinks = Array.isArray(input.social_links) ? input.social_links : [];
  const rawPlaces = Array.isArray(input.places) ? input.places : [];
  const rawCreators = Array.isArray(input.creators) ? input.creators : [];

  let droppedQuarantineCount = 0;
  const verifiedLinks = [];
  const linksByPlace = new Map();

  for (const item of rawLinks) {
    const clean = sanitizeLink(item);
    if (!clean) {
      droppedQuarantineCount += 1;
      continue;
    }
    verifiedLinks.push(clean);
    const list = linksByPlace.get(clean.savvy_place_id) ?? [];
    list.push(clean);
    linksByPlace.set(clean.savvy_place_id, list);
  }

  const places = [];
  const validPlaceIds = new Set();
  for (const rawPlace of rawPlaces) {
    const placeId = typeof rawPlace?.savvy_place_id === "string" ? rawPlace.savvy_place_id : "";
    const linksForPlace = linksByPlace.get(placeId) ?? [];
    if (linksForPlace.length === 0) continue;
    const clean = sanitizePlace(rawPlace, linksForPlace);
    if (!clean) continue;
    places.push(clean);
    validPlaceIds.add(clean.savvy_place_id);
  }

  const social_links = verifiedLinks.filter((link) =>
    validPlaceIds.has(link.savvy_place_id),
  );

  const creatorMap = new Map();
  for (const rawCreator of rawCreators) {
    const clean = sanitizeCreator(rawCreator);
    if (clean) creatorMap.set(clean.creator_handle, clean);
  }
  for (const link of social_links) {
    if (!creatorMap.has(link.creator_handle)) {
      creatorMap.set(link.creator_handle, {
        creator_id: link.creator_id,
        creator_handle: link.creator_handle,
        display_name: link.creator_display_name ?? link.creator_handle,
        ownership: link.ownership,
        default_trust_tier: link.trust_tier,
        platforms: [link.platform],
        profile_urls: {},
        cities: [],
      });
    }
  }

  const places_by_jurisdiction = {};
  const places_by_city = {};
  for (const place of places) {
    places_by_jurisdiction[place.region_jurisdiction] =
      (places_by_jurisdiction[place.region_jurisdiction] ?? 0) + 1;
    places_by_city[place.city] = (places_by_city[place.city] ?? 0) + 1;
  }

  const upstreamQuarantined =
    typeof input.summary?.total_quarantined_links === "number"
      ? input.summary.total_quarantined_links
      : 0;

  return {
    schema_version: cleanOptionalString(input.schema_version) ?? "1.0",
    pack_version: cleanOptionalString(input.pack_version) ?? "0.0.0",
    generated_at:
      cleanOptionalString(input.generated_at) ?? new Date(0).toISOString(),
    policy: {
      zero_paid_ads: true,
      quarantine_excluded_from_public: true,
      external_copyright_mode: "facts_and_attribution_only",
      non_mainland_gcj02_strictly_null: true,
    },
    creators: [...creatorMap.values()],
    summary: {
      total_places: places.length,
      places_by_jurisdiction,
      places_by_city,
      total_verified_links: social_links.length,
      total_quarantined_links: Math.max(upstreamQuarantined, droppedQuarantineCount),
      creators_indexed: creatorMap.size,
    },
    places,
    social_links,
  };
}
