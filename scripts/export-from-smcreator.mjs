// Exports posts from the SMCreator database into content/posts/*.json for the website.
// Each post is published in Italian and English; code comments are always in English.
// Translations are cached by content hash, so re-running only translates what changed.
//
// Usage: node scripts/export-from-smcreator.mjs 10 14 16 20 22 24
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DB = process.env.SMC_DB || path.join(os.homedir(), ".smcreator", "smcreator.db");
const OUT = path.resolve("content/posts");
// public repository with the English examples, written by SMCreator (one folder per post)
const EXAMPLES_DIR = process.env.EXAMPLES_DIR || path.join(os.homedir(), "Workspace", "codice-chiaro-examples");
const CACHE = path.resolve("content/.translations");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const ids = process.argv.slice(2).map(Number).filter(Boolean);
if (!ids.length) {
  console.error("Usage: node scripts/export-from-smcreator.mjs <post id> [...]");
  process.exit(1);
}

const db = new DatabaseSync(DB, { readOnly: true });
const hasView = Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'view' AND name = 'posts_v'").get());
const plain = (s) => (s ?? "").replace(/\*\*/g, "");
const slugify = (s) =>
  plain(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");

/** Runs `claude -p` with a JSON schema and returns the structured output. */
function claude(prompt, schema) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY; // use the Claude Code subscription login
    const args = ["-p", prompt, "--output-format", "json", "--json-schema", JSON.stringify(schema), "--tools", "", "--model", "opus", "--effort", "medium"];
    const child = spawn(process.env.CLAUDE_BIN || "claude", args, { env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => {
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(new Error(j.result || "claude error"));
        resolve(j.structured_output ?? JSON.parse(j.result));
      } catch (e) {
        reject(new Error(`claude exited ${code}: ${err.slice(-400) || out.slice(-400) || e.message}`));
      }
    });
  });
}

const TRANSLATION_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    excerpt: { type: "string" },
    text: { type: "string" },
    slides: { type: "array", items: { type: "object", properties: { heading: { type: "string" }, body: { type: "string" }, items: { type: "array", items: { type: "object", properties: { label: { type: "string" }, detail: { type: "string" } }, required: ["label"] } }, kicker: { type: "string" } }, required: ["heading", "body"] } },
    examples: { type: "array", items: { type: "object", properties: { title: { type: "string" }, description: { type: "string" } }, required: ["title", "description"] } },
    excerptIt: { type: "string" },
  },
  required: ["title", "excerpt", "text", "slides", "examples", "excerptIt"],
};

const COMMENTS_SCHEMA = {
  type: "object",
  properties: { files: { type: "array", items: { type: "object", properties: { filename: { type: "string" }, code: { type: "string" } }, required: ["filename", "code"] } } },
  required: ["files"],
};

async function cached(key, fn) {
  const f = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v, null, 2));
  return v;
}

