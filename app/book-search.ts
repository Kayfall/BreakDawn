import book from "../content/book.json";
import { searchBook, excerpt } from "./search";

export function findPassages(query: string) {
  return searchBook(book, query).map(({ id, at, length, score }) => {
    const [c, n] = id.split("-").map(Number);
    const p = book[c].paragraphs[n - 1];
    const { from, to } = excerpt(p, at, length);
    const start = Math.max(0, from - 45),
      end = Math.max(start + 145, to + 45);
    return {
      id,
      score,
      before: (start ? "…" : "") + p.slice(start, from),
      match: p.slice(from, to),
      after: p.slice(to, end) + (p.length > end ? "…" : ""),
    };
  });
}
export type Hits = ReturnType<typeof findPassages>;
