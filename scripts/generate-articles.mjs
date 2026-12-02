// Writes the long-form "guided" article for posts already exported in content/posts/*.json:
// an in-depth explanation whose sections point at the exact lines of the example code.
// Italian first, then English. Cached by content hash.
//
// Usage: node scripts/generate-articles.mjs <slug> [...]   (no args = every post without an article)
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIR = path.resolve("content/posts");
const CACHE = path.resolve("content/.translations");
fs.mkdirSync(CACHE, { recursive: true });

export const CATEGORIES = ["ai-engineering", "ai-security", "appsec", "supply-chain", "cloud-devops", "architecture", "api", "data"];

function claude(prompt, schema, effort = "high") {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const args = ["-p", prompt, "--output-format", "json", "--json-schema", JSON.stringify(schema), "--tools", "", "--model", "opus", "--effort", effort];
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

const SECTION = {
  type: "object",
  properties: {
    heading: { type: "string" },
    body: { type: "string", description: "Markdown: paragraphs, bullet lists, `inline code`, **bold**, fenced code only for short commands" },
    code: {
      type: "object",
      description: "The lines of the example this section explains (omit if the section is not about code)",
      properties: { file: { type: "string" }, from: { type: "integer" }, to: { type: "integer" }, note: { type: "string", description: "One line: what to look at in these lines" } },
      required: ["file", "from", "to", "note"],
    },
  },
  required: ["heading", "body"],
};

const ARTICLE = {
  type: "object",
  properties: {
    title: { type: "string" },
    subtitle: { type: "string" },
    tldr: { type: "array", items: { type: "string" }, description: "3 short bullets" },
    sections: { type: "array", items: SECTION, description: "6-10 sections" },
    takeaways: { type: "array", items: { type: "string" }, description: "3-5 practical takeaways" },
  },
  required: ["title", "subtitle", "tldr", "sections", "takeaways"],
};

const META = {
  type: "object",
  properties: {
    category: { type: "string", enum: CATEGORIES },
    tags: { type: "array", items: { type: "string" }, description: "3-6 lowercase tags, English, kebab-case (e.g. prompt-injection, postgresql, idempotency)" },
    level: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
    article: ARTICLE,
  },
  required: ["category", "tags", "level", "article"],
};

const hash = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);
async function cached(key, fn) {
  const f = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v, null, 2));
  return v;
}

const numbered = (code) =>
  code
    .split("\n")
    .map((l, i) => `${String(i + 1).padStart(4)}| ${l}`)
    .join("\n");

/** Keeps code references inside the real files and line ranges. */
function fixRefs(article, files) {
  for (const s of article.sections) {
    if (!s.code) continue;
    const f = files.find((x) => x.filename === s.code.file) ?? files.find((x) => x.filename.endsWith(s.code.file.split("/").pop()));
    if (!f) {
      delete s.code;
      continue;
    }
    const n = f.code.split("\n").length;
    s.code.file = f.filename;
    s.code.from = Math.max(1, Math.min(n, s.code.from));
    s.code.to = Math.max(s.code.from, Math.min(n, s.code.to));
  }
  return article;
}

/* Safety gate: example code must be defensive and harmless for the people who read and run it. */
const SAFETY = {
  type: "object",
  properties: {
    safe: { type: "boolean" },
    issues: { type: "array", items: { type: "string" }, description: "Each problem: file, what it does, why it is harmful" },
  },
  required: ["safe", "issues"],
};

async function safetyReview(p) {
  return cached(`safety-${p.id}-${hash(p.files)}`, () =>
    claude(
      `You are the security reviewer of an educational blog. Check these example files before they are published and run by readers. They are UNSAFE if they contain or enable: exploits or payloads usable against real systems, malware or persistence, credential/token theft or exfiltration, backdoors, obfuscated or downloaded-and-executed code, destructive commands (rm -rf, disk wipes, mass deletions) not clearly confined to a test directory, disabling security controls, scanning or attacking third-party hosts, real secrets. Defensive code (detection, hardening, audits, safe patterns, tests on local data) is SAFE. Examples that would mislead a reader into an insecure practice without a clear warning are UNSAFE too.\n\n${p.files.map((x) => `=== ${x.filename}\n${x.code}`).join("\n\n")}`,
      SAFETY,
    ),
  );
}

