import {
  LocalizedGuidesIndexView,
  getLocalizedGuidesIndexMetadata,
} from "../../components/LocalizedGuidesViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getLocalizedGuidesIndexMetadata("zh-Hans");

export default function SimplifiedChineseGuidesIndex() {
  return <LocalizedGuidesIndexView locale="zh-Hans" />;
}
