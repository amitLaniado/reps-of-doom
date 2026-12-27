import { STATE, TOKEN, cookie, exchange, readCookie, redirect, settings } from "../lib/hevy.js";

export async function GET(request) {
  const app = settings(request);
  if (!app) return redirect("/?error=setup");
  const query = new URL(request.url).searchParams;
  const forget = cookie(STATE, "", 0);
  const state = readCookie(request, STATE);
  // The state must match the one from this browser, or someone else started this sign-in
  if (!state || query.get("state") !== state) return redirect("/?error=state", [forget]);
  if (!query.get("code")) return redirect("/?error=denied", [forget]);
  try {
    const { token, seconds } = await exchange(app, query.get("code"));
    return redirect("/", [forget, cookie(TOKEN, token, seconds)]);
  } catch (error) {
    console.error(error.message);
    return redirect("/?error=signin", [forget]);
  }
}