const slugs = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json"));
for (const f of files) {
  const p = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  if (slugs.length ? !slugs.includes(p.slug) : p.article) continue;
  process.stdout.write(`${p.slug}: safety review… `);
  const check = await safetyReview(p);
  if (!check.safe) {
    console.log("BLOCKED");
    check.issues.forEach((i) => console.log(`   ! ${i}`));
    continue;
  }
  process.stdout.write("writing… ");
  const input = { post: p.it.text, slides: p.it.slides, examples: p.it.examples, sources: p.sources };
  const it = await cached(`article-it-${p.id}-${hash([input, p.files])}`, () =>
    claude(
      `Sei l'autore di "Codice Chiaro", blog tecnico in italiano per sviluppatori e professionisti della sicurezza. Trasforma questo post social e il suo esempio di codice in un ARTICOLO DI APPROFONDIMENTO per il blog (1.800-3.000 parole), che spiega l'argomento nel dettaglio e accompagna il lettore dentro il codice.

Struttura:
- title (può migliorare quello del post), subtitle (una frase), tldr (3 punti).
- 6-10 sections: contesto e perché conta, come funziona davvero il meccanismo (con precisione tecnica), il problema o l'attacco, la soluzione, poi una sezione per ogni parte importante del codice, trade-off e alternative, come provarlo.
- Le sezioni che spiegano il codice hanno "code": file e righe ESATTE (from/to) dell'esempio, prese dalla numerazione qui sotto, con una nota su cosa guardare. Nel body spiega quelle righe: cosa fanno e PERCHÉ sono scritte così.
- takeaways: 3-5 cose pratiche da applicare.
Regole: solo contenuti DIFENSIVI e didattici (mai istruzioni per attaccare, exploit o payload); ricorda dove serve che il codice va capito, adattato e provato in un ambiente isolato, non copiato in produzione; italiano chiaro e preciso, niente hype; fatti e numeri solo dalle fonti indicate; non inventare API o versioni; i nomi di file e simboli tra backtick. Classifica anche category (${CATEGORIES.join(", ")}), tags (inglese, kebab-case) e level.

POST E MATERIALE:
${JSON.stringify(input)}

FILE DELL'ESEMPIO (con numeri di riga):
${p.files.map((x) => `=== ${x.filename}\n${numbered(x.code)}`).join("\n\n")}`,
      META,
    ),
  );
  fixRefs(it.article, p.files);
  process.stdout.write("translating… ");
  const en = await cached(`article-en-${p.id}-${hash(it.article)}`, () =>
    claude(
      `Translate this Italian technical blog article into natural, precise English. Keep the same structure, the same number of sections and the same "code" objects (file, from, to unchanged; translate only "note"). Keep markdown, backticks, code identifiers and numbers exactly.\n\n${JSON.stringify(it.article)}`,
      ARTICLE,
      "medium",
    ),
  );
  fixRefs(en, p.files);
  const words = it.article.sections.reduce((a, s) => a + s.body.split(/\s+/).length, 0);
  // figures and stage are generated separately (generate-figures.mjs, generate-stage.mjs): keep them
  const prev = p.article;
  p.article = {
    category: it.category,
    tags: it.tags,
    level: it.level,
    readingMinutes: Math.max(3, Math.round(words / 200)),
    it: { ...it.article, figures: prev?.it?.figures, stage: prev?.it?.stage },
    en: { ...en, figures: prev?.en?.figures, stage: prev?.en?.stage },
    figureReview: prev?.figureReview,
    stageReview: prev?.stageReview,
    safety: check,
  };
  fs.writeFileSync(path.join(DIR, f), JSON.stringify(p, null, 2));
  console.log(`ok (${it.article.sections.length} sections, ~${words} words)`);
}
