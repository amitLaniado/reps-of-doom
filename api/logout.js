import { TOKEN, cookie, json } from "../lib/hevy.js";

export function POST() {
  return json({ connected: false }, 200, [cookie(TOKEN, "", 0)]);
}
