// Search normalization is deliberately independent of profile identity matching.
const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/ħ/g, "h")
    .replace(/ł/g, "l")
    .replace(/ı/g, "i")
    .replace(/[đð]/g, "d")
    .replace(/[\p{M}‘’'ʻʼʿʾ`´]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// Bounded edit distance, including adjacent transpositions.
function near(a: string, b: string, limit: number, i = 0, j = 0): boolean {
  if (Math.abs(a.length - i - (b.length - j)) > limit) return false;
  while (i < a.length && a[i] === b[j]) {
    i++;
    j++;
  }
  if (i === a.length || j === b.length) return true;
  if (!limit) return false;
  return (
    near(a, b, limit - 1, i + 1, j + 1) ||
    (a[i] === b[j + 1] &&
      a[i + 1] === b[j] &&
      near(a, b, limit - 1, i + 2, j + 2)) ||
    near(a, b, limit - 1, i + 1, j) ||
    near(a, b, limit - 1, i, j + 1)
  );
}

export function matcher(query: string) {
  const needle = normalize(query);
  const simple = needle.replaceAll(" ", "");
  const limit =
    simple.length < 4 || simple.length > 48 ? 0 : simple.length < 7 ? 1 : 2;
  const wordCount = needle.split(" ").length;
  return (text: string) => {
    if (!simple) return;
    const at = text.indexOf(needle);
    if (at >= 0) return { at, length: needle.length, score: 0 };
    if (simple.length < 4) return;
    const words = text.split(" ");
    let offset = 0,
      close;
    for (let i = 0; i < words.length; i++) {
      let candidate = "";
      for (let j = i; j < words.length && j < i + 8; j++) {
        candidate += words[j];
        if (candidate.length > simple.length + limit) break;
        const length = candidate.length + j - i;
        if (candidate === simple) return { at: offset, length, score: 1 };
        if (
          !limit ||
          close ||
          candidate.length < simple.length - limit ||
          j - i >= wordCount
        )
          continue;
        if (near(simple, candidate, limit))
          close = { at: offset, length, score: 2 };
      }
      offset += words[i].length + 1;
    }
    return close;
  };
}
export function rankLabels(query: string) {
  const match = matcher(query);
  return (labels: string[]) =>
    query.trim()
      ? Math.min(
          ...labels.map((label) => match(normalize(label))?.score ?? Infinity),
        )
      : 0;
}
type Book = { paragraphs: string[] }[];
type Row = { id: string; text: string };
const indexes = new WeakMap<Book, Row[]>();
export function searchBook(book: Book, query: string) {
  if (!query.trim()) return [];
  const index =
    indexes.get(book) ??
    book.flatMap((chapter, c) =>
      chapter.paragraphs.map((p, i) => ({
        id: c + "-" + (i + 1),
        text: normalize(p),
      })),
    );
  indexes.set(book, index);
  const match = matcher(query);
  const hits = [];
  for (const { id, text } of index) {
    const hit = match(text);
    if (hit) hits.push({ id, ...hit });
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, 100);
}
// Translate normalized offsets back to the original spelling for the excerpt.
export function excerpt(text: string, at: number, length: number) {
  let cursor = 0,
    from = -1,
    to = 0;
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}‘’'ʻʼʿʾ`´]+/gu)) {
    const clean = normalize(m[0]);
    if (!clean) continue;
    if (cursor) cursor++;
    const next = cursor + clean.length;
    if (next > at) {
      let pos = cursor;
      for (const ch of m[0].matchAll(/[\p{L}\p{N}]\p{M}*/gu)) {
        if (pos >= at + length) break;
        if (pos >= at && from < 0) from = m.index + ch.index;
        to = m.index + ch.index + ch[0].length;
        pos += normalize(ch[0]).length;
      }
      if (next >= at + length) break;
    }
    cursor = next;
  }
  return { from: Math.max(0, from), to };
}
