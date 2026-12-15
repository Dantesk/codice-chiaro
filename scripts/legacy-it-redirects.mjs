// After `next build`: the Italian pages moved from /it/... to the root. Links already shared (social posts,
// READMEs, search engines) still point to /it/...: for every Italian page this writes a tiny page at the old
// address that sends the visitor to the new one (static hosting: no server redirects), with a canonical link
// so search engines move to the new URL. Feeds and share images are copied as they are.
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(/\/+$/, "");
const SKIP = new Set(["_next", "en", "it"]);

function* walk(dir, rel = "") {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!rel && SKIP.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) yield* walk(path.join(dir, e.name), r);
    else yield r;
  }
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
let pages = 0;
let files = 0;
for (const rel of walk(OUT)) {
  const dest = path.join(OUT, "it", rel);
  if (rel.endsWith("index.html")) {
    if (rel === "404/index.html" || rel === "_not-found/index.html") continue;
    const page = rel.slice(0, -"index.html".length); // "", "p/slug/", "articles/"
    const to = `${BASE}/${page}`;
    const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Codice Chiaro</title><meta name="robots" content="noindex"><link rel="canonical" href="${esc(SITE + "/" + page)}"><meta http-equiv="refresh" content="0; url=${esc(to)}"><script>location.replace(${JSON.stringify(to)}+location.search+location.hash)</script></head><body><a href="${esc(to)}">Codice Chiaro</a></body></html>`;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, html);
    pages++;
  } else if (/(^|\/)(og\.png|rss\.xml)$/.test(rel)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(OUT, rel), dest);
    files++;
  }
}
// One root layout serves both languages (client-side language switch) and declares lang="it":
// the static English pages get lang="en" on <html> for crawlers and screen readers.
let en = 0;
for (const rel of walk(path.join(OUT, "en"), "en")) {
  if (!rel.endsWith(".html")) continue;
  const f = path.join(OUT, rel);
  const html = fs.readFileSync(f, "utf8");
  const fixed = html.replace('<html lang="it"', '<html lang="en"');
  if (fixed !== html) {
    fs.writeFileSync(f, fixed);
    en++;
  }
}
console.log(`legacy /it/ redirects: ${pages} pages, ${files} files; lang="en" on ${en} English pages`);
