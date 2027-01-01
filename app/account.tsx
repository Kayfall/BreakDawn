"use client";

import { useEffect, useState } from "react";

type Action = "status" | "login" | "logout" | "delete";
type Member = { id: string; email: string };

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

export default function Account({ failed }: { failed: boolean }) {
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
      <h3>{member ? "Signed in with Google" : "Break Dawn"}</h3>
      {member && <p>{member.email}</p>}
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
              Delete your Break Dawn account permanently? Your Google account
              and bookmarks on this device will stay intact.
            </p>
            <button className="chip" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button className="chip danger" onClick={() => run("delete")}>
              Permanently delete account
            </button>
          </>
        ) : (
          <>
            <button className="chip" onClick={() => run("logout")}>
              Sign out
            </button>
            <button className="danger" onClick={() => setConfirm(true)}>
              Delete account
            </button>
          </>
        ))}
      <p className="text-sm text-[var(--muted)]">
        Guest bookmarks stay on this device. Signed-in study data is private to
        your account and hidden after sign-out.
      </p>
    </div>
  );
}
