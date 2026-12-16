import { TravelIndexView, getTravelIndexMetadata } from "../../components/TravelGuideViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getTravelIndexMetadata("ja");

export default function JapaneseTravelIndex() {
  return <TravelIndexView locale="ja" />;
}
