import { TravelIndexView, getTravelIndexMetadata } from "../../components/TravelGuideViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getTravelIndexMetadata("en");

export default function EnglishTravelIndex() {
  return <TravelIndexView locale="en" />;
}
