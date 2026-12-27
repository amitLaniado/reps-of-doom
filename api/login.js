import { STATE, authorizeUrl, cookie, redirect, settings } from "../lib/hevy.js";

export function GET(request) {
  const app = settings(request);
  if (!app) return redirect("/?error=setup");
  const state = crypto.randomUUID();
  return redirect(authorizeUrl(app, state), [cookie(STATE, state, 600)]);
}
