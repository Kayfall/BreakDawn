import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  StickyNote,
  Eraser,
  Check,
  X,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { colors, ranges } from "./library";
import type { Library } from "./use-library";

type Anchor = {
  id: string;
  start: number;
  end: number;
  range: Range;
  linked?: HTMLElement | null;
  notes?: string[];
};

function selection(): Anchor | undefined {
  const sel = window.getSelection();
  if (!sel?.rangeCount || sel.isCollapsed) return;
  const range = sel.getRangeAt(0).cloneRange();
  const node = range.commonAncestorContainer;
  const root = (node instanceof Element ? node : node.parentElement)?.closest(
    ".passage > p",
  );
  const quote = range.toString();
  if (!root || !quote.trim()) return;
  const before = range.cloneRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return {
    id: root.parentElement!.id,
    start,
    end: start + quote.length,
    range,
  };
}

export function SelectionTools({ library }: { library: Library }) {
  const [anchor, setAnchor] = useState<Anchor>();
  const [editing, setEditing] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const { edit, items } = library;
  function close() {
    setEditing("");
    setAnchor(undefined);
    window.getSelection()?.removeAllRanges();
  }
  useEffect(() => {
    let dragging = false;
    function changed() {
      if (editing || dragging || box.current?.contains(document.activeElement))
        return;
      const next = selection();
      if (next) setAnchor(next);
      else setAnchor((old) => (old?.notes ? old : undefined));
    }
    function down(e: PointerEvent) {
      if (box.current?.contains(e.target as Node)) return;
      dragging = e.pointerType === "mouse";
      setAnchor(undefined);
      setEditing("");
    }
    function up() {
      if (!dragging) return;
      dragging = false;
      changed();
    }
    function activate(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape" && (editing || anchor)) {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        if (e.key !== "Enter" && e.key !== " ") return;
      }
      const target = e.target as HTMLElement;
      const passage = target.closest?.(".passage");
      if (!passage) return;
      if (selection() && e instanceof MouseEvent) {
        e.stopPropagation();
        return;
      }
      const mark = target.closest<HTMLElement>("[data-annotation]");
      if (!mark) return;
      e.preventDefault();
      e.stopPropagation();
      const keys = mark.dataset.annotation!.split(" ");
      const notes = keys.filter((k) => k.startsWith("note:"));
      const key = notes[0] ?? keys[0];
      const [, id, a, b] = key.split(":");
      const text = passage.querySelector("p")!.textContent;
      const start = Number(a) || 0,
        end = Number(b) || text.length;
      const range = document.createRange();
      range.selectNodeContents(mark);
      const linked = mark.parentElement?.closest<HTMLElement>(
        'button,[role="button"]',
      );
      setAnchor({
        id,
        start,
        end,
        range,
        notes,
        linked,
      });
      if (!a || (notes.length === 1 && keys.length === 1 && !linked))
        setEditing(key);
    }
    document.addEventListener("selectionchange", changed);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("keydown", activate, true);
    document.addEventListener("click", activate, true);
    return () => {
      document.removeEventListener("selectionchange", changed);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      document.removeEventListener("keydown", activate, true);
      document.removeEventListener("click", activate, true);
    };
  }, [editing, anchor]);

  useLayoutEffect(() => {
    if (!anchor) return;
    const popup = box.current!;
    const viewport = window.visualViewport;
    // A saved note can span multiple marks across links and other annotations.
    const marks =
      editing &&
      document
        .getElementById(anchor.id)
        ?.querySelectorAll(
          'p mark[data-annotation~="' + CSS.escape(editing) + '"]',
        );
    const range = anchor.range.cloneRange();
    if (marks && marks.length) {
      range.setStartBefore(marks[0]);
      range.setEndAfter(marks[marks.length - 1]);
    } else if (editing && editing.split(":").length === 2) {
      const paragraph = document.getElementById(anchor.id)?.querySelector("p");
      if (paragraph) range.selectNodeContents(paragraph);
    }
    if (editing && CSS.highlights) {
      CSS.highlights.set("note-selection", new Highlight(range));
      window.getSelection()?.removeAllRanges();
    }
    function place() {
      const rect = range.getBoundingClientRect();
      const top =
        Math.max(
          document.querySelector("header")!.getBoundingClientRect().bottom,
          viewport?.offsetTop ?? 0,
        ) + 8;
      const bottom =
        (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight) - 8;
      const left = (viewport?.offsetLeft ?? 0) + 8;
      const width = (viewport?.width ?? innerWidth) - 16;
      popup.style.maxWidth = width + "px";
      popup.style.maxHeight = Math.max(80, bottom - top) + "px";
      if (editing) {
        const space = Math.max(rect.top - top, bottom - rect.bottom) - 12;
        popup.style.setProperty(
          "--note-height",
          Math.min(300, Math.max(154, space), Math.max(154, bottom - top - 2)) +
            "px",
        );
      }
      const h = popup.offsetHeight,
        w = popup.offsetWidth;
      const x = Math.max(
        left,
        Math.min(left + width - w, rect.left + (rect.width - w) / 2),
      );
      const below = rect.bottom + 10;
      const y =
        below + h <= bottom || bottom - rect.bottom >= rect.top - top
          ? below
          : rect.top - h - 10;
      popup.style.left = x + "px";
      popup.style.top = Math.max(top, Math.min(bottom - h, y)) + "px";
      popup.style.visibility =
        !editing && (rect.bottom < top || rect.top > bottom)
          ? "hidden"
          : "visible";
    }
    place();
    if (editing)
      popup.querySelector("textarea")?.focus({ preventScroll: true });
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      if (editing) CSS.highlights?.delete("note-selection");
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [anchor, editing]);
  if (!anchor) return null;
  const { id, start, end, linked } = anchor;
  const suffix = id + ":" + start + ":" + end;
  const key = "highlight:" + suffix;
  const overlaps = ranges(items, id).filter(
    (h) => h.start < end && h.end > start,
  );
  const notes = anchor.notes?.length ? anchor.notes : ["note:" + suffix];
  return (
    <div
      ref={box}
      className="selection-popup"
      role={editing ? "dialog" : "group"}
      aria-label={editing ? "Edit private note" : "Selection tools"}
      onMouseDown={(e) => {
        if (!editing) e.preventDefault();
      }}
    >
      {editing ? (
        <form
          className="note-editor"
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(
              new FormData(e.currentTarget).get("note"),
            ).trim();
            if (value) {
              edit([{ key: editing, value }]);
              close();
            }
          }}
        >
          <div>
            <strong>Private note</strong>
            {items[editing] && (
              <button
                type="button"
                aria-label="Delete note"
                onClick={() => {
                  edit([{ key: editing, value: null }]);
                  close();
                }}
              >
                <Trash2 size={17} />
              </button>
            )}
            <button type="submit" title="Save note" aria-label="Save note">
              <Check size={20} />
            </button>
            <button
              type="button"
              aria-label="Close note"
              title="Close note"
              onClick={close}
            >
              <X size={18} />
            </button>
          </div>
          <textarea
            name="note"
            aria-label="Private note"
            required
            maxLength={8000}
            rows={3}
            defaultValue={items[editing] ?? ""}
            placeholder="Write a note…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                e.currentTarget.form?.requestSubmit();
            }}
          />
        </form>
      ) : (
        <div className="selection-bar">
          <div>
            <div className="flex">
              {colors.map((color) => (
                <button
                  key={color}
                  data-color={color}
                  aria-label={color}
                  title={color}
                  aria-pressed={items[key] === color}
                  onClick={() => {
                    edit([
                      { key, value: color },
                      ...overlaps
                        .filter((h) => h.key !== key)
                        .map((h) => ({ key: h.key, value: null })),
                    ]);
                    close();
                  }}
                >
                  <span>{items[key] === color && <Check size={15} />}</span>
                </button>
              ))}
              {!!overlaps.length && (
                <button
                  title="Remove highlight"
                  aria-label="Remove highlight"
                  onClick={() => {
                    edit(overlaps.map((h) => ({ key: h.key, value: null })));
                    close();
                  }}
                >
                  <Eraser size={18} />
                </button>
              )}
            </div>
            Highlight
          </div>
          {notes.map((note, i) => (
            <button key={note} onClick={() => setEditing(note)}>
              <span>
                <StickyNote size={18} />
              </span>
              {items[note] ? "Edit note" : "Note"}
              {notes.length > 1 ? " " + (i + 1) : ""}
            </button>
          ))}
          {linked && (
            <button
              onClick={() => {
                close();
                linked.click();
              }}
            >
              <span>
                <ExternalLink size={17} />
              </span>
              Open link
            </button>
          )}
        </div>
      )}
    </div>
  );
}
