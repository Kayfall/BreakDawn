import data from "../content/study.json";
import book from "../content/book.json";
export { book };
export type Mode = "Profile" | "Definition" | "Breakdown" | "Footnote";
export const roman =
  " I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV XXV XXVI".split(
    " ",
  );
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\p{M}’‘']/gu, "")
    .toLowerCase();
const people = new Set(data.people.map(fold));
const terms = new Set(
  [...data.terms, ...book[31].paragraphs.map((s) => s.split(" - ")[0])].map(
    fold,
  ),
);
const phrases = [...data.people, ...data.terms]
  .filter((s) => s.includes(" "))
  .sort((a, b) => b.length - a.length)
  .map((s) => s.replaceAll(".", "\\."));
const name = String.raw`(?:Mírzá|Siyyid|Mullá|Áqá|Há[jí]+|Shaykh|Khán|Hájí|Imám|Amír|Sulṭán|Prince|Lord|Sir|Jináb-i-[\p{L}’]+)(?: [‘’]?[\p{Lu}][\p{L}’‘-]*){1,4}`;
const word = String.raw`[‘’]?[\p{L}\p{M}]+(?:[-’‘'][\p{L}\p{M}]+)*`;
export const tokens = new RegExp(
  String.raw`(\[\d+\]|${name}|${phrases.join("|")}(?![\p{L}-])|${word})`,
  "gu",
);
export function classify(s: string) {
  if (s.startsWith("[")) return "note";
  const key = fold(s.replace(/’s$/, ""));
  if (
    people.has(key) ||
    (s.includes(" ") && !terms.has(key)) ||
    /^(?:Ahmad|Husayn|Muhammad|‘Alí|Hasan|Abbás|Kázim)-|(?:Khán|Mírzá|’lláh)$/.test(
      s,
    )
  )
    return "person";
  if (terms.has(key) || /[áíúḍḥṭẓṣ]/i.test(s)) return "term";
  return "";
}
export function entry(mode: Mode, key: string) {
  if (mode === "Footnote")
    return book[32].paragraphs
      .find((p) => p.startsWith(key))
      ?.slice(key.length);
  const records: Record<string, string> =
    mode === "Profile"
      ? data.profiles
      : mode === "Definition"
        ? data.definitions
        : data.breakdowns;
  return Object.hasOwn(records, key) ? records[key] : "WIP";
}
