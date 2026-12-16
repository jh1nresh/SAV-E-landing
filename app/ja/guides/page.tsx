import {
  LocalizedGuidesIndexView,
  getLocalizedGuidesIndexMetadata,
} from "../../components/LocalizedGuidesViews";
import "../../zh-tw/guides/guides.css";

export const metadata = getLocalizedGuidesIndexMetadata("ja");

export default function JapaneseGuidesIndex() {
  return <LocalizedGuidesIndexView locale="ja" />;
}
