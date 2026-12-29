import { useEffect, useRef, useState } from "react";

export default function Resize({ name }: { name: "Breakdown" | "Search" }) {
  const handle = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({
    min: 0,
    max: 0,
    value: 0,
    stacked: false,
  });
  const drag = useRef<number | null>(null);
  function stopDrag() {
    if (drag.current === null) return;
    drag.current = null;
    document.documentElement.removeAttribute("data-resizing");
  }
  function update(value?: number) {
    const el = handle.current!;
    const root = el.closest<HTMLElement>("[data-theme]")!;
    const search = name === "Search";
    const stacked = !search && matchMedia("(max-width:760px)").matches;
    const size = stacked
      ? window.innerHeight
      : document.documentElement.clientWidth;
    const rail =
      root.querySelector("aside:not([inert])")?.getBoundingClientRect().width ??
      0;
    const min = Math.min(stacked ? 130 : 280, Math.round(size * 0.75));
    const max = Math.max(
      min,
      Math.floor(
        search ? size * 0.94 : stacked ? size * 0.65 : size - rail - 380,
      ),
    );
    const key = stacked ? "--bottom" : search ? "--search" : "--pane";
    let saved = Number.parseInt(root.style.getPropertyValue(key));
    try {
      if (!saved) saved = Number(localStorage.getItem(key));
    } catch {}
    const initial = search
      ? 440
      : stacked
        ? size * 0.37
        : Math.max(300, Math.min(460, size * 0.3));
    const pixels = Math.round(
      Math.max(min, Math.min(max, value ?? (saved || initial))),
    );
    // Keep the current passage in place as earlier paragraphs reflow.
    const id =
      !search && root.querySelector<HTMLElement>("main")?.dataset.active;
    const passage = id ? document.getElementById(id) : null;
    const top = passage?.getBoundingClientRect().top;
    root.style.setProperty(key, pixels + "px");
    if (
      passage &&
      top !== undefined &&
      !stacked &&
      top < window.innerHeight &&
      top > -passage.offsetHeight
    ) {
      window.scrollBy(0, passage.getBoundingClientRect().top - top);
    }
    if (value !== undefined)
      try {
        localStorage.setItem(key, String(pixels));
      } catch {}
    setRange({ min, max, value: pixels, stacked });
  }
  useEffect(() => {
    const sync = () => update();
    sync();
    window.addEventListener("resize", sync);
    const observer = new ResizeObserver(sync);
    const rail = handle.current
      ?.closest("[data-theme]")
      ?.querySelector("aside");
    if (rail) observer.observe(rail);
    return () => {
      window.removeEventListener("resize", sync);
      observer.disconnect();
      stopDrag();
    };
  }, []);
  const { stacked, min, max, value } = range;
  const point = (e: React.PointerEvent) => (stacked ? e.clientY : e.clientX);
  return (
    <div
      ref={handle}
      className="resize-edge"
      role="separator"
      tabIndex={0}
      aria-label={"Resize " + name}
      aria-orientation={stacked ? "horizontal" : "vertical"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value + " pixels"}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 60 : 16;
        if (e.key === "Home") update(min);
        else if (e.key === "End") update(max);
        else if (e.key === (stacked ? "ArrowUp" : "ArrowLeft"))
          update(value + step);
        else if (e.key === (stacked ? "ArrowDown" : "ArrowRight"))
          update(value - step);
        else return;
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.preventDefault();
        window.getSelection()?.removeAllRanges();
        document.documentElement.dataset.resizing = stacked ? "row" : "column";
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = point(e) + value;
      }}
      onPointerMove={(e) => {
        if (
          drag.current !== null &&
          e.currentTarget.hasPointerCapture(e.pointerId)
        )
          update(drag.current - point(e));
      }}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onLostPointerCapture={stopDrag}
    />
  );
}
