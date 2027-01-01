import { ranges, type Items } from "./library";
import { selectedText, type Selection } from "./study-tools";
import { indexes } from "./index-links";
import { memo, useMemo } from "react";
import { ListTree, Bookmark, PencilLine } from "lucide-react";
import { hasBreakdown } from "./study";
import { annotate, type Detail } from "./catalog";
export default memo(function Passage({
  text,
  id,
  first,
  saved,
  items,
  signedIn,
  study,
  active,
  open,
  save,
}: {
  text: string;
  id: string;
  first: boolean;
  saved: boolean;
  items?: Items;
  signedIn: boolean;
  study: (s: Selection) => void;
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
        {signedIn && (
          <button
            title="Notes and highlights"
            aria-label={"Notes and highlights for paragraph " + n}
            data-noted={!!items?.["note:" + id]}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => study(selectedText(id))}
          >
            <PencilLine size={16} />
          </button>
        )}
      </div>
      <p className={first ? "initial" : ""}>
        {useMemo(() => {
          const marks = items ? ranges(items, id) : [];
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
            const pieces = [];
            let cursor = base;
            for (const h of marks) {
              const left = Math.max(cursor, h.start),
                right = Math.min(offset, h.end);
              if (left >= right) continue;
              pieces.push(
                labelText.slice(cursor - base, left - base),
                <mark key={h.key} data-color={h.color}>
                  {labelText.slice(left - base, right - base)}
                </mark>,
              );
              cursor = right;
            }
            const display = pieces.length
              ? [...pieces, labelText.slice(cursor - base)]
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
