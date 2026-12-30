import { writing, type Mode } from "./catalog";
export { fold } from "./catalog";
export const roman =
  " I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV XXV XXVI".split(
    " ",
  );
export function entry(mode: Mode, key: string, notes?: string[]) {
  if (mode === "Footnote")
    return notes?.find((p) => p.startsWith(key))?.slice(key.length);
  return writing(mode, key);
}
const frontMatter = new Set([
  1, 2, 3, 4, 5, 71, 100, 102, 103, 104, 105, 106, 110, 111,
]);
export function hasBreakdown(id: string, text: string) {
  const [section, n] = id.split("-").map(Number);
  return (
    section < 28 &&
    !(section === 0 && frontMatter.has(n)) &&
    text !== text.toUpperCase()
  );
}
