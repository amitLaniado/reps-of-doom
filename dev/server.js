// Runs the real server functions and pages locally.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".ttf": "font/ttf" };
const { headers } = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url)));

export async function start(port = 0) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let response;
    try {
      if (url.pathname.startsWith("/api/")) {
        const handlers = await import(`..${url.pathname}.js`);
        response = handlers[req.method]
          ? await handlers[req.method](new Request(url, { method: req.method, headers: req.headers }))
          : new Response(null, { status: 405 });
      } else {
        const path = url.pathname === "/" ? "/index.html" : extname(url.pathname) ? url.pathname : `${url.pathname}.html`;
        response = new Response(await readFile(new URL(`../public${path}`, import.meta.url)), { headers: { "content-type": TYPES[extname(path)] ?? "text/plain" } });
      }
    } catch (error) {
      response = new Response(error.message, { status: 404 });
    }
    for (const { key, value } of headers[0].headers) res.setHeader(key, value);
    for (const [key, value] of response.headers) if (key !== "set-cookie") res.setHeader(key, value);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader("set-cookie", cookies);
    res.writeHead(response.status).end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { server, url: `http://localhost:${server.address().port}` };
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) console.log((await start(Number(process.env.PORT) || 3000)).url);
