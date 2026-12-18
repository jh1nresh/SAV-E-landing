import { TravelIndexView, getTravelIndexMetadata } from "../../components/TravelGuideViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getTravelIndexMetadata("zh-Hans");

export default function SimplifiedChineseTravelIndex() {
  return <TravelIndexView locale="zh-Hans" />;
}
