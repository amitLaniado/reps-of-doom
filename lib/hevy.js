// Everything that talks to Hevy. The access token lives only in an HttpOnly cookie in the visitor's browser.
const SITE = "https://hevy.com";
const API = "https://api.hevyapp.com/v1";
const PAGE_SIZE = 10;
const MAX_PAGES = 5;

export const TOKEN = "__Host-doom_token";
export const STATE = "__Host-doom_state";

export function cookie(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function readCookie(request, name) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at < 0 || part.slice(0, at).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(at + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function redirect(location, cookies = []) {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const value of cookies) headers.append("set-cookie", value);
  return new Response(null, { status: 302, headers });
}

export function json(body, status = 200, cookies = []) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  for (const value of cookies) headers.append("set-cookie", value);
  return new Response(JSON.stringify(body), { status, headers });
}

/** Null until the two secrets are set on the server. */
export function settings(request, env = process.env) {
  if (!env.HEVY_CLIENT_ID || !env.HEVY_CLIENT_SECRET) return null;
  return {
    id: env.HEVY_CLIENT_ID,
    secret: env.HEVY_CLIENT_SECRET,
    redirect: env.HEVY_REDIRECT_URI || new URL("/api/callback", request.url).href,
  };
}

export function authorizeUrl(app, state) {
  return `${SITE}/oauth/authorize?${new URLSearchParams({ client_id: app.id, redirect_uri: app.redirect, state })}`;
}

export async function exchange(app, code) {
  const response = await fetch(`${SITE}/api/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: app.id, client_secret: app.secret }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Hevy refused the sign-in (${response.status})`);
  const { access_token: token, expires_in: seconds } = await response.json();
  if (typeof token !== "string" || !token) throw new Error("Hevy sent no access token");
  return { token, seconds: Number(seconds) > 0 ? Number(seconds) : 3600 };
}

const number = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

/** Keeps only what the song needs. Notes, descriptions and user ids never leave this function. */
export function simplify(workout) {
  return {
    id: String(workout.id),
    title: String(workout.title || "Untitled workout"),
    start: workout.start_time,
    exercises: (workout.exercises ?? []).map((exercise) => ({
      id: String(exercise.exercise_template_id ?? exercise.title),
      title: String(exercise.title || "Unknown exercise"),
      sets: (exercise.sets ?? []).map((set) => ({
        type: String(set.type ?? "normal"),
        weight: number(set.weight_kg),
        reps: Math.round(number(set.reps)),
        seconds: number(set.duration_seconds),
      })),
    })),
  };
}

async function page(token, index) {
  const response = await fetch(`${API}/workouts?page=${index}&pageSize=${PAGE_SIZE}`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  // An account without workouts may answer 404 for its first page
  if (response.status === 404) return { page_count: 0, workouts: [] };
  if (!response.ok) throw Object.assign(new Error(`Hevy answered ${response.status}`), { status: response.status });
  return response.json();
}

/** The latest 50 workouts, newest first. */
export async function workouts(token) {
  const first = await page(token, 1);
  const count = Math.min(MAX_PAGES, first.page_count ?? 1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, count - 1) }, (_, i) => page(token, i + 2)));
  return [first, ...rest]
    .flatMap((part) => part.workouts ?? [])
    .map(simplify)
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
}
