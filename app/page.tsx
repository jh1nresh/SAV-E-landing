import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "./components/ExploreHomeView";

// Preserve compatibility redirects for legacy homepage planner hashes
// (/#trips, /#new-trip, /#trip/<id>, /#collection, /#atlas, /#journey) straight into /explore?tab=planner,
// and route legacy /#app cleanly to the dedicated iOS App Showcase page /app.
const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT = `(() => {
  const redirect = () => {
    if (location.pathname !== "/") return;
    const params = new URLSearchParams(location.search);
    if (params.get("screenshot") === "1") return;
    if (/^#app(?:[/?].*)?$/i.test(location.hash)) {
      const search = params.toString();
      location.replace("/app" + (search ? "?" + search : ""));
      return;
    }
    if (/^#(?:trips|new-trip|trip\\/[^?\\s]+|collection|atlas|journey)(?:\\?.*)?$/i.test(location.hash)) {
      params.set("tab", "planner");
      location.replace("/explore?" + params.toString() + location.hash);
    }
  };
  redirect();
  if (!window.__savvyLegacyHashBound) {
    window.__savvyLegacyHashBound = true;
    window.addEventListener("hashchange", redirect);
  }
})();`;

export async function generateMetadata(): Promise<Metadata> {
  return getExploreHomeMetadata("zh-Hant");
}

export default function HomePage() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT }}
      />
      <ExploreHomeView locale="zh-Hant" />
    </>
  );
}
