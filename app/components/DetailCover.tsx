import type { EditorialCover } from "../../lib/editorial-covers";
import SectionMark from "./SectionMark";

export default function DetailCover({cover, locale="zh-Hant"}:{cover:EditorialCover;locale?:string}) {
  if (cover.kind === "plate") return (
    <div className="detail-plate" aria-hidden="true">{cover.code}<SectionMark kind="map" /></div>
  );
  const illustration = cover.src.startsWith("/metro/images/");
  return <figure className="detail-cover">
    <img src={cover.src} alt={locale==="en" ? cover.altEn ?? cover.alt : cover.alt}
      width={cover.width} height={cover.height} style={{objectPosition:cover.objectPosition}} />
    {illustration && <figcaption>{locale==="en" ? "Illustration" : locale==="ja" ? "イメージ" : locale==="ko" ? "예시 이미지" : locale==="zh-Hans" ? "料理示意图" : "料理示意圖"}</figcaption>}
  </figure>;
}
