import { storage } from "../../reader-storage";
import { createServerClient } from "@supabase/ssr";
import { createClient, type AuthError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
function json(data: object, status = 200) {
  return Response.json(data, { status, headers });
}

function site(request: NextRequest) {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL
      ? "https://break-dawn.vercel.app"
      : request.nextUrl.origin)
  );
}

async function session(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || request.nextUrl.origin !== site(request)) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      secure: site(request).startsWith("https:"),
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items)
          jar.set(name, value, options);
      },
    },
  });
}

type Context = { params: Promise<{ action: string }> };

export async function GET(request: NextRequest, context: Context) {
  if ((await context.params).action !== "callback") return json({}, 404);
  const code = request.nextUrl.searchParams.get("code");
  let success = false;
  try {
    const auth = (await session(request))?.auth;
    if (auth && code) {
      const { data, error } = await auth.exchangeCodeForSession(code);
      success = !error && data.user?.app_metadata.provider === "google";
      if (!success && data.session) await auth.signOut({ scope: "local" });
    }
  } catch {
    // Avoid forwarding provider errors or authorization codes to the reader.
  }
  return new Response(null, {
    status: 303,
    headers: {
      ...headers,
      Location: success ? "/?account=welcome" : "/?account=failed",
    },
  });
}

// Supabase may return 400 when a persisted refresh token is no longer valid.
// Network failures and service errors must never invalidate a usable session.
function endedSession(error: AuthError) {
  return (
    error.name === "AuthSessionMissingError" ||
    error.status === 401 ||
    error.status === 403 ||
    [
      "refresh_token_not_found",
      "refresh_token_already_used",
      "session_expired",
      "session_not_found",
      "bad_jwt",
      "user_not_found",
    ].includes(error.code ?? "")
  );
}

export async function POST(request: NextRequest, context: Context) {
  if (
    request.headers.get("origin") !== request.nextUrl.origin ||
    request.headers.get("content-type") !== "application/json"
  )
    return json({}, 403);
  const { action } = await context.params;
  try {
    const db = await session(request);
    const auth = db?.auth;
    if (!auth || !db) return json({ unavailable: true }, 503);
    if (action === "login") {
      const { data, error } = await auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: site(request) + "/auth/callback",
          queryParams: { prompt: "select_account" },
        },
      });
      return error ? json({}, 502) : json({ url: data.url });
    }
    if (action === "logout") {
      const { error } = await auth.signOut({ scope: "local" });
      return json({}, error ? 502 : 200);
    }
    if (
      action !== "profile" &&
      action !== "study" &&
      action !== "status" &&
      action !== "delete"
    )
      return json({}, 404);
    const {
      data: { user },
      error,
    } = await auth.getUser();
    if (error) {
      if (!endedSession(error)) return json({}, 502);
      return json(
        { expired: error.name !== "AuthSessionMissingError" },
        action === "status" ? 200 : 401,
      );
    }
    if (!user || user.is_anonymous || user.app_metadata.provider !== "google")
      return json({}, action === "status" ? 200 : 401);

    if (action === "status") {
      // Google identity data is for display only. Authorization uses the verified user above.
      const google = user.identities?.find(
        (i) => i.provider === "google",
      )?.identity_data;
      const metadata = user.user_metadata ?? {};
      const name =
        [
          metadata.break_dawn_name,
          google?.name,
          metadata.full_name,
          metadata.name,
          user.email?.split("@")[0],
        ].find((value) => typeof value === "string" && value.trim()) ||
        "Reader";
      const photo = google?.picture ?? metadata.avatar_url;
      const avatar =
        typeof photo === "string" &&
        /^https:\/\/lh[0-9]+\.googleusercontent\.com\//.test(photo)
          ? photo
          : undefined;
      return json({
        id: user.id,
        email: user.email,
        name: name.trim().slice(0, 80),
        avatar,
      });
    }
    // A second tab could have switched accounts since the prompt opened.
    const body = await request.json();
    if (action === "profile") {
      if (body?.owner !== user.id) return json({}, 409);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 80 || /[\x00-\x1f\x7f]/.test(name))
        return json({}, 400);
      const { error } = await auth.updateUser({
        data: { break_dawn_name: name },
      });
      return error ? json({}, 502) : json({ name });
    }
    if (action === "study") {
      const result = await storage(db, user.id, body);
      return json(result, result.error ?? 200);
    }
    if (body.confirm !== user.id) return json({}, 409);
    const { data } = await auth.getClaims();
    const recent = data?.claims.amr?.some(
      (entry) =>
        typeof entry === "object" &&
        entry.method === "oauth" &&
        entry.timestamp > Date.now() / 1000 - 300,
    );
    if (!recent || data?.claims.sub !== user.id)
      return json({ reauthenticate: true }, 403);

    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return json({}, 503);
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const result = await admin.auth.admin.deleteUser(user.id);
    if (result.error) return json({}, 502);
    await auth.signOut({ scope: "local" });
    return json({});
  } catch {
    return json({}, 502);
  }
}
