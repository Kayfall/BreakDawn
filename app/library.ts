import guide from "../content/episodes.json";

export type Items = Record<string, string>;
export type Change = { key: string; value: string | null };
export const chapters = guide.parts.flatMap((p) => p.chapters);
export const episodeKey = (chapter: number, start: number) =>
  "episode:" + chapter + "-" + start;
export const episodeKeys = chapters.flatMap((c) =>
  c.episodes.map((e) => episodeKey(c.chapter, e.start)),
);
export const colors = ["Amber", "Mint", "Rose"] as const;
export function validItem({ key, value }: Change) {
  if (
    typeof key !== "string" ||
    key.length > 90 ||
    (value !== null &&
      (typeof value !== "string" || !value || value.length > 8000))
  )
    return false;
  if (key === "size") return value === null || /^(1[6-9]|2\d|30)$/.test(value);
  if (key === "theme")
    return value === null || ["Paper", "White", "Night"].includes(value);
  if (key === "position")
    return value === null || /^\d{1,2}-\d{1,5}:\d{1,4}$/.test(value);
  if (key === "sync") return value === null || value === "off";
  if (episodeKeys.includes(key) || /^bookmark:\d+-\d+$/.test(key))
    return value === null || value === "1";
  if (/^note:\d+-\d+(:\d+:\d+)?$/.test(key)) return true;
  return (
    /^highlight:\d+-\d+:\d+:\d+$/.test(key) &&
    (value === null || colors.some((c) => c === value))
  );
}

export function ranges(items: Items, id: string, kind = "highlight") {
  return Object.keys(items)
    .filter((k) => k.startsWith(kind + ":" + id + ":"))
    .map((key) => {
      const [, , start, end] = key.split(":");
      return { key, start: Number(start), end: Number(end), color: items[key] };
    })
    .sort((a, b) => a.start - b.start);
}
