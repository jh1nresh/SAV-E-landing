import { TravelIndexView, getTravelIndexMetadata } from "../../components/TravelGuideViews";
import "../guides/guides.css";

export const metadata = getTravelIndexMetadata("zh-Hant");

export default function TravelIndex() {
  return <TravelIndexView locale="zh-Hant" />;
}
