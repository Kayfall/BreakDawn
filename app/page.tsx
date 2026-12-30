"use client";
import LocationMap from "./location-map";
import TermEntry from "./term-entry";
import {
  useLayoutEffect,
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";
import {
  Bookmark,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronRight,
  ChevronLeft,
  Minus,
  Plus,
  List,
} from "lucide-react";
import { type Detail, directory } from "./catalog";
import { useFollowBreakdown } from "./use-follow-breakdown";
import { useExit } from "./use-exit";
import IndexLinks, { indexes } from "./index-links";
import Resize from "./resize";
import { searchBook, excerpt } from "./search";
import Passage from "./passage";
import { book, roman, entry } from "./study";

type Panel =
  "Search" | "Bookmarks" | "Reading settings" | "Contents" | Detail | null;
function Logo() {
  return (
    <svg
      viewBox="0 0 60 50"
      width="49"
      fill="none"
      stroke="#a46c28"
      strokeWidth="1.6"
      aria-hidden
    >
      {Array.from({ length: 17 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + (i - 8) * 10 + " 30 30)"}
          d={"M30 17V" + (i % 2 ? 9 : 3)}
        />
      ))}
      <path d="M20 29a10 10 0 0 1 20 0M4 29Q18 27 30 35Q42 27 56 29L56 40Q41 38 30 45Q19 38 4 40ZM30 35V45M1 33V43Q17 42 30 47Q43 42 59 43V33M8 33Q19 32 27 37M52 33Q41 32 33 37" />
    </svg>
  );
}
export default function Reader() {
  const [chapter, setChapter] = useState(1),
    [hidden, hide] = useState(false),
    [requestedPanel, show] = useState<Panel>(null),
    [query, search] = useState(""),
    [marks, setMarks] = useState<string[]>([]),
    [size, resize] = useState(21),
    [theme, tint] = useState("Paper");
  const dialog = useRef<HTMLDialogElement>(null);
  const current = book[chapter];
  const [analysis, setAnalysis] = useState("");
  const [panel, dialogExit] = useExit(requestedPanel);
  const [visibleAnalysis, breakdownExit] = useExit(analysis);
  useFollowBreakdown(analysis, setAnalysis);
  const drawer = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ id: string; top: number } | null>(null);
  const rememberPassage = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight)
      anchor.current = { id, top: rect.top };
  }, []);
  const open = useCallback(
    (detail: Detail) => {
      if (detail.mode === "Breakdown") {
        rememberPassage(detail.key);
        setAnalysis(detail.key);
      } else show(detail);
    },
    [rememberPassage],
  );
  const closeBreakdown = useCallback(() => {
    rememberPassage(analysis);
    setAnalysis("");
    if (matchMedia("(max-width:760px)").matches)
      requestAnimationFrame(() =>
        document.getElementById(analysis)?.scrollIntoView(),
      );
  }, [analysis, rememberPassage]);
  // Keep the selected paragraph steady as earlier lines wrap during the slide.
  useLayoutEffect(() => {
    const saved = anchor.current;
    anchor.current = null;
    if (analysis) drawer.current?.scrollTo(0, 0);
    if (!saved) return;
    if (matchMedia("(max-width:760px)").matches) {
      if (analysis)
        document.getElementById(analysis)?.scrollIntoView({ block: "start" });
      return;
    }
    const passage = document.getElementById(saved.id);
    const reader = passage?.closest("main");
    if (!passage || !reader) return;
    const align = () =>
      window.scrollBy(0, passage.getBoundingClientRect().top - saved.top);
    align();
    const observer = new ResizeObserver(align);
    observer.observe(reader);
    // Let a reader who scrolls during the opening animation take over.
    const release = () => {
      if (Math.abs(passage.getBoundingClientRect().top - saved.top) >= 1)
        observer.disconnect();
    };
    window.addEventListener("scroll", release);
    const timer = window.setTimeout(() => {
      observer.disconnect();
      window.removeEventListener("scroll", release);
    }, 300);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", release);
      window.clearTimeout(timer);
    };
  }, [analysis]);
  useEffect(() => {
    if (!analysis) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !dialog.current?.open) closeBreakdown();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [analysis, closeBreakdown]);
  const index =
    panel &&
    typeof panel === "object" &&
    panel.mode !== "Footnote" &&
    panel.mode !== "Breakdown"
      ? indexes[panel.mode]
      : undefined;
  const profile =
    panel && typeof panel === "object" && panel.mode === "Profile"
      ? directory.find((item) => item.key === panel.key)
      : undefined;

  const [target, setTarget] = useState(0);
  const limit = 32;
  const offset = Math.floor(Math.max(0, target - 1) / limit) * limit;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(chapter + "-" + target);
      if (el) {
        el.scrollIntoView();
        el.classList.add("selected");
      } else window.scrollTo(0, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      document.querySelector(".selected")?.classList.remove("selected");
    };
  }, [chapter, target]);
  useEffect(() => {
    const navigate = () => {
      const [c, p] = location.hash.slice(1).split("-").map(Number);
      const index = location.hash && book[c] ? c : 1;
      setAnalysis("");
      setChapter(index);
      show(null);
      setTarget(p > 0 && p <= book[index].paragraphs.length ? p : 0);
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    try {
      setMarks(JSON.parse(localStorage.marks || "[]"));
      resize(Number(localStorage.size) || 21);
      tint(localStorage.theme || "Paper");
    } catch {}
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  const save = useCallback(
    (id: string) =>
      setMarks((prev) => {
        const next = prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [id, ...prev];
        try {
          localStorage.marks = JSON.stringify(next);
        } catch {}
        return next;
      }),
    [],
  );
  const go = (id: string) => {
    show(null);
    if (location.hash === "#" + id) {
      if (id.includes("-")) document.getElementById(id)?.scrollIntoView();
      else window.scrollTo(0, 0);
    } else location.hash = id;
  };
  const contents = (
    <nav aria-label="Table of contents">
      {book.map(({ title }, i) => (
        <button
          key={i}
          onClick={() => go(String(i))}
          aria-current={chapter === i ? "page" : undefined}
        >
          <span>{roman[i] || "·"}</span>
          {title}
        </button>
      ))}
    </nav>
  );
  const results = useMemo(() => searchBook(book, query), [query]);
  return (
    <div data-theme={theme} className={hidden ? "collapsed" : ""}>
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            className="mobile"
            aria-label="Contents"
            aria-haspopup="dialog"
            onClick={() => show("Contents")}
          >
            <PanelLeftOpen />
          </button>
          <button
            className="expand"
            aria-controls="contents"
            aria-expanded={!hidden}
            aria-label={hidden ? "Expand contents" : "Collapse contents"}
            onClick={() => hide((value) => !value)}
          >
            {hidden ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <Logo />
          <div className="brand">
            <strong>Break Dawn</strong>
            <small>A breakdown of The Dawn-Breakers</small>
          </div>
        </div>
        <div className="tools flex items-center">
          <button
            aria-label="Search"
            onClick={() => {
              search("");
              show("Search");
            }}
          >
            <Search />
            <span>Search</span>
          </button>
          <button aria-label="Bookmarks" onClick={() => show("Bookmarks")}>
            <Bookmark />
            <span>Bookmarks</span>
          </button>
          <button
            aria-label="Reading settings"
            onClick={() => show("Reading settings")}
          >
            Aa
          </button>
        </div>
      </header>
      <aside id="contents" inert={hidden}>
        <div className="flex items-center justify-between">
          <h2>
            <List size={20} />
            Contents
          </h2>
        </div>
        {contents}
      </aside>
      <main className={analysis ? "split" : ""} data-active={analysis}>
        <div className="banner">
          <div className="inner">
            <small>
              {roman[chapter]
                ? "Chapter " + roman[chapter]
                : "The Dawn-Breakers"}
              <i />
            </small>
            <h1>
              {chapter === 1 ? (
                <>
                  The Mission of
                  <br /> Shaykh Aḥmad-i-Aḥsá’í
                </>
              ) : (
                current.title
              )}
            </h1>
          </div>
        </div>
        <article
          className="inner"
          style={{ "--size": size + "px" } as React.CSSProperties}
        >
          <div className="legend flex items-center gap-6">
            <IndexLinks />
            <button
              className="ml-auto"
              aria-label="Previous chapter"
              disabled={!chapter}
              onClick={() => go(String(chapter - 1))}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next chapter"
              disabled={!book[chapter + 1]}
              onClick={() => go(String(chapter + 1))}
            >
              <ChevronRight />
            </button>
          </div>
          {offset > 0 && (
            <button
              className="next"
              onClick={() => go(chapter + "-" + (offset - limit + 1))}
            >
              <ChevronLeft /> Previous paragraphs
            </button>
          )}
          {current.paragraphs.slice(offset, offset + limit).map((p, local) => {
            const i = offset + local;
            const id = chapter + "-" + (i + 1);
            return (
              <Passage
                key={id}
                id={id}
                text={p}
                first={i === 0 && !!roman[chapter]}
                open={open}
                save={save}
                saved={marks.includes(id)}
                active={analysis === id}
              />
            );
          })}
          {offset + limit < current.paragraphs.length ? (
            <button
              className="next"
              onClick={() => go(chapter + "-" + (offset + limit + 1))}
            >
              Continue reading · Paragraph {offset + limit + 1}
              <ChevronRight />
            </button>
          ) : (
            book[chapter + 1] && (
              <button className="next" onClick={() => go(String(chapter + 1))}>
                {book[chapter + 1].title}
                <ChevronRight />
              </button>
            )
          )}
          <footer>
            © Bahá’í International Community · The Dawn-Breakers · eBook version
            2, 2024
          </footer>
        </article>
      </main>
      {visibleAnalysis && (
        <section
          {...breakdownExit}
          className="commentary"
          aria-label="Breakdown"
          aria-live="polite"
        >
          <Resize key={String(hidden)} name="Breakdown" />
          <div className="drawer" ref={drawer}>
            <div className="flex items-center justify-between">
              <h2>Breakdown</h2>
              <button aria-label="Close breakdown" onClick={closeBreakdown}>
                <X />
              </button>
            </div>
            <h3>Paragraph {visibleAnalysis.split("-")[1]}</h3>
            <blockquote>
              {book[Number(visibleAnalysis.split("-")[0])].title}
            </blockquote>
            <div className="entry">{entry("Breakdown", visibleAnalysis)}</div>
          </div>
        </section>
      )}
      <dialog
        ref={dialog}
        data-contents={panel === "Contents" || undefined}
        {...dialogExit}
        className={panel === "Search" ? "search-panel" : undefined}
        onCancel={(e) => {
          e.preventDefault();
          show(null);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) show(null);
        }}
        aria-labelledby="panelTitle"
      >
        {panel === "Search" && <Resize name="Search" />}
        {panel && (
          <div className="drawer">
            <div className="flex justify-between items-center">
              {panel !== "Contents" && (
                <button
                  className="drawer-contents"
                  aria-label="Open table of contents"
                  onClick={() => {
                    dialog.current?.scrollTo(0, 0);
                    show("Contents");
                  }}
                >
                  <PanelLeftOpen size={20} />
                </button>
              )}
              <h2 id="panelTitle">
                {typeof panel === "string"
                  ? panel
                  : (index?.heading ?? panel.mode)}
              </h2>
              <button aria-label="Close" onClick={() => show(null)}>
                {panel === "Contents" ? <PanelLeftClose /> : <X />}
              </button>
            </div>
            {panel === "Contents" && contents}
            {panel === "Reading settings" && (
              <>
                <h3>Text size</h3>
                <div className="flex items-center gap-5">
                  {[-1, 1].map((d) => (
                    <button
                      className="chip"
                      aria-label={d < 0 ? "Decrease" : "Increase"}
                      key={d}
                      disabled={size + d < 16 || size + d > 30}
                      onClick={() => {
                        resize(size + d);
                        localStorage.size = size + d;
                      }}
                    >
                      {d < 0 ? <Minus /> : <Plus />}
                    </button>
                  ))}
                  {size}px
                </div>
                <h3>Page color</h3>
                <div className="flex gap-2">
                  {["Paper", "White", "Night"].map((t) => (
                    <button
                      className="chip"
                      key={t}
                      aria-pressed={theme === t}
                      onClick={() => {
                        tint(t);
                        localStorage.theme = t;
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
            {panel === "Search" && (
              <>
                <input
                  autoFocus
                  aria-label="Search book"
                  type="search"
                  placeholder="Search the book…"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query.trim() && (
                  <>
                    <div className="my-4">
                      {results.length === 100 ? "First 100" : results.length}{" "}
                      matching paragraphs
                    </div>
                  </>
                )}
              </>
            )}
            {(panel === "Bookmarks" || panel === "Search") && (
              <>
                {panel === "Bookmarks" &&
                  !marks.length &&
                  "Use the bookmark beside a paragraph to save your place."}
                {(panel === "Bookmarks"
                  ? marks.map((id) => ({ id, at: 0, length: 0, score: 0 }))
                  : results
                ).map(({ id, at, length, score }) => {
                  const [c, n] = id.split("-").map(Number),
                    p = book[c].paragraphs[n - 1];
                  const { from, to } = length
                    ? excerpt(p, at, length)
                    : { from: 0, to: 0 };
                  const start = Math.max(0, from - 45),
                    end = Math.max(start + 145, to + 45);
                  return (
                    <button key={id} className="hit" onClick={() => go(id)}>
                      <b>
                        {book[c].title} · ¶ {n}
                        {score === 2 ? " · Close match" : ""}
                      </b>
                      {start > 0 && "…"}
                      {p.slice(start, from)}
                      {length > 0 && <mark>{p.slice(from, to)}</mark>}
                      {p.slice(to, end)}
                      {p.length > end && "…"}
                    </button>
                  );
                })}
              </>
            )}
            {typeof panel === "object" && (
              <>
                {index && (
                  <a className="chip" href={"/" + index.title.toLowerCase()}>
                    All {index.title.toLowerCase()} →
                  </a>
                )}
                <h3>{panel.key}</h3>
                {profile?.fullName && (
                  <div className="full-name">{profile.fullName}</div>
                )}
                {profile && (
                  <div className="tags">
                    {profile.tags.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                )}
                {panel.mode === "Definition" ? (
                  <TermEntry term={panel.key} go={go} />
                ) : (
                  <div className="entry">
                    {entry(panel.mode, panel.key) || "WIP"}
                  </div>
                )}
                {panel.mode === "Location" && (
                  <LocationMap
                    key={panel.key}
                    name={panel.key}
                    chapter={chapter}
                  />
                )}
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
