import assert from "node:assert/strict";
import book from "./content/book.json" with { type: "json" };
import study from "./content/study.json" with { type: "json" };

assert.equal(book.length, 33);
for (const section of book) {
  assert(section.title && section.paragraphs.length);
  for (const text of section.paragraphs) assert(text.trim());
}
const notes = book[32].paragraphs;
assert.equal(notes.length, 661);
notes.forEach((note, i) => assert(note.startsWith(`[${i + 1}]`)));
for (const [id, value] of Object.entries(study.breakdowns)) {
  const [section, paragraph] = id.split("-").map(Number);
  assert(book[section]?.paragraphs[paragraph - 1] && value, id);
}
for (const records of [study.profiles, study.definitions, study.breakdowns]) {
  for (const value of Object.values(records))
    assert.equal(typeof value, "string");
}
console.log("Checked sections, notes and study entries.");
