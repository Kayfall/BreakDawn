import { memo } from "react";
import { ListTree, Bookmark } from "lucide-react";
import { classify, tokens, type Mode } from "./study";
export type Detail = { mode: Mode; key: string };
export default memo(function Passage({
  text,
  id,
  first,
  saved,
  open,
  save,
}: {
  text: string;
  id: string;
  first: boolean;
  saved: boolean;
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
        {text.split(tokens).map((s, i) => {
          if (i % 2 === 0) return s;
          const kind = classify(s);
          const lookup = () =>
            open({
              mode:
                kind === "person"
                  ? "Profile"
                  : kind === "note"
                    ? "Footnote"
                    : "Definition",
              key: kind === "note" ? s : s.replace(/’s$/, ""),
            });
          if (kind === "note")
            return (
              <sup key={i}>
                <button onClick={lookup}>{s.slice(1, -1)}</button>
              </sup>
            );
          return (
            <span
              key={i}
              role="button"
              tabIndex={kind ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  lookup();
                }
              }}
              className={kind}
              onClick={lookup}
            >
              {first && i === 1 && /^[A-Z]+$/.test(s)
                ? s[0] + s.slice(1).toLowerCase()
                : s}
            </span>
          );
        })}
      </p>
      <button
        className="breakdown"
        onClick={() => open({ mode: "Breakdown", key: id })}
      >
        <ListTree size={16} />
        Breakdown
      </button>
    </section>
  );
});
