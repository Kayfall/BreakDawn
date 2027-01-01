"use client";

import { episodeKeys } from "./library";
import type { Library } from "./use-library";
import type { StudyTab } from "./study-tools";
import {
  Search,
  StickyNote,
  Highlighter,
  CircleCheck,
  Bookmark,
  Pencil,
  LogOut,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type Action = "status" | "login" | "logout" | "delete";
type Member = { id: string; email: string; name: string; avatar?: string };

export function restoreAccountReturn() {
  const result = new URLSearchParams(location.search).get("account");
  if (result !== "welcome" && result !== "failed") return;
  let passage = "";
  try {
    passage = sessionStorage.getItem("accountReturn") || "";
    sessionStorage.removeItem("accountReturn");
  } catch {}
  history.replaceState(
    history.state,
    "",
    "/" + (/^\d+-\d+$/.test(passage) ? "#" + passage : ""),
  );
  return result;
}

// Closing the drawer should not abort a refresh after its token has rotated.
// Share an in-flight status check across rapid closes and reopens.
let checking: Promise<Response> | undefined;
export function readStatus() {
  checking ??= fetch("/auth/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).finally(() => {
    checking = undefined;
  });
  return checking.then((response) => response.clone());
}

type ProfileProps = {
  library: Library;
  openStudy: (tab: StudyTab) => void;
  openBookmarks: () => void;
  openSearch: () => void;
};

