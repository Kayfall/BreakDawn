import glossary from "../content/glossary.json";
import { writing } from "./catalog";

type Draft = {
  definition: string;
  examples: string[];
  equivalents: string;
  related: string;
  passages: string[];
  dictionary?: { paragraph: number; url: string };
  webster?: string;
  anis?: string;
};

const drafts: Record<string, Draft> = glossary;
const sections: Record<number, string> = {
  0: "Introduction",
  27: "Epilogue",
  28: "Appendix",
  29: "Works consulted",
  30: "Administrative divisions",
  31: "Glossary",
  32: "Footnote",
};

function passageLabel(id: string) {
  const [section, n] = id.split("-").map(Number);
  return section === 32
    ? "Footnote " + n
    : (sections[section] ?? "Chapter " + section) + " · ¶" + n;
}

export default function TermEntry({
  term,
  go,
}: {
  term: string;
  go?: (id: string) => void;
}) {
  const draft = drafts[term];
  const custom = writing("Definition", term);
  if (!draft || custom !== "WIP") return <div className="entry">{custom}</div>;
  const {
    definition,
    examples,
    equivalents,
    related,
    passages,
    dictionary,
    webster,
    anis,
  } = draft;
  return (
    <article className="term-entry">
      <p>{definition}</p>
      <h4>Example sentences</h4>
      <ul className="list-disc pl-5 space-y-2">
        {examples.map((example) => (
          <li key={example}>{example}</li>
        ))}
      </ul>
      <h4>Synonyms and equivalents</h4>
      <p>{equivalents}</p>
      <h4>Related words and concepts</h4>
      <p>{related}</p>
      <h4>In The Dawn-Breakers</h4>
      <div className="flex flex-wrap gap-2">
        {passages.map((id) =>
          go ? (
            <button key={id} className="chip" onClick={() => go(id)}>
              {passageLabel(id)}
            </button>
          ) : (
            <a key={id} className="chip" href={"/#" + id}>
              {passageLabel(id)}
            </a>
          ),
        )}
      </div>
      {(dictionary || webster || anis) && (
        <footer className="mt-6 border-t border-[var(--line)] pt-3 text-sm space-y-2">
          {anis && (
            <a
              href={
                "https://anis.oceanlibrary.com/doc/the-dawn-breakers-nabil-zarandi-21308#p" +
                anis
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              The Dawn-Breakers · ¶{anis} via Anís ↗
            </a>
          )}
          {dictionary && (
            <a href={dictionary.url} target="_blank" rel="noopener noreferrer">
              A Basic Bahá’í Dictionary · ¶{dictionary.paragraph} via Anís ↗
            </a>
          )}
          {webster && (
            <a
              href="https://github.com/matthewreagan/WebstersEnglishDictionary"
              target="_blank"
              rel="noopener noreferrer"
            >
              Webster’s English Dictionary · {webster} ↗
            </a>
          )}
        </footer>
      )}
    </article>
  );
}
