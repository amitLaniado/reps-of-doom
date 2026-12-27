import { TOKEN, cookie, json, readCookie, workouts } from "../lib/hevy.js";

export async function GET(request) {
  const token = readCookie(request, TOKEN);
  if (!token) return json({ connected: false });
  try {
    return json({ connected: true, workouts: await workouts(token) });
  } catch (error) {
    console.error(error.message);
    if (error.status === 401 || error.status === 403) return json({ connected: false, error: "expired" }, 200, [cookie(TOKEN, "", 0)]);
    return json({ connected: true, error: error.status === 429 ? "busy" : "hevy" }, 502);
  }
}
