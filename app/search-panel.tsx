import { useEffect, useState } from "react";
import type { Hits } from "./book-search";

// Only the latest query needs to run after a busy worker finishes.
let worker: Worker | undefined;
let pending = "";
let busy = false;
function schedule(query: string) {
  pending = query;
  if (!busy && worker && pending.trim()) {
    busy = true;
    worker.postMessage(pending);
    pending = "";
  }
}
function startWorker() {
  if (!worker) {
    worker = new Worker(new URL("./search.worker.ts", import.meta.url));
    worker.onmessage = () => {
      busy = false;
      schedule(pending);
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      busy = false;
      pending = "";
    };
  }
  return worker;
}

type Result = { query: string; hits: Hits };

export default function SearchPanel({
  book,
  go,
}: {
  book: { title: string }[];
  go: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result>();
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (fallback) return;
    let active: Worker;
    try {
      active = startWorker();
    } catch {
      setFallback(true);
      return;
    }
    const receive = (event: MessageEvent<Result>) => setResult(event.data);
    const error = () => setFallback(true);
    active.addEventListener("message", receive);
    active.addEventListener("error", error);
    return () => {
      pending = "";
      active.removeEventListener("message", receive);
      active.removeEventListener("error", error);
    };
  }, [fallback]);
  useEffect(() => {
    if (!fallback) return schedule(query);
    if (!query.trim()) return;
    let current = true;
    setFailed(false);
    import("./book-search")
      .then(({ findPassages }) => {
        if (current) setResult({ query, hits: findPassages(query) });
      })
      .catch(() => {
        if (current) setFailed(true);
      });

    return () => {
      current = false;
    };
  }, [query, fallback]);

  const hits = query.trim() && result?.query === query ? result.hits : null;
  return (
    <>
      <input
        autoFocus
        aria-label="Search book"
        type="search"
        placeholder="Search the book…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() && (
        <div role="status" className="my-4">
          {failed
            ? "Search unavailable. Please reload and try again."
            : hits
              ? (hits.length === 100 ? "First 100" : hits.length) +
                " matching paragraphs"
              : "Searching…"}
        </div>
      )}
      {hits?.map(({ id, score, before, match, after }) => {
        const [c, n] = id.split("-").map(Number);
        return (
          <button key={id} className="hit" onClick={() => go(id)}>
            <b>
              {book[c].title} · ¶ {n}
              {score === 2 ? " · Close match" : ""}
            </b>
            {before}
            <mark>{match}</mark>
            {after}
          </button>
        );
      })}
    </>
  );
}
