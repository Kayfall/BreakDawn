import { useEffect, useRef } from "react";
import { remember, type Library } from "./use-library";

// Record the paragraph crossing the reading line and a relative offset for
// passages that run over several screens on a phone.
export function usePosition(
  { owner, ready, items, edit, error }: Library,
  chapter: number,
  target: { paragraph: number; resume?: number },
  loaded: boolean,
) {
  const disabled = items.sync === "off";
  const lastWrite = useRef(0);
  const previous = useRef<{ owner: string; disabled: boolean } | null>(null);
  const paused = !owner && !!error;
  useEffect(() => {
    if (!ready || paused || !loaded) return;
    const reader = document.querySelector("main")!;
    const passages = Array.from(
      reader.querySelectorAll<HTMLElement>(".passage"),
    );
    if (!passages.length) return;
    let timer = 0,
      throttle = 0,
      dirty = false,
      position = "";
    const flush = () => {
      clearTimeout(throttle);
      if (!position || !owner || disabled) return;
      edit([{ key: "position", value: position }]);
      lastWrite.current = Date.now();
      position = "";
    };
    function capture() {
      clearTimeout(timer);
      if (!dirty) return;
      dirty = false;
      const stacked = reader.classList.contains("split") && innerWidth <= 760;
      const bar = document
        .querySelector("header")!
        .getBoundingClientRect().bottom;
      const line =
        bar + (stacked ? reader.clientHeight : innerHeight - bar) / 3;
      const el =
        passages.find((p) => p.getBoundingClientRect().bottom > line) ??
        passages[passages.length - 1];
      const rect = el.getBoundingClientRect();
      const fraction =
        rect.height > line - bar
          ? Math.min(
              999,
              Math.max(0, Math.round(((line - rect.top) * 1000) / rect.height)),
            )
          : 0;
      const value = el.id + ":" + fraction;
      if (!owner || disabled) {
        remember(owner ? "place:" + owner : "guest-place", value);
        return;
      }
      position = value;
      clearTimeout(throttle);
      throttle = window.setTimeout(
        flush,
        Math.max(0, 30000 - (Date.now() - lastWrite.current)),
      );
    }
    function scroll() {
      dirty = true;
      clearTimeout(timer);
      timer = window.setTimeout(capture, 380);
    }
    function leave() {
      capture();
      flush();
    }
    function visibility() {
      if (document.hidden) leave();
    }
    const prior = previous.current;
    previous.current = { owner, disabled };
    // Changing the sync preference moves the current position to its new
    // destination. Signing out must not copy it into the guest profile.
    if (prior?.owner === owner && prior.disabled !== disabled) {
      if (!disabled) remember("place:" + owner, "");
      dirty = true;
      capture();
      flush();
    } else if (
      (!prior || prior.owner === owner) &&
      target.resume === undefined &&
      location.hash
    ) {
      scroll();
    }
    window.addEventListener("scroll", scroll, { passive: true });
    reader.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("scroll", scroll);
      reader.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", visibility);
      clearTimeout(timer);
      clearTimeout(throttle);
    };
  }, [owner, ready, disabled, edit, paused, chapter, target, loaded]);
}
