const mapSearchPrefix = "https://www.google.com/maps/search/?api=1&";

// Permit fixed citations and the public Maps URL for searching an editorial place.
// Map services, credential parameters, and arbitrary vendor URLs stay disallowed.
function isPublicMapCitation(value) {
  if (!value.startsWith("https://www.google.com/maps/")) return false;
  const link = value.replace(/&amp;|\\u0026/g, "&");
  if (link === mapSearchPrefix) return true; // Literal prefix in the URL builder.
  try {
    const url = new URL(link);
    if (link.startsWith(mapSearchPrefix + "query=")) {
      return !url.hash && url.searchParams.size === 2 && Boolean(url.searchParams.get("query")?.trim());
    }
    return /^\/maps\/(?:place|dir)\/.+\/data=!/.test(url.pathname)
      && !url.search && !url.hash && !url.username && !url.password;
  } catch {
    return false;
  }
}

const APPROVED_VENDOR_PHRASES_RE =
  /(?<![A-Za-z0-9_])(?:(?:Google Maps|Google Takeout|Google Places|Google Gemini|Google Sign-In|Sign in with Google)(?![A-Za-z0-9_])|Google地圖|Google 帳號|Google 账号|Google アカウント|Google 계정)|(?<![A-Za-z0-9])(?:import-google-maps-saves|google-maps-saved-places-alternatives)(?![A-Za-z0-9])/g;

export function hasUnapprovedVendorMention(text) {
  // Next embeds the same link twice in HTML, with an escaped ampersand in RSC.
  const citations = text.replace(/https:\/\/(?:\\u0026|[^\s"'<>\\])+/g,
    (url) => isPublicMapCitation(url) ? "" : url);
  const editorial = citations.replace(APPROVED_VENDOR_PHRASES_RE, "");
  return /google/i.test(editorial);
}