function Profile({
  member,
  library,
  openStudy,
  openBookmarks,
  openSearch,
  rename,
}: ProfileProps & { member: Member; rename: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const { items, edit, owner } = library;
  const initials = member.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const keys = Object.keys(items);
  const count = (kind: string) =>
    keys.filter((k) => k.startsWith(kind + ":")).length;
  const completed = episodeKeys.filter((k) => items[k]).length;
  const cards = [
    {
      label: "Progress",
      icon: CircleCheck,
      amount: completed + "/" + episodeKeys.length,
      action: () => openStudy("Progress"),
    },
    {
      label: "Notes",
      icon: StickyNote,
      amount: count("note"),
      action: () => openStudy("Notes"),
    },
    {
      label: "Highlights",
      icon: Highlighter,
      amount: count("highlight"),
      action: () => openStudy("Highlights"),
    },
    {
      label: "Bookmarks",
      icon: Bookmark,
      amount: count("bookmark"),
      action: openBookmarks,
    },
  ];
  async function saveName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (!name || saving) return;
    setSaving(true);
    setError(false);
    try {
      const response = await fetch("/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, owner: member.id }),
      });
      if (!response.ok) throw Error();
      rename(name);
      setEditing(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <section className="profile-card" aria-label="Reader profile">
        <div className="profile-heading">
          <span className="avatar" aria-hidden="true">
            {member.avatar && !photoFailed ? (
              <img
                src={member.avatar}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              initials
            )}
          </span>
          <div>
            <button
              className="profile-name"
              aria-label="Edit display name"
              title="Edit display name"
              onClick={() => {
                setEditing(true);
                setError(false);
              }}
            >
              <bdi>{member.name}</bdi>
              <Pencil size={14} />
            </button>
            <div className="profile-email">{member.email}</div>
          </div>
          <button
            className="profile-search"
            aria-label="Search the book"
            onClick={openSearch}
          >
            <Search size={20} />
          </button>
        </div>
        {editing && (
          <form onSubmit={saveName} className="name-form">
            <label>
              Display name
              <input
                name="name"
                autoFocus
                defaultValue={member.name}
                required
                pattern=".*\S.*"
                maxLength={80}
              />
            </label>
            {error && (
              <div role="alert">Couldn’t save your name. Please try again.</div>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
            <button className="chip" disabled={saving}>
              {saving ? "Saving…" : "Save name"}
            </button>
          </form>
        )}
        {member.id === owner && (
          <>
            <h3>My study</h3>
            <div className="profile-grid">
              {cards.map(({ label, icon: Icon, amount, action }) => (
                <button key={label} onClick={action}>
                  <Icon size={21} />
                  <span>{amount}</span>
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      {member.id === owner && (
        <label className="profile-sync">
          <input
            type="checkbox"
            checked={items.sync !== "off"}
            onChange={(e) => {
              edit([{ key: "sync", value: e.target.checked ? null : "off" }]);
              if (!e.target.checked) edit([{ key: "position", value: null }]);
            }}
          />
          Sync my reading position
        </label>
      )}
    </>
  );
}

export default function Account({
  failed,
  ...props
}: { failed: boolean } & ProfileProps) {
  const [member, setMember] = useState<Member | null>(null);
  const [pending, setPending] = useState(true);
  const [message, setMessage] = useState(
    failed ? "Google sign-in was canceled or couldn’t be completed." : "",
  );
  const [confirm, setConfirm] = useState(false);
  const [verify, setVerify] = useState(false);
  const [retry, setRetry] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  async function run(action: Action, signal?: AbortSignal) {
    setPending(true);
    if (action !== "status" || retry) setMessage("");
    try {
      const response =
        action === "status"
          ? await readStatus()
          : await fetch("/auth/" + action, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                confirm: action === "delete" ? member?.id : undefined,
              }),
              signal,
            });
      const data = await response.json();
      if (signal?.aborted) return;
      if (data.unavailable) {
        setUnavailable(true);
        setMessage(
          "Accounts are unavailable on this site. You can still read as a guest.",
        );
        return;
      }
      if (data.reauthenticate) {
        setVerify(true);
        setConfirm(false);
        setMessage(
          "For your security, sign in again with the same Google account, then confirm deletion within five minutes.",
        );
        return;
      }
      if (!response.ok) throw new Error();
      setRetry(false);
      setVerify(false);
      setConfirm(false);
      if (action === "login") {
        try {
          const passages = Array.from(
            document.querySelectorAll<HTMLElement>(".passage"),
          );
          const current = passages.find(
            (el) => el.getBoundingClientRect().bottom > innerHeight / 3,
          );
          sessionStorage.setItem(
            "accountReturn",
            current?.id ?? passages.at(-1)?.id ?? "",
          );
        } catch {}
        location.assign(data.url);
        return;
      }
      if (action === "status" && !data.id)
        window.dispatchEvent(new Event("reader-signout"));
      if (data.expired)
        setMessage("Your session ended. Sign in again to continue.");
      if (action === "logout" || action === "delete") {
        window.dispatchEvent(new Event("reader-signout"));
        try {
          localStorage.setItem("reader-signout", String(Date.now()));
          if (member) localStorage.removeItem("place:" + member.id);
        } catch {}
      }
      setMember(data.id ? data : null);
      if (action === "logout") setMessage("Signed out on this device.");
      if (action === "delete")
        setMessage("Your Break Dawn account was deleted.");
    } catch {
      if (signal?.aborted) return;
      if (action === "status") setMember(null);
      setRetry(true);
      setMessage(
        action === "status"
          ? "Couldn’t reach the account service. Check your connection and try again."
          : "Couldn’t complete the request. Check your account status and try again.",
      );
    } finally {
      if (!signal?.aborted) setPending(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void run("status", controller.signal);
    return () => controller.abort();
  }, []);

  return (
    <div className="account">
      {member ? (
        <Profile
          key={member.id}
          member={member}
          {...props}
          rename={(name) => setMember({ ...member, name })}
        />
      ) : (
        <h3>Break Dawn</h3>
      )}
      <p role="status">{pending ? "Please wait…" : message}</p>
      {!pending &&
        !unavailable &&
        (retry ? (
          <>
            <button className="chip" onClick={() => run("status")}>
              Check account status
            </button>
            {!member && (
              <button className="chip" onClick={() => run("login")}>
                Continue with Google
              </button>
            )}
          </>
        ) : !member || verify ? (
          <>
            {!member && (
              <p>
                Use Google to sign in or create an account. Break Dawn receives
                your email and basic profile. Reading is free without an
                account.
              </p>
            )}
            <button className="chip" onClick={() => run("login")}>
              Continue with Google
            </button>
            {verify && (
              <button className="chip" onClick={() => run("status")}>
                Cancel
              </button>
            )}
          </>
        ) : confirm ? (
          <>
            <p>
              Permanently delete your Break Dawn account, notes, highlights,
              progress and synced bookmarks? Your Google account and guest
              bookmarks will stay intact.
            </p>
            <button className="chip" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button className="chip danger" onClick={() => run("delete")}>
              Permanently delete account
            </button>
          </>
        ) : (
          <div className="account-actions">
            <button onClick={() => run("logout")}>
              <LogOut size={17} />
              Sign out
            </button>
            <button className="danger" onClick={() => setConfirm(true)}>
              <Trash2 size={16} />
              Delete account
            </button>
          </div>
        ))}
      <p className="text-sm text-[var(--muted)]">
        Guest bookmarks stay on this device. Signed-in study data is private to
        your account and hidden after sign-out.
      </p>
    </div>
  );
}
