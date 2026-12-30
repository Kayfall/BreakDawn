"use client";
import { LocationMap, TermEntry } from "./study-panels";
import { groups, groupFor } from "./prominence";
import { useExit } from "./use-exit";
import { useMemo, useState, useEffect, useRef } from "react";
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
  .map((item) => ({ item, sortKey: fold(item.key) }))
  .sort((a, b) => a.sortKey.localeCompare(b.sortKey, "en"))
  .map(({ item }) => item);
type DirectoryProps =
  | { mode: "Profile"; counts: Record<string, number> }
  | { mode: Exclude<Item["mode"], "Profile">; counts?: never };

export default function Directory({ mode, counts }: DirectoryProps) {
  const [group, setGroup] = useState("");
  const totals = useMemo(() => {
    const result = new Map<string, number>();
    for (const count of Object.values(counts ?? {})) {
      const label = groupFor(count).label;
      result.set(label, (result.get(label) ?? 0) + 1);
    }
    return result;
  }, [counts]);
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
  const items = useMemo(() => {
    const rank = rankLabels(query);
    return sorted
      .filter(
        (item) =>
          item.mode === mode &&
          (!group || (counts && groupFor(counts[item.key]).label === group)) &&
          (!indexed || item.indexEntries?.length) &&
          (!tag || item.tags.includes(tag)),
      )
      .map((item) => ({
        item,
        score: query.trim() ? rank(searchableNames(item)) : 0,
      }))
      .filter((hit) => Number.isFinite(hit.score))
      .sort((a, b) => a.score - b.score)
      .map((hit) => hit.item);
  }, [counts, mode, group, tag, indexed, query]);
  const cards = useMemo(
    () => (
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
    ),
    [items, people],
  );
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
          <>
            <fieldset className="my-5">
              <legend className="mb-2 text-sm font-semibold">
                Narrative appearances
              </legend>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {[{ label: "", range: "Any frequency" }, ...groups].map(
                  ({ label, range }) => (
                    <button
                      key={label}
                      type="button"
                      className="figure-filter"
                      aria-pressed={group === label}
                      onClick={() => setGroup(label)}
                    >
                      <span className="text-lg">
                        {label
                          ? (totals.get(label) ?? 0)
                          : Object.keys(counts).length}
                      </span>
                      <span>{label || "All figures"}</span>
                      <span className="text-xs font-normal">{range}</span>
                    </button>
                  ),
                )}
              </div>
            </fieldset>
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
                  aria-pressed={tag === t}
                  onClick={() => setTag(t)}
                >
                  {t || "All roles"}
                </button>
              ))}
            </div>
          </>
        )}
        <div role="status" className="my-6 text-sm">
          {items.length}{" "}
          {people
            ? items.length === 1
              ? "profile"
              : "profiles"
            : title.toLowerCase()}
          {people && (group || tag || indexed || query) && (
            <button
              className="ml-4 underline"
              onClick={() => {
                setGroup("");
                setTag("");
                setIndexed(false);
                setQuery("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {cards}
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
              {selected.mode === "Definition" ? (
                <TermEntry term={selected.key} />
              ) : (
                <div className="entry">
                  {writing(selected.mode, selected.key)}
                </div>
              )}
              {selected.mode === "Location" && (
                <LocationMap key={selected.key} name={selected.key} />
              )}
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
