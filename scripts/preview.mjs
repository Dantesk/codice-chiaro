// Local preview of the static build (out/), served like GitHub Pages:
// folders serve their index.html, unknown URLs get out/404.html with status 404.
//
// Usage: node scripts/preview.mjs [port]   (default 3200)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = path.resolve("out");
const PORT = Number(process.argv[2] || process.env.PORT || 3200);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** Resolves a URL path to a file inside out/ (never outside it). */
function resolve(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    return null;
  }
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    const index = path.join(file, "index.html");
    return fs.existsSync(index) ? index : null;
  }
  if (fs.existsSync(file)) return file;
  // /it/articles (without the trailing slash) → /it/articles/index.html, as GitHub Pages does
  if (fs.existsSync(`${file}.html`)) return `${file}.html`;
  return null;
}

http
  .createServer((req, res) => {
    const file = resolve(req.url || "/");
    const status = file ? 200 : 404;
    const target = file ?? path.join(ROOT, "404.html");
    res.writeHead(status, { "Content-Type": TYPES[path.extname(target)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(target).pipe(res);
  })
  .listen(PORT, () => console.log(`Preview of out/ on http://localhost:${PORT}`));
