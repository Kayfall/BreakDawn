"use client";

import { useLibrary, remember } from "./use-library";
import { usePosition } from "./use-position";
import { episodeKey } from "./library";
import { ParagraphTools, StudyDashboard, type Selection } from "./study-tools";
import Account, { restoreAccountReturn } from "./account";
import Contents, { readingGuide, epilogue } from "./contents";
import { LocationMap, TermEntry } from "./study-panels";
import {
  Fragment,
  useMemo,
  useLayoutEffect,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import {
  CircleUserRound,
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
import SearchPanel from "./search-panel";
import { useSections } from "./use-sections";
import Passage from "./passage";
import { roman, entry } from "./study";

type Panel =
  | "My study"
  | "Notes and highlights"
  | "Account"
  | "Search"
  | "Bookmarks"
  | "Reading settings"
  | "Contents"
  | Detail
  | null;
function scrollToPassage(el: HTMLElement) {
  const heading = document.getElementById("episode-" + el.id);
  (heading ?? el).scrollIntoView();
  // In a short split reader a long heading can fill the entire reading area.
  if (heading) {
    const bottom =
      el.closest("main")?.getBoundingClientRect().bottom ?? innerHeight;
    if (el.getBoundingClientRect().top + 48 > Math.min(bottom, innerHeight))
      el.scrollIntoView();
  }
}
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
export default function Reader({
  book,
  initial,
}: {
  book: { title: string; count: number }[];
  initial: string[];
}) {
  const [chapter, setChapter] = useState(1),
    [hidden, hide] = useState(false),
    [requestedPanel, show] = useState<Panel>(null),
    [guest, setMarks] = useState<string[]>([]),
    [size, resize] = useState(21),
    [theme, tint] = useState("Paper");
  const [selection, select] = useState<Selection>();
  const study = useCallback((value: Selection) => {
    select(value);
    show("Notes and highlights");
  }, []);
  const [target, setTarget] = useState<{
    paragraph: number;
    episode: boolean;
    resume?: number;
  }>({ paragraph: 0, episode: false });
  const restore = useRef(true);
  const resume = useCallback(
    (position: string) => {
      if (!position || !restore.current) return;
      const [id, fraction] = position.split(":");
      const [c, p] = id.split("-").map(Number);
      if (!book[c] || !Number.isInteger(p) || p < 1 || p > book[c].count)
        return;
      if (location.hash && location.hash !== "#" + id)
        history.replaceState(history.state, "", "/#" + id);
      setChapter(c);
      setTarget({
        paragraph: p,
        episode: false,
        resume: Number(fraction) || 0,
      });
    },
    [book],
  );
  const library = useLibrary(resume);
  const { owner, items, edit } = library;
  const marks = useMemo(
    () =>
      owner
        ? Object.keys(items)
            .filter((k) => k.startsWith("bookmark:"))
            .map((k) => k.split(":")[1])
            .filter((id) => {
              const [c, n] = id.split("-").map(Number);
              return book[c] && n > 0 && n <= book[c].count;
            })
        : guest,
    [owner, items, guest, book],
  );
  const annotations = useMemo(() => {
    const result: Record<string, typeof items> = {};
    for (const [key, value] of Object.entries(items)) {
      const [kind, id] = key.split(":");
      if (kind === "highlight" || kind === "note")
        (result[id] ??= {})[key] = value;
    }
    return result;
  }, [items]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [loginFailed, setLoginFailed] = useState(false);
  const current = book[chapter];
  const [analysis, setAnalysis] = useState("");
  const [panel, dialogExit] = useExit(requestedPanel);
  const [visibleAnalysis, breakdownExit] = useExit(analysis);
  const { sections, failed, retry } = useSections(
    initial,
    chapter,
    typeof panel === "object" && panel?.mode === "Footnote",
    panel === "Bookmarks" ? marks : null,
  );
  const paragraphs = sections[chapter];
  const loadError = (
    <button className="chip" onClick={retry}>
      Couldn’t load text. Retry
    </button>
  );
  const drawer = useRef<HTMLDivElement>(null);
  const open = useCallback((detail: Detail) => {
    if (detail.mode === "Breakdown") setAnalysis(detail.key);
    else show(detail);
  }, []);
  const closeBreakdown = useCallback(() => setAnalysis(""), []);
  useLayoutEffect(() => {
    if (analysis) drawer.current?.scrollTo(0, 0);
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

  usePosition(library, chapter, target, !!paragraphs);
  const limit = 32;
  const offset = Math.floor(Math.max(0, target.paragraph - 1) / limit) * limit;
  // Position the reader before the scroll follower records its new anchor.
  // Each click gets a fresh target, even when the URL is already correct.
  useLayoutEffect(() => {
    if (!paragraphs) return;
    const el = document.getElementById(chapter + "-" + target.paragraph);
    const position = () => {
      if (el) {
        if (target.resume) {
          const bar = document
            .querySelector("header")!
            .getBoundingClientRect().bottom;
          const rect = el.getBoundingClientRect();
          window.scrollBy(
            0,
            rect.top +
              (rect.height * target.resume) / 1000 -
              bar -
              (innerHeight - bar) / 3,
          );
        } else scrollToPassage(el);
        el.classList.add("selected");
      } else window.scrollTo(0, 0);
    };
    let frame: number | undefined;
    if (target.episode) position();
    else frame = requestAnimationFrame(position);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      el?.classList.remove("selected");
    };
  }, [chapter, target, paragraphs]);
  const readerRef = useFollowBreakdown(
    paragraphs ? chapter : -1,
    target,
    setAnalysis,
  );
  useEffect(() => {
    const navigate = () => {
      const [c, p] = location.hash.slice(1).split("-").map(Number);
      const index = location.hash && book[c] ? c : 1;
      setAnalysis("");
      setChapter(index);
      show(null);
      setTarget({
        paragraph: p > 0 && p <= book[index].count ? p : 0,
        episode: false,
      });
    };
    const result = restoreAccountReturn();
    const isReload =
      (
        performance.getEntriesByType(
          "navigation",
        )[0] as PerformanceNavigationTiming
      )?.type === "reload";
    restore.current = !!result || !location.hash || isReload;
    const interacted = () => {
      restore.current = false;
    };
    window.addEventListener("pointerdown", interacted);
    window.addEventListener("wheel", interacted);
    window.addEventListener("hashchange", interacted);
    window.addEventListener("keydown", interacted);
    navigate();
    if (result) {
      setLoginFailed(result === "failed");
      show("Account");
    }
    window.addEventListener("hashchange", navigate);
    try {
      const saved: unknown = JSON.parse(localStorage.marks || "[]");
      if (Array.isArray(saved))
        setMarks(
          saved.filter(
            (id) =>
              typeof id === "string" &&
              /^\d+-\d+$/.test(id) &&
              book[Number(id.split("-")[0])],
          ),
        );
      resize(Number(localStorage.size) || 21);
      tint(localStorage.theme || "Paper");
    } catch {}
    return () => {
      window.removeEventListener("pointerdown", interacted);
      window.removeEventListener("wheel", interacted);
      window.removeEventListener("hashchange", interacted);
      window.removeEventListener("keydown", interacted);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      if (panel === "Contents")
        dialog.current
          ?.querySelector('[aria-current="page"]')
          ?.scrollIntoView({ block: "nearest" });
    } else dialog.current?.close();
  }, [panel]);
  const save = useCallback(
    (id: string) => {
      if (owner) {
        const key = "bookmark:" + id;
        edit([{ key, value: items[key] ? null : "1" }]);
        return;
      }
      setMarks((prev) => {
        const next = prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [id, ...prev];
        try {
          localStorage.marks = JSON.stringify(next);
        } catch {}
        return next;
      });
    },
    [owner, items, edit],
  );
  const go = (id: string) => {
    show(null);
    if (location.hash === "#" + id) {
      if (id.includes("-")) {
        const el = document.getElementById(id);
        if (el) scrollToPassage(el);
      } else window.scrollTo(0, 0);
    } else location.hash = id;
  };
  function goToEpisode(nextChapter: number, paragraph: number) {
    const id = nextChapter + "-" + paragraph;
    // Avoid the native hash jump and the general hashchange handler, which
    // closes Breakdown. Keep the normal paragraph URL for sharing and Back.
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    show(null);
    setChapter(nextChapter);
    setTarget({ paragraph, episode: true });
    setAnalysis((current) => (current ? id : ""));
  }
  const myStudy = (
    <button className="chip" onClick={() => show("My study")}>
      My study
    </button>
  );
  const contents = (
    <Contents
      items={items}
      book={book}
      chapter={chapter}
      go={go}
      onEpisode={goToEpisode}
    />
  );
  const font = Number(items.size) || size;
  const { part, episodes } = readingGuide(chapter);

  return (
    <div
      data-theme={items.theme || theme}
      className={hidden ? "collapsed" : ""}
    >
      {library.error && !panel && (
        <button className="sync-warning" onClick={() => show("Account")}>
          Sync paused · Review
        </button>
      )}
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
            aria-label="Account"
            aria-haspopup="dialog"
            onClick={() => {
              setLoginFailed(false);
              show("Account");
            }}
          >
            <CircleUserRound />
            <span>Account</span>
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
          {owner && myStudy}
        </div>
        {contents}
      </aside>
      <main
        ref={readerRef}
        className={analysis ? "split" : ""}
        data-active={analysis}
      >
        <div className="banner">
          <div className="inner">
            <small>
              {roman[chapter]
                ? "Part " + part?.number + " · Chapter " + roman[chapter]
                : "The Dawn-Breakers"}
              <i />
            </small>
            <h1>
              {chapter === 1 ? (
                <>
                  The Mission of
                  <br /> Shaykh Aḥmad-i-Aḥsá’í
                </>
              ) : chapter === 27 ? (
                epilogue
              ) : (
                current.title
              )}
            </h1>
          </div>
        </div>
        <article
          className="inner"
          style={{ "--size": font + "px" } as React.CSSProperties}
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
          {!paragraphs &&
            (failed ? loadError : <p role="status">Loading text…</p>)}
          {paragraphs?.slice(offset, offset + limit).map((p, local) => {
            const i = offset + local;
            const id = chapter + "-" + (i + 1);
            const episode =
              episodes?.findLastIndex((e) => e.start <= i + 1) ?? -1;
            const currentEpisode = episodes?.[episode];
            return (
              <Fragment key={id}>
                {currentEpisode &&
                  (currentEpisode.start === i + 1 || local === 0) && (
                    <h2 id={"episode-" + id} className="episode-heading">
                      <small>
                        Episode {chapter}.{episode + 1}
                        {currentEpisode.start !== i + 1 && " · continued"}
                      </small>
                      {currentEpisode.title}
                      {owner && (
                        <button
                          className="complete"
                          aria-pressed={
                            !!items[episodeKey(chapter, currentEpisode.start)]
                          }
                          onClick={() => {
                            const key = episodeKey(
                              chapter,
                              currentEpisode.start,
                            );
                            edit([{ key, value: items[key] ? null : "1" }]);
                          }}
                        >
                          {items[episodeKey(chapter, currentEpisode.start)]
                            ? "✓ Completed"
                            : "Mark complete"}
                        </button>
                      )}
                    </h2>
                  )}
                <Passage
                  id={id}
                  text={p}
                  first={i === 0 && !!roman[chapter]}
                  open={open}
                  save={save}
                  items={annotations[id]}
                  signedIn={!!owner}
                  study={study}
                  saved={marks.includes(id)}
                  active={analysis === id}
                />
              </Fragment>
            );
          })}
          {offset + limit < current.count ? (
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
              <h2 id="panelTitle">
                {typeof panel === "string"
                  ? panel
                  : (index?.heading ?? panel.mode)}
              </h2>
              <button aria-label="Close" onClick={() => show(null)}>
                {panel === "Contents" ? <PanelLeftClose /> : <X />}
              </button>
            </div>
            {library.error && (
              <div role="alert">
                {library.error}{" "}
                <button className="chip" onClick={library.retry}>
                  Retry sync
                </button>
              </div>
            )}
            {owner && (
              <div className="sync" role="status">
                {library.saving
                  ? "Saving…"
                  : library.error
                    ? "Sync paused"
                    : "Synced"}
              </div>
            )}
            {panel === "My study" && owner && (
              <StudyDashboard
                library={library}
                book={book}
                go={go}
                guest={guest}
              />
            )}
            {panel === "Notes and highlights" && owner && selection && (
              <ParagraphTools
                key={owner + selection.id}
                selection={selection}
                library={library}
              />
            )}
            {panel === "Account" && (
              <>
                {owner && (
                  <div className="study-tools">
                    {myStudy}
                    <label>
                      <input
                        type="checkbox"
                        checked={items.sync !== "off"}
                        onChange={(e) => {
                          edit([
                            {
                              key: "sync",
                              value: e.target.checked ? null : "off",
                            },
                          ]);
                          if (!e.target.checked)
                            edit([{ key: "position", value: null }]);
                        }}
                      />
                      Sync my reading position
                    </label>
                    <small>
                      Select text and open the pencil beside its paragraph to
                      highlight it or save a private note.
                    </small>
                  </div>
                )}
                <Account failed={loginFailed} />
              </>
            )}
            {panel === "Contents" && (
              <>
                {owner && myStudy}
                {contents}
              </>
            )}
            {panel === "Reading settings" && (
              <>
                <h3>Text size</h3>
                <div className="flex items-center gap-5">
                  {[-1, 1].map((d) => (
                    <button
                      className="chip"
                      aria-label={d < 0 ? "Decrease" : "Increase"}
                      key={d}
                      disabled={font + d < 16 || font + d > 30}
                      onClick={() => {
                        if (owner)
                          edit([{ key: "size", value: String(font + d) }]);
                        else {
                          resize(font + d);
                          remember("size", String(font + d));
                        }
                      }}
                    >
                      {d < 0 ? <Minus /> : <Plus />}
                    </button>
                  ))}
                  {font}px
                </div>
                <h3>Page color</h3>
                <div className="flex gap-2">
                  {["Paper", "White", "Night"].map((t) => (
                    <button
                      className="chip"
                      key={t}
                      aria-pressed={(items.theme || theme) === t}
                      onClick={() => {
                        if (owner) edit([{ key: "theme", value: t }]);
                        else {
                          tint(t);
                          remember("theme", t);
                        }
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
            {panel === "Search" && <SearchPanel book={book} go={go} />}
            {panel === "Bookmarks" && (
              <>
                {owner && myStudy}
                {!marks.length &&
                  "Use the bookmark beside a paragraph to save your place."}
                {failed && loadError}
                {marks.map((id) => {
                  const [c, n] = id.split("-").map(Number);
                  const p = sections[c]?.[n - 1];
                  return (
                    <button key={id} className="hit" onClick={() => go(id)}>
                      <b>
                        {book[c].title} · ¶ {n}
                      </b>
                      {p
                        ? p.slice(0, 145) + (p.length > 145 ? "…" : "")
                        : "Loading text…"}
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
                    {panel.mode === "Footnote" && !sections[32]
                      ? failed
                        ? loadError
                        : "Loading note…"
                      : entry(panel.mode, panel.key, sections[32]) || "WIP"}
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
