import { episodeKey, type Items } from "./library";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import guide from "../content/episodes.json";
import { roman } from "./study";

export const epilogue = "Epilogue — " + guide.epilogue;

export function readingGuide(chapter: number) {
  const part = guide.parts.find((p) =>
    p.chapters.some((c) => c.chapter === chapter),
  );
  const episodes = part?.chapters.find((c) => c.chapter === chapter)?.episodes;
  return { part, episodes };
}

export default function Contents({
  book,
  items,
  chapter,
  go,
  onEpisode,
}: {
  items: Items;
  book: { title: string }[];
  chapter: number;
  go: (id: string) => void;
  onEpisode: (chapter: number, paragraph: number) => void;
}) {
  const [expanded, expand] = useState<number | null>(chapter);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    expand(chapter);
    const current = nav.current?.querySelector('[aria-current="page"]');
    current?.scrollIntoView({ block: "nearest" });
  }, [chapter]);
  function link(i: number) {
    const eps = readingGuide(i).episodes;
    const complete = eps?.every((e) => items[episodeKey(i, e.start)]);
    return (
      <button
        key={i}
        onClick={() => {
          expand(i);
          go(String(i));
        }}
        aria-current={chapter === i ? "page" : undefined}
      >
        <span>{complete ? "✓" : roman[i] || "·"}</span>
        {i === 27 ? epilogue : book[i].title}
      </button>
    );
  }
  return (
    <nav ref={nav} aria-label="Table of contents">
      {link(0)}
      {guide.parts.map((part) => (
        <section key={part.number}>
          <h3 className="part-heading">
            <small>Part {part.number}</small>
            {part.title}
          </h3>
          {part.chapters.map(({ chapter: i, episodes }) => (
            <div key={i}>
              <div className="chapter-row">
                {link(i)}
                <button
                  className="episode-toggle"
                  aria-label={"Episodes for Chapter " + roman[i]}
                  aria-expanded={expanded === i}
                  onClick={(event) => {
                    const button = event.currentTarget;
                    expand(expanded === i ? null : i);
                    // Closing a longer list above can move this row out of view.
                    if (expanded !== i)
                      requestAnimationFrame(() =>
                        button
                          .closest(".chapter-row")
                          ?.scrollIntoView({ block: "start" }),
                      );
                  }}
                >
                  <ChevronDown size={16} />
                </button>
              </div>
              {expanded === i && (
                <div className="episode-list">
                  {episodes.map(({ start, title }, n) => (
                    <button key={start} onClick={() => onEpisode(i, start)}>
                      <span>
                        {items[episodeKey(i, start)] ? "✓" : i + "." + (n + 1)}
                      </span>
                      {title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      ))}
      {link(27)}
      <h3 className="part-heading">Reference material</h3>
      {book.slice(28).map((_, n) => link(n + 28))}
    </nav>
  );
}