/** https URL of the examples repository on GitHub, from its "origin" remote (null until it has one). */
function examplesRepoUrl() {
  try {
    const r = execFileSync("git", ["remote", "get-url", "origin"], { cwd: EXAMPLES_DIR, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const m = r.match(/github\.com[:/]+([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
    return m ? `https://github.com/${m[1]}/${m[2]}` : null;
  } catch {
    return null;
  }
}

/**
 * The English files published in the examples repository for this post, in the same order as the examples
 * (SMCreator may add a README.md in front when the examples have none). null if the folder is not there.
 */
function publishedFiles(gh, examples) {
  if (!gh?.folder || !Array.isArray(gh.files)) return null;
  const dir = path.join(EXAMPLES_DIR, gh.folder);
  if (!fs.existsSync(dir)) return null;
  const names = gh.files.length > examples.length ? gh.files.slice(gh.files.length - examples.length) : gh.files;
  if (names.length !== examples.length) return null;
  const files = names.map((name, i) => {
    const f = path.join(dir, name);
    if (!f.startsWith(dir + path.sep) || !fs.existsSync(f)) return null;
    return { filename: name, language: examples[i].language, code: fs.readFileSync(f, "utf8") };
  });
  return files.every(Boolean) ? files : null;
}

const hash = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);

for (const id of ids) {
  // posts_v: the post with the data shared by every version of its content (sources, examples, GitHub, series);
  // older SMCreator databases only have the posts table
  const r = db.prepare(`SELECT * FROM ${hasView ? "posts_v" : "posts"} WHERE id = ?`).get(id);
  if (!r) {
    console.warn(`#${id}: not found, skipped`);
    continue;
  }
  const slides = JSON.parse(r.slides || "[]");
  const examples = JSON.parse(r.examples || "[]");
  const sources = JSON.parse(r.sources || "[]");
  const title = plain(slides[0]?.heading || r.text.split("\n")[0]);
  const it = { title, text: r.text, slides: slides.map((s) => ({ heading: s.heading, body: s.body, kicker: s.scene?.kicker, items: s.scene?.items?.map((i) => ({ label: i.label, detail: i.detail })) })), examples: examples.map((e) => ({ title: e.title, description: e.description })) };

  process.stdout.write(`#${id} "${title}": translating… `);
  const en = await cached(`en-${id}-${hash(it)}`, () =>
    claude(
      `Translate this Italian social post into natural, professional English for a technical blog. Keep **bold** markers, line breaks, bullet characters, numbers, product names, CVE ids and code identifiers exactly. Slides: translate heading, body, kicker and item label/detail, keeping the same order and count. Examples: translate title and description. Also write "excerpt": a 1-2 sentence English summary for the blog index, and "excerptIt": the same summary in Italian.\n\n${JSON.stringify(it)}`,
      TRANSLATION_SCHEMA,
    ),
  );

  // Fallback when the example is not in the examples repository yet: everything in English, same behaviour.
  // (Normally the files come from the repository, already translated and reviewed by SMCreator.)
  const gh = r.github ? JSON.parse(r.github) : null;
  const fromRepo = publishedFiles(gh, examples);
  const code = examples.map((e) => ({ filename: e.filename, code: e.code }));
  const enCode = code.length && !fromRepo
    ? await cached(`code-en-${id}-${hash(code)}`, () =>
        claude(
          `These are source files of an educational example. Translate EVERYTHING that is Italian into natural English: comments, docstrings, log/error/output messages, CLI help, README and Markdown prose, YAML/JSON descriptions and notes. Keep the behaviour identical: same logic, control flow, exit codes, flags, JSON/YAML keys read by programs, and keep regexes or strings that the program must match against Italian input (they are data, not prose). Keep indentation and, where possible, the line count. Return every file, in the same order.\n\n${JSON.stringify(code)}`,
          COMMENTS_SCHEMA,
        ),
      )
    : { files: [] };
  console.log("ok");

  const slug = slugify(title) || `post-${id}`;
  const repo = examplesRepoUrl();
  // same English code as on GitHub when the example is in the repository; otherwise the fallback translation
  const files = fromRepo ?? examples.map((e, i) => ({ filename: e.filename, language: e.language, code: enCode.files[i]?.code ?? e.code }));
  const post = {
    id,
    slug,
    date: (r.published_at || r.scheduled_at || r.created_at).slice(0, 10),
    track: r.track || "news",
    platform: r.platform,
    series: r.series || null,
    externalUrl: r.external_url || null,
    // folder of the example in the public examples repository (written by SMCreator)
    githubUrl: gh?.folder && repo ? `${repo}/tree/main/${gh.folder}` : null,
    sources,
    // visual scene data (charts, diagrams, 3D worlds) shared by both languages
    scenes: slides.map((s) => s.scene || null),
    it: { title, excerpt: en.excerptIt, text: r.text, slides: it.slides, examples: it.examples },
    en: { title: plain(en.title), excerpt: en.excerpt, text: en.text, slides: en.slides, examples: en.examples },
    files,
  };
  // keep what the later steps generated (article, figures, stage): they decide themselves whether to regenerate it
  const file = path.join(OUT, `${slug}.json`);
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  if (prev?.article) post.article = prev.article;
  fs.writeFileSync(file, JSON.stringify(post, null, 2));
}
console.log(`Exported to ${OUT}`);
