import { annotate, directory } from "./catalog";

export const groups = [
  { label: "Major figures", range: "10+ paragraphs", min: 10 },
  { label: "Significant figures", range: "5–9 paragraphs", min: 5 },
  { label: "Supporting figures", range: "2–4 paragraphs", min: 2 },
  { label: "Brief appearances", range: "1 paragraph", min: 1 },
  { label: "Additional figures", range: "0 paragraphs", min: 0 },
];

export function groupFor(count: number) {
  return groups.find((group) => count >= group.min)!;
}

// Chapter and paragraph IDs follow the reader's numbering.
function isRoster(section: number, n: number) {
  return (
    (section === 3 && n === 37) ||
    (section === 20 && ((n >= 56 && n <= 235) || (n >= 238 && n <= 250))) ||
    (section === 22 && n >= 48 && n <= 73)
  );
}

export function narrativeCounts(book: { paragraphs: string[] }[]) {
  const counts: Record<string, number> = Object.fromEntries(
    directory
      .filter((item) => item.mode === "Profile")
      .map((item) => [item.key, 0]),
  );
  book.forEach(({ paragraphs }, section) => {
    if (section < 1 || section > 27) return;
    paragraphs.forEach((text, index) => {
      const n = index + 1;
      if (isRoster(section, n)) return;
      const seen = new Set<string>();
      for (const { detail } of annotate(text, section + "-" + n)) {
        if (detail?.mode === "Profile") seen.add(detail.key);
      }
      for (const key of seen) counts[key]++;
    });
  });
  return counts;
}
