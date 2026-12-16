import { TravelIndexView, getTravelIndexMetadata } from "../../components/TravelGuideViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getTravelIndexMetadata("ko");

export default function KoreanTravelIndex() {
  return <TravelIndexView locale="ko" />;
}
