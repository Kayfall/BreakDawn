import { load } from "./use-sections";
import { annotate } from "./catalog";
import { useEffect, useState } from "react";
import { chapters, episodeKey, episodeKeys, ranges } from "./library";
import type { Library } from "./use-library";

function Excerpt({
  note,
  id,
  items,
}: {
  note?: string;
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
  if (note) {
    const [, , start, end] = note.split(":");
    return (
      <>
        {start && text && (
          <q className="note-quote">{text.slice(+start, +end)}</q>
        )}
        {items[note]}
      </>
    );
  }
  return ranges(items, id).map((h) => (
    <span className="block" key={h.key}>
      <mark data-color={h.color}>
        {text.slice(h.start, Math.min(h.start + 140, h.end)) || h.color}
        {h.end - h.start > 140 ? "…" : ""}
      </mark>
    </span>
  ));
}
export type StudyTab = "Progress" | "Notes" | "Highlights";
export function StudyDashboard({
  initialTab,
  library,
  go,
  book,
  guest,
}: {
  initialTab: StudyTab;
  library: Library;
  go: (id: string) => void;
  book: { title: string; count: number }[];
  guest: string[];
}) {
  const { items, edit, refresh } = library;
  const [tab, choose] = useState<string>(initialTab);
  const completed = episodeKeys.filter((k) => items[k]).length;
  const finished = chapters.filter((c) =>
    c.episodes.every((e) => items[episodeKey(c.chapter, e.start)]),
  ).length;
  const ids = Array.from(
    new Set(
      Object.keys(items)
        .filter((k) => k.startsWith(tab === "Notes" ? "note:" : "highlight:"))
        .map((k) => (tab === "Notes" ? k.slice(5) : k.split(":")[1])),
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
            <div>Select text in a paragraph to add {tab.toLowerCase()}.</div>
          )}
          {ids.map((item) => {
            const id = item.split(":")[0];
            const [c, p] = id.split("-").map(Number);
            return book[c] && p <= book[c].count ? (
              <button key={item} className="hit" onClick={() => go(id)}>
                <b>
                  {book[c].title} · ¶ {p}
                </b>
                <Excerpt
                  id={id}
                  items={items}
                  note={tab === "Notes" ? "note:" + item : undefined}
                />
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
