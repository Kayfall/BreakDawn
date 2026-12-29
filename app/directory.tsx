"use client";
import { useExit } from "./use-exit";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Search,
  X,
  UserRound,
  BookOpen,
} from "lucide-react";
import { rankLabels } from "./search";
import { directory, fold, writing, type Item } from "./catalog";
const categories = Array.from(new Set(directory.flatMap((item) => item.tags)));
const sorted = directory
  .slice()
  .sort((a, b) => fold(a.key).localeCompare(fold(b.key), "en"));
export default function Directory({ people }: { people: boolean }) {
  const [theme, tint] = useState("Paper"),
    [query, setQuery] = useState(""),
    [tag, setTag] = useState(""),
    [requested, select] = useState<Item>();
  const [selected, exit] = useExit(requested);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      tint(localStorage.theme || "Paper");
    } catch {}
  }, []);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
    else dialog.current?.close();
  }, [selected]);
  const title = people ? "People" : "Terms";
  const rank = rankLabels(query);
  const items = sorted
    .filter(
      (item) =>
        item.mode === (people ? "Profile" : "Definition") &&
        (!tag || item.tags.includes(tag)),
    )
    .map((item) => ({ item, score: rank([item.key, ...item.aliases]) }))
    .filter((hit) => Number.isFinite(hit.score))
    .sort((a, b) => a.score - b.score)
    .map((hit) => hit.item);
  return (
    <div data-theme={theme} className="directory">
      <header className="flex justify-between items-center">
        <a
          href="/"
          onClick={(e) => {
            if (
              document.referrer.split("#")[0] === location.origin + "/" &&
              history.length > 1
            ) {
              e.preventDefault();
              history.back();
            }
          }}
        >
          <ArrowLeft size={18} />
          Back to reader
        </a>
        <a href={people ? "/terms" : "/people"}>
          {people ? <BookOpen size={18} /> : <UserRound size={18} />}
          {people ? "Terms" : "People"}
        </a>
      </header>
      <div className="inner py-10">
        <h1>{title}</h1>
        <label className="flex gap-3 items-center">
          <Search size={19} />
          <input
            type="search"
            placeholder={"Search " + title.toLowerCase() + "…"}
            aria-label={"Search " + title}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {people && (
          <div className="flex flex-wrap gap-2">
            {["", ...categories].map((t) => (
              <button
                key={t}
                className="chip"
                aria-pressed={tag === t}
                onClick={() => setTag(t)}
              >
                {t || "All"}
              </button>
            ))}
          </div>
        )}
        <div role="status" className="my-6 text-sm">
          {items.length} {people ? "profiles" : "terms"}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <button
              className="card"
              key={item.key}
              onClick={() => {
                select(item);
              }}
            >
              <ArrowUpRight className="float-right" size={17} />
              {item.key}
              {people && (
                <div className="tags">
                  {item.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
      <dialog
        ref={dialog}
        {...exit}
        onCancel={(e) => {
          e.preventDefault();
          select(undefined);
        }}
        aria-label={people ? "Person profile" : "Term definition"}
        onClick={(e) => {
          if (e.target === dialog.current) select(undefined);
        }}
      >
        <div className="drawer">
          <div className="flex items-center justify-between">
            <h2>{people ? "Person profile" : "Term definition"}</h2>
            <button aria-label="Close" onClick={() => select(undefined)}>
              <X />
            </button>
          </div>
          {selected && (
            <>
              <h3>{selected.key}</h3>
              <div className="tags">
                {selected.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <div className="entry">
                {writing(selected.mode, selected.key)}
              </div>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
