import assert from "node:assert/strict";
import book from "./content/book.json" with { type: "json" };
import guide from "./content/episodes.json" with { type: "json" };
import study from "./content/study.json" with { type: "json" };

assert.equal(book.length, 33);
for (const section of book) {
  assert(section.title && section.paragraphs.length);
  for (const text of section.paragraphs) assert(text.trim());
}
assert.deepEqual(
  guide.parts.map((p) => p.chapters.length),
  [2, 7, 9, 6, 2],
);
const chapters = guide.parts.flatMap((p) => p.chapters);
assert.equal(chapters.flatMap((c) => c.episodes).length, 151);
chapters.forEach(({ chapter, episodes }, index) => {
  assert.equal(chapter, index + 1);
  assert.equal(episodes[0].start, 1);
  episodes.forEach(({ start, title }, i) => {
    assert(
      title.trim() && book[chapter].paragraphs[start - 1],
      "Invalid episode in chapter " + chapter,
    );
    assert(!i || start > episodes[i - 1].start);
  });
});
console.log("Checked the five parts and 151 episode boundaries.");
const notes = book[32].paragraphs;
assert.equal(notes.length, 661);
notes.forEach((note, i) => assert(note.startsWith(`[${i + 1}]`)));
for (const [id, value] of Object.entries(study.breakdowns)) {
  const [section, paragraph] = id.split("-").map(Number);
  assert(book[section]?.paragraphs[paragraph - 1] && value, id);
}
for (const records of [
  study.profiles,
  study.definitions,
  study.locations,
  study.breakdowns,
]) {
  for (const value of Object.values(records))
    assert.equal(typeof value, "string");
}
console.log("Checked sections, notes and study entries.");

import { createRequire } from "node:module";
import mentions from "./content/mentions.json" with { type: "json" };
const { annotate, directory } = createRequire(import.meta.url)(
  "./.next/check/app/catalog.js",
);
for (const item of directory) {
  if (item.mode === "Profile") assert(item.tags.length, item.key);
  if (item.local) continue;
  for (const label of [item.key, ...item.aliases]) {
    const parts = annotate(label);
    assert.equal(parts.length, 1, label);
    assert.deepEqual(
      parts[0].detail,
      { mode: item.mode, key: item.key },
      label,
    );
  }
}
for (const [id, { label, key }] of Object.entries(mentions)) {
  const [c, n] = id.split("-").map(Number);
  assert(
    directory.some((item) => item.key === key),
    key,
  );
  assert(
    annotate(book[c].paragraphs[n - 1], id).some(
      (p) => p.text === label && p.detail?.key === key,
    ),
    id,
  );
}
assert.deepEqual(annotate("And the story began."), [
  { text: "And the story began." },
]);
assert.equal(annotate("NABÍL’S")[0].detail.key, "Nabíl");
assert.equal(annotate("Mírzá Husayn-‘Alí")[0].detail.key, "Bahá’u’lláh");
assert.equal(annotate("Shí’ahs")[0].detail.key, "Shí’ah");
assert.deepEqual(annotate("Tehran")[0].detail, {
  mode: "Location",
  key: "Tihrán",
});
assert.equal(annotate("Fort of Shaykh Tabarsí")[0].detail.mode, "Location");
assert.equal(annotate("Shaykh Tabarsí")[0].detail.mode, "Profile");
assert.equal(annotate("Masjid")[0].detail.mode, "Definition");
console.log("Checked directory aliases and paragraph-specific names.");
const seen = new Set();
book.forEach(({ paragraphs }, section) =>
  paragraphs.forEach((text, i) => {
    const id = section + "-" + (i + 1);
    const parts = annotate(text, id);
    assert.equal(parts.map((part) => part.text).join(""), text, id);
    for (const part of parts) if (part.detail) seen.add(part.detail.key);
  }),
);
for (const item of directory)
  assert(seen.has(item.key), "Unlinked entry: " + item.key);
console.log(
  "Verified all directory entries occur in the text and annotation preserves the source.",
);
const { searchBook, rankLabels, excerpt } = createRequire(import.meta.url)(
  "./.next/check/app/search.js",
);
const sample = [
  {
    paragraphs: [
      "With Nabíl.",
      "With Nabill.",
      "Bahá’u’lláh, Quddús and Mullá Ḥusayn.",
    ],
  },
];
assert.equal(searchBook(sample, "nabill")[0].id, "0-2");
for (const [query, label] of [
  ["nabil", "Nabíl"],
  ["baħaullah", "Bahá’u’lláh"],
  ["quddsu", "Quddús"],
  ["mulla husayn", "Mullá Ḥusayn"],
]) {
  const { id, at, length } = searchBook(sample, query)[0];
  const text = sample[0].paragraphs[Number(id.split("-")[1]) - 1];
  const { from, to } = excerpt(text, at, length);
  assert.equal(text.slice(from, to), label);
  assert(Number.isFinite(rankLabels(query)([label])));
}
const ranked = [
  { paragraphs: ["Tabirz", "Tab riz", ...Array(101).fill("Tabríz")] },
];
assert.deepEqual(
  searchBook(ranked, "tabriz").map(({ id }) => id),
  Array.from({ length: 100 }, (_, i) => "0-" + (i + 3)),
);
assert.deepEqual(
  searchBook([{ paragraphs: ["Tabirz", "Tab riz", "Tabríz"] }], "tabriz").map(
    ({ score }) => score,
  ),
  [0, 1, 2],
);
console.log("Checked tolerant search, ranking and highlights.");

