import { load } from "./use-sections";
import { annotate } from "./catalog";
import { useEffect, useState } from "react";
import { chapters, colors, episodeKey, episodeKeys, ranges } from "./library";
import type { Library } from "./use-library";

export type Selection = {
  id: string;
  start: number;
  end: number;
  quote: string;
};
export function selectedText(id: string): Selection {
  const root = document.getElementById(id)?.querySelector("p");
  const selection = window.getSelection();
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  const blank = { id, start: 0, end: 0, quote: "" };
  if (
    !root ||
    !range ||
    range.collapsed ||
    !root.contains(range.commonAncestorContainer)
  )
    return blank;
  const before = range.cloneRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return {
    id,
    start,
    end: start + range.toString().length,
    quote: range.toString(),
  };
}

export function ParagraphTools({
  selection,
  library,
}: {
  selection: Selection;
  library: Library;
}) {
  const { items, edit } = library;
  const { id, start, end, quote } = selection;
  const key = "note:" + id;
  const saved = items[key] ?? "";
  const [edited, write] = useState<string | null>(null);
  const draft = edited ?? saved;
  const text =
    document.getElementById(id)?.querySelector("p")?.textContent ?? "";
  const highlights = ranges(items, id);
  const from = quote ? start : 0,
    to = quote ? end : text.length;
  const overlapping = highlights.filter((h) => h.start < to && h.end > from);
  function highlight(color: string) {
    const key = "highlight:" + id + ":" + from + ":" + to;
    edit([
      { key, value: color },
      ...overlapping
        .filter((h) => h.key !== key)
        .map((h) => ({ key: h.key, value: null })),
    ]);
  }
  return (
    <div className="study-tools">
      <h3>Paragraph {id.split("-")[1]}</h3>
      <label htmlFor="private-note">Private note</label>
      <textarea
        id="private-note"
        rows={5}
        maxLength={8000}
        value={draft}
        placeholder="Write a reflection…"
        onChange={(e) => write(e.target.value)}
      />
      <div className="flex gap-3 items-center">
        <button
          className="chip"
          disabled={draft === saved || !draft.trim()}
          onClick={() => {
            edit([{ key, value: draft }]);
            write(null);
          }}
        >
          Save note
        </button>
        {saved && (
          <button
            className="chip"
            onClick={() => {
              write(null);
              edit([{ key, value: null }]);
            }}
          >
            Delete note
          </button>
        )}
      </div>
      <h4>{quote ? "Highlight selection" : "Highlight paragraph"}</h4>
      {quote ? (
        <blockquote>{quote}</blockquote>
      ) : (
        <div>
          Select text within this paragraph before opening the pencil to
          highlight a shorter passage.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {colors.map((color) => (
          <button
            key={color}
            data-color={color}
            className="swatch"
            onClick={() => highlight(color)}
          >
            {color}
          </button>
        ))}
      </div>
      {!!overlapping.length && (
        <small>Choosing a color replaces overlapping highlights.</small>
      )}
      {highlights.map((h) => (
        <div className="saved-highlight" key={h.key}>
          <mark data-color={h.color}>{text.slice(h.start, h.end)}</mark>{" "}
          <button
            className="chip"
            onClick={() => edit([{ key: h.key, value: null }])}
          >
            Remove highlight
          </button>
        </div>
      ))}
    </div>
  );
}

function HighlightExcerpt({
  id,
  items,
}: {
  id: string;
  items: Library["items"];
}) {
  const [text, setText] = useState("");
  useEffect(() => {
    let live = true;
    const [c, p] = id.split("-").map(Number);
    load(c)
      .then((rows) => {
        if (live && rows[p - 1])
          setText(
            annotate(rows[p - 1], id)
              .map(({ text, detail }) =>
                detail?.mode === "Footnote" ? text.slice(1, -1) : text,
              )
              .join(""),
          );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  return ranges(items, id).map((h) => (
    <span className="block" key={h.key}>
      <mark data-color={h.color}>
        {text.slice(h.start, Math.min(h.start + 140, h.end)) || h.color}
        {h.end - h.start > 140 ? "…" : ""}
      </mark>
    </span>
  ));
}
export function StudyDashboard({
  library,
  go,
  book,
  guest,
}: {
  library: Library;
  go: (id: string) => void;
  book: { title: string; count: number }[];
  guest: string[];
}) {
  const { items, edit, refresh } = library;
  const [tab, choose] = useState("Progress");
  const completed = episodeKeys.filter((k) => items[k]).length;
  const finished = chapters.filter((c) =>
    c.episodes.every((e) => items[episodeKey(c.chapter, e.start)]),
  ).length;
  const ids = Array.from(
    new Set(
      Object.keys(items)
        .filter((k) => k.startsWith(tab === "Notes" ? "note:" : "highlight:"))
        .map((k) => k.split(":")[1]),
    ),
  ).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const missing = guest.filter((id) => !items["bookmark:" + id]);
  return (
    <div className="study-tools">
      <div className="flex gap-2 flex-wrap">
        {["Progress", "Notes", "Highlights"].map((t) => (
          <button
            className="chip"
            key={t}
            aria-pressed={tab === t}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Progress" ? (
        <>
          <h3>
            {finished} of {chapters.length} chapters
          </h3>
          <progress value={completed} max={episodeKeys.length} />
          <div>
            {completed} of {episodeKeys.length} episodes complete
          </div>
          <small>
            Mark episodes as you finish them. Completing every episode completes
            its chapter.
          </small>
          {chapters.map((c) => {
            const keys = c.episodes.map((e) => episodeKey(c.chapter, e.start));
            const count = keys.filter((k) => items[k]).length;
            const done = count === keys.length;
            return (
              <details key={c.chapter}>
                <summary>
                  {c.chapter}. {book[c.chapter].title} · {count}/{keys.length}{" "}
                  {done ? "✓" : ""}
                </summary>
                <button
                  className="chip"
                  onClick={() =>
                    edit(keys.map((key) => ({ key, value: done ? null : "1" })))
                  }
                >
                  {done ? "Clear chapter completion" : "Mark chapter complete"}
                </button>
                {c.episodes.map((e, i) => (
                  <label key={e.start}>
                    <input
                      type="checkbox"
                      checked={!!items[keys[i]]}
                      onChange={() =>
                        edit([
                          { key: keys[i], value: items[keys[i]] ? null : "1" },
                        ])
                      }
                    />
                    {c.chapter}.{i + 1} {e.title}
                  </label>
                ))}
              </details>
            );
          })}
        </>
      ) : (
        <>
          {!ids.length && (
            <div>
              Open the pencil beside a paragraph to add {tab.toLowerCase()}.
            </div>
          )}
          {ids.map((id) => {
            const [c, p] = id.split("-").map(Number);
            return book[c] && p <= book[c].count ? (
              <button key={id} className="hit" onClick={() => go(id)}>
                <b>
                  {book[c].title} · ¶ {p}
                </b>
                {tab === "Notes" ? (
                  items["note:" + id]
                ) : (
                  <HighlightExcerpt id={id} items={items} />
                )}
              </button>
            ) : null;
          })}
        </>
      )}
      <button className="chip" onClick={refresh}>
        Refresh from account
      </button>
      {!!missing.length && (
        <button
          className="chip"
          onClick={() =>
            edit(missing.map((id) => ({ key: "bookmark:" + id, value: "1" })))
          }
        >
          Import guest bookmarks ({missing.length})
        </button>
      )}
    </div>
  );
}
