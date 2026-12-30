import { findPassages } from "./book-search";

import book from "../content/book.json";
import { searchIndex } from "./search";

searchIndex(book);
self.onmessage = ({ data }: MessageEvent<string>) => {
  self.postMessage({ query: data, hits: findPassages(data) });
};