import contexts from "./content/contexts.json" with { type: "json" };
for (const [id, label, term] of [
  ["21-2", "amanuensis", "amanuensis"],
  ["21-2", "effusions", "effusion"],
  ["1-3", "extolled", "extol"],
  ["3-2", "Muharram", "Muḥarram"],
  ["21-9", "Safar", "Ṣafar"],
  ["22-29", "Rajab", "Rajab"],
  ["1-3", "repaired to", "repaired to"],
]) {
  const [section, n] = id.split("-").map(Number);
  const match = annotate(book[section].paragraphs[n - 1], id).find(
    (part) => part.text === label,
  );
  assert.deepEqual(
    match?.detail,
    { mode: "Definition", key: term },
    id + " " + label,
  );
}
for (const id of ["22-86", "32-508", "32-647"]) {
  const [section, n] = id.split("-").map(Number);
  assert(
    !annotate(book[section].paragraphs[n - 1], id).some(
      ({ detail }) =>
        detail?.mode === "Definition" &&
        ["Ṣafar", "Sha’bán", "Rajab"].includes(detail.key),
    ),
    id,
  );
}
const profiles = new Set(
  directory.filter((x) => x.mode === "Profile").map((x) => x.key),
);
const at = (id) => {
  const [section, n] = id.split("-").map(Number);
  return annotate(book[section].paragraphs[n - 1], id);
};
for (const [scope, overrides] of Object.entries(contexts)) {
  const ids = scope.includes("-")
    ? [scope]
    : book[Number(scope)].paragraphs.map((_, i) => scope + "-" + (i + 1));
  const matches = ids.flatMap(at);
  for (const [label, target] of Object.entries(overrides)) {
    const resolved = matches
      .filter((x) => x.text.replace(/[’']s$/i, "") === label)
      .map((x) => x.detail?.key);
    for (const name of [target].flat()) {
      assert(profiles.has(name), name);
      assert(resolved.includes(name), scope + " " + label + " → " + name);
    }
    if (Array.isArray(target)) assert.deepEqual(resolved, target);
  }
}
for (const [id, label, key] of [
  ["3-37", "Mullá ‘Alíy-i-Bastamí", "Mullá ‘Alíy-i-Bastamí"],
  ["3-37", "Mullá ‘Alí", "Mullá Khudá-Bakhsh-i-Quchání"],
  ["20-59", "Mírzá Muhammad-Báqir", "Mírzá Muhammad-Báqir-i-Bushrú’í"],
  [
    "20-62",
    "Mírzá Muhammad-Báqir",
    "Mírzá Muhammad-Báqir-i-Khurásániy-i-Qa’iní",
  ],
  ["23-10", "Mírzá Muhammad-‘Alí", "Anís"],
  ["21-17", "Mírzá Ahmad", "Mullá ‘Abdu’l-Karím-i-Qazvíní"],
  ["26-42", "Fátimih", "Táhirih"],
  ["0-84", "Fátimih", "Fátimih"],
  ["6-3", "Azim", "Mullá Shaykh ‘Alí"],
  ["20-124", "Azim", "Azim (Tabarsí 67)"],
]) {
  assert.equal(
    at(id).find((x) => x.text === label)?.detail?.key,
    key,
    id + " " + label,
  );
}
// The roster also names the father of Mírzá Hádí.
assert.equal(
  new Set(
    at("3-37")
      .filter((x) => x.detail?.mode === "Profile")
      .map((x) => x.detail.key)
      .filter((k) => k !== "Mullá ‘Abdu’l-Vahháb-i-Qazvíní"),
  ).size,
  18,
);
console.log(
  "Verified contextual aliases, namesakes and all 18 Letters of the Living.",
);

const indexed = directory.filter((item) => item.indexEntries?.length);
const headings = indexed.flatMap((item) => item.indexEntries);
assert.equal(indexed.length, 134);
assert.equal(headings.length, 138);
assert.equal(new Set(headings.map((row) => row.heading)).size, 138);
assert.equal(new Set(headings.map((row) => row.page)).size, 8);
for (const [id, label, key] of [
  ["22-18", "Rada’r-Rúh", "Mullá Muhammad-Riday-i-Manshadí"],
  ["22-18", "Mullá Muhammad-Rida", "Mullá Muhammad-Riday-i-Manshadí"],
  ["20-74", "Mullá Muhammad-Rida", "Mullá Muhammad-Rida"],
  ["20-172", "Mullá Muhammad-Rida", "Mullá Muhammad-Ridá (Tabarsí 114)"],
  ["23-11", "farrásh-báshí", "Farrásh-Báshí (Tabríz)"],
  ["5-6", "Azíz", "Azíz"],
  ["8-18", "Haji Abu’l-Hasan-i-Bazzaz", "Hájí Abu’l-Hasan-i-Bazzáz"],
  ["21-55", "Mírzá Hádí", "Mírzá Hádíy-i-Nahrí"],
])
  assert.equal(
    at(id).find((x) => x.text === label)?.detail?.key,
    key,
    id + " " + label,
  );
console.log("Verified the eight-page index crosswalk and selected namesakes.");

const { groups, groupFor, narrativeCounts } = createRequire(import.meta.url)(
  "./.next/check/app/prominence.js",
);
const appearances = narrativeCounts(book);
assert.equal(appearances["Báb"], 382);
assert.deepEqual(
  groups.map(
    (group) =>
      Object.values(appearances).filter((count) => groupFor(count) === group)
        .length,
  ),
  [49, 49, 121, 195, 326],
);
console.log("Checked narrative paragraph groups.");

import glossary from "./content/glossary.json" with { type: "json" };
const terms = directory
  .filter((item) => item.mode === "Definition")
  .map((item) => item.key);
assert.deepEqual(Object.keys(glossary).sort(), terms.sort());
for (const [term, draft] of Object.entries(glossary)) {
  assert(draft.definition && draft.equivalents && draft.related, term);
  assert(
    new Set(draft.examples).size >= 2 && draft.examples.every((x) => x.trim()),
    term,
  );
  assert(draft.passages.length, term);
  for (const id of draft.passages) {
    const [s, n] = id.split("-").map(Number);
    const paragraph = book[s]?.paragraphs[n - 1];
    assert(
      paragraph &&
        (annotate(paragraph, id).some(
          ({ detail }) => detail?.mode === "Definition" && detail.key === term,
        ) ||
          paragraph.includes(term)),
      term + " " + id,
    );
  }
  if (draft.dictionary)
    assert(
      draft.dictionary.url.startsWith("https://anis.oceanlibrary.com/doc/"),
      term,
    );
}
console.log("Checked glossary drafts, examples and passage references.");

const { places, position } = createRequire(import.meta.url)(
  "./.next/check/app/map-position.js",
);
const locations = directory
  .filter((x) => x.mode === "Location")
  .map((x) => x.key);
assert.deepEqual(Object.keys(places).sort(), locations.sort());
const unplaced = locations.filter((name) => "note" in places[name]);
assert.deepEqual(unplaced.sort(), ["Jabúlqá", "Jabúlsá", "Lahard"].sort());
for (const [name, record] of Object.entries(places)) {
  if ("note" in record) continue;
  for (const place of [record, record.alternate].filter(Boolean)) {
    const { x, y } = position(place);
    assert(x > 0 && x < 1 && y > 0 && y < 1, name);
  }
}
for (const [name, x, y] of [
  ["Tabríz", 1205, 1139],
  ["Tihrán", 3667, 2591],
  ["Mashhad", 7633, 2251],
  ["Shíráz", 4243, 6083],
  ["Baghdád", 283, 3980],
  ["Nayríz", 5078, 6304],
]) {
  const marker = position(places[name]);
  const projected = position({ ...places[name], pixel: undefined });
  assert(
    !marker.world &&
      Math.abs(marker.x * 10000 - x) < 1 &&
      Math.abs(marker.y * 8619 - y) < 1,
    name,
  );
  assert(
    Math.hypot(projected.x * 10000 - x, projected.y * 8619 - y) < 45,
    name,
  );
}
assert(position(places.London).world);
console.log("Checked locations, reference markers and map bounds.");

const { breakdownLine } = createRequire(import.meta.url)(
  "./.next/check/app/reading-line.js",
);
// Several short paragraphs fit on the last screen. Walk down and back up.
function visibleEnding(remaining) {
  const tops = [180, 360, 475, 590].map((top) => top + remaining);
  const line = breakdownLine(76, 750, remaining, {
    top: tops.at(-1),
    height: 75,
  });
  return tops.findLastIndex((top) => top <= line);
}
assert.deepEqual(
  [250, 170, 100, 25, 0, 25, 100, 170, 250].map(visibleEnding),
  [0, 1, 2, 3, 3, 3, 2, 1, 0],
);
assert.equal(breakdownLine(76, 750, 800, { top: 1350, height: 90 }), 326);
assert.equal(breakdownLine(76, 750, 30, { top: -500, height: 1200 }), 326);
