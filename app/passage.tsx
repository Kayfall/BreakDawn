import { indexes } from "./index-links";
import { memo, useMemo } from "react";
import { ListTree, Bookmark } from "lucide-react";
import { hasBreakdown } from "./study";
import { annotate, type Detail } from "./catalog";
export default memo(function Passage({
  text,
  id,
  first,
  saved,
  active,
  open,
  save,
}: {
  text: string;
  id: string;
  first: boolean;
  saved: boolean;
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
      </div>
      <p className={first ? "initial" : ""}>
        {useMemo(
          () =>
            annotate(text, id).map(({ text: label, detail }, i) => {
              const display =
                first && i === 0
                  ? label.replace(
                      /^[A-Z]+\b/,
                      (w) => w[0] + w.slice(1).toLowerCase(),
                    )
                  : label;
              if (!detail) return display;
              if (detail.mode === "Footnote")
                return (
                  <sup key={i}>
                    <button onClick={() => open(detail)}>
                      {label.slice(1, -1)}
                    </button>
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
            }),
          [text, id, first, open],
        )}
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
