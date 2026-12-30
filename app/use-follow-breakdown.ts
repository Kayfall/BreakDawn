import { useEffect } from "react";

// Follow the text without scrolling it. On phones the reader has its own
// scroll container above the breakdown, while desktop scrolls the document.
export function useFollowBreakdown(
  active: string,
  select: (id: string) => void,
) {
  useEffect(() => {
    const passage = document.getElementById(active);
    const reader = passage?.closest("main");
    if (!reader || !passage) return;

    const paragraphs = Array.from(
      reader.querySelectorAll<HTMLElement>(".passage"),
    ).filter((element) => element.querySelector(".breakdown"));
    const index = paragraphs.indexOf(passage);
    if (index < 0) return;

    const stacked = matchMedia("(max-width:760px)");
    const header = document.querySelector("header");
    let previousTop = passage.getBoundingClientRect().top;
    let frame = 0;
    const follow = () => {
      frame = 0;
      const top = passage.getBoundingClientRect().top;
      const movement = previousTop - top;
      // Opening or resizing the panel adjusts scroll to keep this top fixed.
      if (
        Math.abs(movement) < 1 ||
        document.documentElement.hasAttribute("data-resizing")
      )
        return;
      previousTop = top;

      const start = header?.getBoundingClientRect().bottom ?? 0;
      const end = stacked.matches
        ? reader.getBoundingClientRect().bottom
        : window.innerHeight;
      const line = start + (end - start) / 3;
      const scroller = stacked.matches ? reader : document.documentElement;
      let next = index;
      if (movement > 0) {
        // Short final paragraphs may never reach the reading line.
        const atEnd =
          scroller.scrollTop + scroller.clientHeight >=
          scroller.scrollHeight - 1;
        while (
          next + 1 < paragraphs.length &&
          (atEnd || paragraphs[next + 1].getBoundingClientRect().top <= line)
        )
          next++;
      } else {
        while (next > 0 && paragraphs[next].getBoundingClientRect().top > line)
          next--;
      }
      if (next !== index) select(paragraphs[next].id);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(follow);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    reader.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      reader.removeEventListener("scroll", schedule);
    };
  }, [active, select]);
}
