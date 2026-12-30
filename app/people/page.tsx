import book from "../../content/book.json";
import { narrativeCounts } from "../prominence";
import Directory from "../directory";
export default function People() {
  return <Directory mode="Profile" counts={narrativeCounts(book)} />;
}
