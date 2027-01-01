import { ranges, type Items } from "./library";
import { indexes } from "./index-links";
import { memo, useMemo } from "react";
import { ListTree, Bookmark, StickyNote } from "lucide-react";
import { hasBreakdown } from "./study";
import { annotate, type Detail } from "./catalog";
export default memo(function Passage({
  text,
  id,
  first,
  saved,
  items,
  active,
  open,
  save,
}: {
  text: string;
  id: string;
  first: boolean;
  saved: boolean;
  items?: Items;
  active: boolean;
  open: (d: Detail) => void;
  save: (id: string) => void;
}) {
  const n = id.split("-")[1];
  return (
    <section id={id} className="passage">
      <div className="actions">
        <span>{n}</span>
        <button
          aria-label={"Bookmark paragraph " + n}
          aria-pressed={saved}
          onClick={() => save(id)}
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
        </button>
        {items?.["note:" + id] && (
          <button
            title="Edit paragraph note"
            aria-label={"Edit note for paragraph " + n}
            data-annotation={"note:" + id}
          >
            <StickyNote size={16} />
          </button>
        )}
      </div>
      <p className={first ? "initial" : ""}>
        {useMemo(() => {
          const marks = items ? ranges(items, id) : [];
          const notes = items ? ranges(items, id, "note") : [];
          const annotations = [...marks, ...notes];
          let offset = 0;
          return annotate(text, id).map(({ text: label, detail }, i) => {
            const visible =
              first && i === 0
                ? label.replace(
                    /^[A-Z]+\b/,
                    (w) => w[0] + w.slice(1).toLowerCase(),
                  )
                : label;
            const labelText =
              detail?.mode === "Footnote" ? label.slice(1, -1) : visible;
            const base = offset;
            offset += labelText.length;
            // Split at every boundary so overlapping notes and highlights
            // can share text without duplicating any characters.
            const edges = new Set([base, offset]);
            for (const h of annotations) {
              if (h.start > base && h.start < offset) edges.add(h.start);
              if (h.end > base && h.end < offset) edges.add(h.end);
            }
            const boundaries = [...edges].sort((a, b) => a - b);
            const display = annotations.length
              ? boundaries.slice(1).map((end, index) => {
                  const start = boundaries[index];
                  const piece = labelText.slice(start - base, end - base);
                  const active = annotations.filter(
                    (h) => h.start <= start && h.end >= end,
                  );
                  if (!active.length) return piece;
                  const color = active.find((h) =>
                    h.key.startsWith("highlight:"),
                  )?.color;
                  return (
                    <mark
                      key={start}
                      data-annotation={active.map((h) => h.key).join(" ")}
                      data-color={color}
                      data-note={
                        active.some((h) => h.key.startsWith("note:")) ||
                        undefined
                      }
                      role={detail ? undefined : "button"}
                      tabIndex={detail ? undefined : 0}
                    >
                      {piece}
                    </mark>
                  );
                })
              : labelText;
            if (!detail) return display;
            if (detail.mode === "Footnote")
              return (
                <sup key={i}>
                  <button onClick={() => open(detail)}>{display}</button>
                </sup>
              );
            return (
              <span
                key={i}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    open(detail);
                  }
                }}
                className={
                  detail.mode === "Breakdown"
                    ? undefined
                    : indexes[detail.mode].style
                }
                onClick={() => open(detail)}
              >
                {display}
              </span>
            );
          });
        }, [text, id, first, open, items])}
      </p>
      {hasBreakdown(id, text) && (
        <button
          className="breakdown"
          aria-label={`Breakdown for paragraph ${n}`}
          aria-expanded={active}
          onClick={() => !active && open({ mode: "Breakdown", key: id })}
        >
          <ListTree size={18} aria-hidden="true" />
          <span aria-hidden="true" className="breakdown-label">
            Breakdown
          </span>
        </button>
      )}
    </section>
  );
});
