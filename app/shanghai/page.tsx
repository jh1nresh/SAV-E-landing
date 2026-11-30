import { getShanghaiFoodStations } from "../../lib/metro";
import { guideStationName, safeJsonLd } from "../../lib/metro-guide.mjs";
import { guideMetadata } from "../zh-tw/guides/content";
import { hreflangAlternates, METRO_MAP_COPY } from "../site";
import MetroMapPage, { metroHubSchema } from "../metro/MetroMapPage";

const shanghaiCopy = METRO_MAP_COPY.shanghai["zh-Hant"];
const baseMeta = guideMetadata(
  shanghaiCopy.title,
  shanghaiCopy.description,
  "/shanghai",
);
export const metadata = {
  ...baseMeta,
  alternates: {
    ...baseMeta.alternates,
    languages: hreflangAlternates("/shanghai"),
  },
};

export default function ShanghaiPage() {
  const stations = getShanghaiFoodStations().map((station) => ({
    slug: station.slug,
    name: guideStationName(station),
  }));
  const schema = metroHubSchema({
    path: "/shanghai",
    title: shanghaiCopy.title,
    description: shanghaiCopy.description,
    stations,
    breadcrumbs: [
      { name: "Savvy", path: "/" },
      { name: "捷運美食地圖", path: "/metro" },
      { name: "上海地鐵美食地圖", path: "/shanghai" },
    ],
  });
  return (
    <MetroMapPage>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
    </MetroMapPage>
  );
}
