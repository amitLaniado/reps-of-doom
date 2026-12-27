import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import server from "../cloudflare.js";

const ask = (path, method = "GET") => server.fetch(new Request(`https://reps.example${path}`, { method }));

test("Cloudflare serves the same addresses as Vercel", async () => {
  assert.deepEqual(await (await ask("/api/workouts")).json(), { connected: false });
  assert.equal((await ask("/api/logout", "POST")).status, 200);
  assert.equal((await ask("/api/logout")).status, 405);
  assert.equal((await ask("/api/nope")).status, 404);
});

test("both hosts send the same security headers", async () => {
  const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8")).headers[0].headers;
  const cloudflare = await readFile(new URL("../public/_headers", import.meta.url), "utf8");
  for (const { key, value } of vercel) assert.ok(cloudflare.includes(`  ${key}: ${value}\n`), key);
});
