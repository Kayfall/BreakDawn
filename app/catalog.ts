import contexts from "../content/contexts.json";
import mentions from "../content/mentions.json";
import catalog from "../content/catalog.json";
import data from "../content/study.json";
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\p{M}’‘']/gu, "")
    .toLowerCase();
export type Mode =
  "Profile" | "Definition" | "Location" | "Footnote" | "Breakdown";
export type Detail = { mode: Mode; key: string };
export type Item = {
  key: string;
  mode: "Profile" | "Definition" | "Location";
  aliases: string[];
  tags: string[];
  local?: boolean;
  fullName?: string;
  indexEntries?: { heading: string; page: number }[];
};
export const directory: Item[] = [
  ...Object.entries(catalog.people).map<Item>(([key, value]) => ({
    key,
    mode: "Profile" as const,
    ...value,
  })),
  ...Object.entries(catalog.terms).map<Item>(([key, value]) => ({
    key,
    mode: "Definition" as const,
    tags: [],
    ...value,
  })),
  ...Object.entries(catalog.locations).map<Item>(([key, value]) => ({
    key,
    mode: "Location" as const,
    tags: [],
    ...value,
  })),
];
export function writing(mode: Mode, key: string) {
  const records: Record<string, string> =
    mode === "Profile"
      ? data.profiles
      : mode === "Definition"
        ? data.definitions
        : mode === "Location"
          ? data.locations
          : data.breakdowns;
  return Object.hasOwn(records, key) ? records[key] : "WIP";
}
const words =
  /\[\d+\]|(?:\p{Lu}\.)+|[‘’]?[\p{L}\p{M}]+(?:[-’‘']+[\p{L}\p{M}]+)*’?/gu;
type Branch = { next: Map<string, Branch>; item?: Item };
const root: Branch = { next: new Map() };
for (const item of directory) {
  if (item.local) continue;
  for (const label of [item.key, ...item.aliases]) {
    let node = root;
    for (const token of label.match(words) ?? []) {
      const key = fold(token);
      if (!node.next.has(key)) node.next.set(key, { next: new Map() });
      node = node.next.get(key)!;
    }
    node.item = item;
  }
}
// Keep source punctuation and take the longest known name at each position.
type Part = { text: string; detail?: Detail };
const exceptions: Record<string, { label: string; key: string }> = mentions;
// Apply namesake rules to complete matches only, never a prefix of a longer name.
const rules: Record<string, Record<string, string | string[]>> = contexts;
// Include contextual names in directory searches without making them global matches.
const searchNames = new Map<string, Set<string>>();
function addSearchName(key: string, label: string) {
  if (!searchNames.has(key)) searchNames.set(key, new Set());
  searchNames.get(key)!.add(label);
}
for (const { key, label } of Object.values(exceptions))
  addSearchName(key, label);
for (const group of Object.values(rules)) {
  for (const [label, target] of Object.entries(group)) {
    for (const key of [target].flat()) addSearchName(key, label);
  }
}
export function searchableNames(item: Item) {
  return [
    item.key,
    ...(item.fullName ? [item.fullName] : []),
    ...item.aliases,
    ...(item.indexEntries?.map((entry) => entry.heading) ?? []),
    ...(item.mode === "Profile" ? (searchNames.get(item.key) ?? []) : []),
  ];
}
// These passages use month names for people, not calendar dates.
const personalNames: Record<string, string[]> = {
  "22-86": ["Ṣafar", "Sha’bán"],
  "32-508": ["Ṣafar", "Sha’bán"],
  "32-647": ["Rajab"],
};
export function annotate(text: string, id = ""): Part[] {
  const parts = matchText(text, id);
  const names = personalNames[id];
  if (names) {
    for (const part of parts) {
      if (part.detail?.mode === "Definition" && names.includes(part.detail.key))
        delete part.detail;
    }
  }
  const section = rules[id.split("-")[0]];
  const paragraph = rules[id];
  if (!section && !paragraph) return parts;
  const counts = new Map<string, number>();
  for (const part of parts) {
    if (!part.detail || part.detail.mode === "Footnote") continue;
    const label = part.text.replace(/[’']s$/i, "");
    const target = paragraph?.[label] ?? section?.[label];
    if (!target) continue;
    const i = counts.get(label) ?? 0;
    counts.set(label, i + 1);
    const key = typeof target === "string" ? target : target[i];
    if (key) part.detail = { mode: "Profile", key };
  }
  return parts;
}
function matchText(text: string, id = ""): Part[] {
  const local = exceptions[id];
  if (local) {
    const start = text.indexOf(local.label);
    if (start >= 0)
      return [
        ...matchText(text.slice(0, start)),
        { text: local.label, detail: { mode: "Profile", key: local.key } },
        ...matchText(text.slice(start + local.label.length)),
      ];
  }

  const parts: { text: string; detail?: Detail }[] = [];
  const tokens = Array.from(text.matchAll(words));
  let end = 0;
  for (let i = 0; i < tokens.length; i++) {
    const start = tokens[i].index;
    let node: Branch | undefined = root;
    let found: Detail | undefined;
    let last = i;
    if (tokens[i][0].startsWith("["))
      found = { mode: "Footnote", key: tokens[i][0] };
    else
      for (let j = i; j < tokens.length; j++) {
        const t = tokens[j];
        if (
          j > i &&
          !/^\s+$/.test(
            text.slice(tokens[j - 1].index + tokens[j - 1][0].length, t.index),
          )
        )
          break;
        const token = t[0].replace(/[’']s$/i, "");
        node = node.next.get(fold(token));
        if (!node) break;
        if (node.item) {
          found = { mode: node.item.mode, key: node.item.key };
          last = j;
        }
        if (!node.next.size) break;
      }
    if (!found) continue;
    if (start > end) parts.push({ text: text.slice(end, start) });
    end = tokens[last].index + tokens[last][0].length;
    parts.push({ text: text.slice(start, end), detail: found });
    i = last;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
