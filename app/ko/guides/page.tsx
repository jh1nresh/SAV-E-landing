import {
  LocalizedGuidesIndexView,
  getLocalizedGuidesIndexMetadata,
} from "../../components/LocalizedGuidesViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getLocalizedGuidesIndexMetadata("ko");

export default function KoreanGuidesIndex() {
  return <LocalizedGuidesIndexView locale="ko" />;
}
