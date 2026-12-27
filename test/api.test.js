import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { GET as login } from "../api/login.js";
import { GET as callback } from "../api/callback.js";
import { GET as list } from "../api/workouts.js";
import { POST as logout } from "../api/logout.js";

const HOME = "https://reps.example";
const ask = (path, cookie = "") => new Request(HOME + path, { headers: { cookie } });
const realFetch = globalThis.fetch;
const realError = console.error;
let calls;
let logged;
const fake = (reply) => (globalThis.fetch = async (url, options) => (calls.push([String(url), options]), reply(String(url), options)));

beforeEach(() => {
  calls = [];
  logged = [];
  console.error = (...text) => logged.push(text.join(" "));
  process.env.HEVY_CLIENT_ID = "app-id";
  process.env.HEVY_CLIENT_SECRET = "app-secret";
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

test("sign-in sends people to Hevy and remembers the state", () => {
  const response = login(ask("/api/login"));
  const to = new URL(response.headers.get("location"));
  assert.equal(to.origin + to.pathname, "https://hevy.com/oauth/authorize");
  assert.equal(to.searchParams.get("redirect_uri"), `${HOME}/api/callback`);
  const [saved] = response.headers.getSetCookie();
  assert.ok(saved.startsWith(`__Host-doom_state=${to.searchParams.get("state")};`));
  assert.match(saved, /HttpOnly; Secure; SameSite=Lax/);
  assert.ok(!to.href.includes("app-secret"));
});

test("without the secrets nothing is sent to Hevy", async () => {
  delete process.env.HEVY_CLIENT_SECRET;
  assert.equal(login(ask("/api/login")).headers.get("location"), "/?error=setup");
  assert.equal((await callback(ask("/api/callback?code=c&state=s", "__Host-doom_state=s"))).headers.get("location"), "/?error=setup");
});

test("a sign-in started elsewhere is refused before the code is used", async () => {
  fake(() => assert.fail("must not call Hevy"));
  for (const [path, cookie] of [["?code=c&state=a", "__Host-doom_state=b"], ["?code=c&state=a", ""], ["?code=c", ""], ["?code=c&state=", "__Host-doom_state="]])
    assert.equal((await callback(ask(`/api/callback${path}`, cookie))).headers.get("location"), "/?error=state");
  assert.equal((await callback(ask("/api/callback?error=access_denied&state=s", "__Host-doom_state=s"))).headers.get("location"), "/?error=denied");
});

test("a good sign-in keeps the token in a protected cookie only", async () => {
  fake(() => Response.json({ access_token: "tok=en;1", expires_in: 3600, refresh_token: "r" }));
  const response = await callback(ask("/api/callback?code=abc&state=s", "x=1; __Host-doom_state=s"));
  assert.equal(response.headers.get("location"), "/");
  const saved = response.headers.getSetCookie().find((value) => value.startsWith("__Host-doom_token="));
  assert.match(saved, /^__Host-doom_token=tok%3Den%3B1; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600$/);
  assert.equal(calls[0][0], "https://hevy.com/api/token");
  assert.equal(calls[0][1].body.get("grant_type"), "authorization_code");
});

test("a refused code gives a readable error and logs no secrets", async () => {
  fake(() => new Response("app-secret", { status: 400 }));
  const response = await callback(ask("/api/callback?code=abc&state=s", "__Host-doom_state=s"));
  assert.equal(response.headers.get("location"), "/?error=signin");
  assert.ok(!logged.join().includes("app-secret"));
});

test("workouts come newest first, at most 50, without private notes", async () => {
  fake((url) => {
    const page = Number(new URL(url).searchParams.get("page"));
    return Response.json({
      page_count: 9,
      workouts: Array.from({ length: 10 }, (_, i) => ({
        id: `${page}-${i}`, title: "Leg day", description: "private", user_id: "u",
        start_time: new Date(Date.UTC(2026, 0, 1 + page * 10 + i)).toISOString(),
        exercises: [{ title: "Squat", notes: "private", exercise_template_id: "T", sets: [{ index: 0, type: "normal", weight_kg: null, reps: 5, duration_seconds: null }] }],
      })),
    });
  });
  const body = await (await list(ask("/api/workouts", "__Host-doom_token=tok"))).json();
  assert.equal(body.workouts.length, 50);
  assert.equal(calls.length, 5);
  assert.equal(calls[0][1].headers.authorization, "Bearer tok");
  assert.ok(!JSON.stringify(body).includes("private"));
  assert.deepEqual(body.workouts[0].exercises[0].sets[0], { type: "normal", weight: 0, reps: 5, seconds: 0 });
  const times = body.workouts.map((w) => Date.parse(w.start));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test("no account, an expired one and a broken Hevy are told apart", async () => {
  assert.deepEqual(await (await list(ask("/api/workouts"))).json(), { connected: false });
  fake(() => new Response("", { status: 401 }));
  const expired = await list(ask("/api/workouts", "__Host-doom_token=tok"));
  assert.equal((await expired.json()).error, "expired");
  assert.match(expired.headers.getSetCookie()[0], /Max-Age=0/);
  fake(() => new Response("", { status: 500 }));
  assert.equal((await list(ask("/api/workouts", "__Host-doom_token=tok"))).status, 502);
  fake(() => new Response("", { status: 404 }));
  assert.deepEqual((await (await list(ask("/api/workouts", "__Host-doom_token=tok"))).json()).workouts, []);
  assert.match(logout().headers.getSetCookie()[0], /doom_token=; .*Max-Age=0/);
});
