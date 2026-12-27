// Entry point for Cloudflare Workers. Vercel uses the files in api/ directly and ignores this one.
import * as login from "./api/login.js";
import * as callback from "./api/callback.js";
import * as workouts from "./api/workouts.js";
import * as logout from "./api/logout.js";

const ROUTES = {
  "/api/login": login,
  "/api/callback": callback,
  "/api/workouts": workouts,
  "/api/logout": logout,
};

export default {
  fetch(request) {
    const route = ROUTES[new URL(request.url).pathname];
    if (!route) return new Response("Not found", { status: 404 });
    const handler = Object.hasOwn(route, request.method) ? route[request.method] : null;
    return handler ? handler(request) : new Response("Method not allowed", { status: 405 });
  },
};
