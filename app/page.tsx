import book from "../content/book.json";
import Reader from "./reader";

export default function Page() {
  return (
    <Reader
      book={book.map(({ title, paragraphs }) => ({
        title,
        count: paragraphs.length,
      }))}
      initial={book[1].paragraphs}
    />
  );
}
