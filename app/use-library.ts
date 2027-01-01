import { useCallback, useEffect, useRef, useState } from "react";
import { readStatus } from "./account";
import { type Items, type Change } from "./library";

export function local(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

async function request(owner: string, changes?: Change[]) {
  const response = await fetch("/auth/study", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ owner, changes }),
    keepalive: !!changes && JSON.stringify(changes).length < 15000,
  });
  if (response.status === 401 || response.status === 409)
    window.dispatchEvent(new Event("reader-signout"));
  if (!response.ok) throw Error("Sync failed");
  return response.json();
}

export function useLibrary(resume: (position: string) => void) {
  const [items, setItems] = useState<Items>({});
  const [owner, setOwner] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const generation = useRef(0);
  const pending = useRef(new Map<string, Change>());
  const busy = useRef(false);
  const loaded = useRef("");
  const first = useRef(true);

  const refresh = useCallback(async () => {
    if (busy.current || pending.current.size) return;
    const ticket = ++generation.current;
    try {
      const response = await readStatus();
      const status = await response.json();
      if (ticket !== generation.current) return;
      if (!response.ok && !status.unavailable) throw Error();
      const id = status.id || "";
      if (loaded.current !== id) {
        loaded.current = "";
        setOwner("");
        setItems({});
      }
      const next: Items = id ? (await request(id)).items : {};
      if (ticket !== generation.current || pending.current.size) return;
      setItems(next);
      loaded.current = id;
      setOwner(id);
      setError("");
      if (first.current) {
        first.current = false;
        resume(
          id
            ? next.sync === "off"
              ? local("place:" + id)
              : next.position
            : local("guest-place"),
        );
      }
    } catch {
      if (ticket === generation.current)
        setError("Couldn’t load your study data. Retry to reconnect.");
    } finally {
      if (ticket === generation.current) setReady(true);
    }
  }, [resume]);

  const flush = useCallback(async function flushChanges() {
    if (busy.current || !loaded.current) return;
    if (!pending.current.size) return;
    const ticket = ++generation.current;
    busy.current = true;
    setSaving(true);
    try {
      while (pending.current.size) {
        const list = Array.from(pending.current.values());
        const group = list
          .filter((c) => (c.value === null) === (list[0].value === null))
          .slice(0, 500);
        await request(loaded.current, group);
        if (ticket !== generation.current) return;
        for (const entry of group)
          if (pending.current.get(entry.key) === entry)
            pending.current.delete(entry.key);
      }
      setError("");
    } catch {
      if (ticket === generation.current)
        setError("Changes haven’t synced. Retry before leaving this page.");
    } finally {
      if (ticket === generation.current) {
        busy.current = false;
        setSaving(false);
      }
    }
  }, []);

  const edit = useCallback(
    (changes: Change[]) => {
      if (!loaded.current || !changes.length) return;
      for (const change of changes) pending.current.set(change.key, change);
      if (changes.some((c) => c.key !== "position"))
        setItems((old) => {
          const next = { ...old };
          for (const { key, value } of changes)
            if (value === null) delete next[key];
            else next[key] = value;
          return next;
        });
      void flush();
    },
    [flush],
  );

  useEffect(() => {
    function clear() {
      ++generation.current;
      loaded.current = "";
      busy.current = false;
      pending.current.clear();
      setSaving(false);
      setOwner("");
      setItems({});
      setError("");
      setReady(true);
    }
    function storage(e: StorageEvent) {
      if (e.key === "reader-signout") clear();
    }
    function visible() {
      if (!document.hidden) void refresh();
    }
    function retry() {
      if (pending.current.size) void flush();
      else void refresh();
    }
    function restored(e: PageTransitionEvent) {
      if (e.persisted) {
        clear();
        void refresh();
      }
    }
    function warn(e: BeforeUnloadEvent) {
      if (Array.from(pending.current.keys()).some((k) => k !== "position")) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    void refresh();
    window.addEventListener("reader-signout", clear);
    window.addEventListener("storage", storage);
    window.addEventListener("online", retry);
    window.addEventListener("pageshow", restored);
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", visible);
    return () => {
      ++generation.current;
      window.removeEventListener("reader-signout", clear);
      window.removeEventListener("storage", storage);
      window.removeEventListener("online", retry);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh, flush]);

  return {
    owner,
    ready,
    items,
    edit,
    error,
    saving,
    refresh,
    retry: () => (pending.current.size ? flush() : refresh()),
  };
}
export type Library = ReturnType<typeof useLibrary>;
