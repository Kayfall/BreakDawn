"use client";
import { useExit } from "./use-exit";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowUpRight, Search, X } from "lucide-react";
import IndexLinks, { indexes } from "./index-links";
import { rankLabels } from "./search";
import {
  searchableNames,
  directory,
  fold,
  writing,
  type Item,
} from "./catalog";
const categories = Array.from(new Set(directory.flatMap((item) => item.tags)));
const sorted = directory
  .slice()
  .sort((a, b) => fold(a.key).localeCompare(fold(b.key), "en"));
export default function Directory({ mode }: { mode: Item["mode"] }) {
  const [theme, tint] = useState("Paper"),
    [query, setQuery] = useState(""),
    [indexed, setIndexed] = useState(false),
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
  const people = mode === "Profile";
  const { title, heading } = indexes[mode];
  const rank = rankLabels(query);
  const items = sorted
    .filter(
      (item) =>
        item.mode === mode &&
        (!indexed || item.indexEntries?.length) &&
        (!tag || item.tags.includes(tag)),
    )
    .map((item) => ({
      item,
      score: rank(searchableNames(item)),
    }))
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
        <IndexLinks current={mode} />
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
            <button
              type="button"
              className="chip"
              aria-pressed={indexed}
              onClick={() => setIndexed(!indexed)}
            >
              In the book index
            </button>
            {["", ...categories].map((t) => (
              <button
                key={t}
                className="chip"
                aria-pressed={tag === t && (!!t || !indexed)}
                onClick={() => {
                  setTag(t);
                  if (!t) setIndexed(false);
                }}
              >
                {t || "All"}
              </button>
            ))}
          </div>
        )}
        <div role="status" className="my-6 text-sm">
          {items.length} {people ? "profiles" : title.toLowerCase()}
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
              {item.fullName && (
                <span className="full-name">{item.fullName}</span>
              )}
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
        aria-label={heading}
        onClick={(e) => {
          if (e.target === dialog.current) select(undefined);
        }}
      >
        <div className="drawer">
          <div className="flex items-center justify-between">
            <h2>{heading}</h2>
            <button aria-label="Close" onClick={() => select(undefined)}>
              <X />
            </button>
          </div>
          {selected && (
            <>
              <h3>{selected.key}</h3>
              {selected.fullName && (
                <div className="full-name">{selected.fullName}</div>
              )}
              <div className="tags">
                {selected.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              {selected.indexEntries?.map(({ heading, page }) => (
                <div className="mt-3 text-sm" key={heading}>
                  {heading} · Index PDF, p. {page}
                </div>
              ))}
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
