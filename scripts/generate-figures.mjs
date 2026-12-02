// Figures for the articles: Claude designs them, a second Claude pass reviews them against the article,
// the code and the sources (and fixes what is wrong), then they are translated to English.
// Every figure is validated before it is saved: unknown shapes, broken references or empty data are dropped.
//
// Usage: node scripts/generate-figures.mjs [slug ...]   (no args = every article without figures)
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIR = path.resolve("content/posts");
const CACHE = path.resolve("content/.translations");
fs.mkdirSync(CACHE, { recursive: true });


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

const FIGURE = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["sequence", "chart"] },
    section: { type: "integer", description: "Index (from 0) of the section the figure illustrates; it is shown after that section's text" },
    title: { type: "string" },
    caption: { type: "string", description: "One or two sentences: what the figure shows and why it matters" },
    actors: { type: "array", description: "sequence only: 2-5 participants", items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" } }, required: ["id", "label"] } },
    messages: {
      type: "array",
      description: "sequence only: 3-9 messages in order",
      items: {
        type: "object",
        properties: { from: { type: "string" }, to: { type: "string" }, label: { type: "string", description: "Short, e.g. 'POST /payments (Idempotency-Key: k1)'" }, kind: { type: "string", enum: ["call", "return", "async", "error"] }, caption: { type: "string" } },
        required: ["from", "to", "label", "caption"],
      },
    },
    chart: { type: "string", enum: ["bar", "line"], description: "chart only" },
    unit: { type: "string", description: "chart only, e.g. '%', ' ms'" },
    series: { type: "array", description: "chart only: values ONLY from the sources", items: { type: "object", properties: { label: { type: "string" }, value: { type: "number" } }, required: ["label", "value"] } },
    source: { type: "string", description: "chart only: where the numbers come from" },
  },
  required: ["kind", "section", "title", "caption"],
};

const FIGURES = { type: "object", properties: { figures: { type: "array", items: FIGURE } }, required: ["figures"] };
const REVIEW = {
  type: "object",
  properties: {
    figures: { type: "array", items: FIGURE, description: "The corrected figures (drop a figure if it cannot be made accurate)" },
    notes: { type: "array", items: { type: "string" }, description: "What was wrong and what you changed" },
  },
  required: ["figures", "notes"],
};

/** Structural checks: only figures the renderer can draw correctly are kept. */
function validate(figs, nSections) {
  return figs.filter((f) => {
    if (!Number.isInteger(f.section) || f.section < 0 || f.section >= nSections) return false;
    if (f.kind === "sequence") {
      const ids = new Set((f.actors ?? []).map((a) => a.id));
      f.messages = (f.messages ?? []).filter((m) => ids.has(m.from) && ids.has(m.to));
      return ids.size >= 2 && f.messages.length >= 2;
    }
    if (f.kind === "chart") return Array.isArray(f.series) && f.series.length >= 2 && f.series.every((s) => Number.isFinite(s.value)) && Boolean(f.source);
    return false;
  });
}

const hash = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);
async function cached(key, fn) {
  const f = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v, null, 2));
  return v;
}

const GUIDE = `Kinds of figure:
- sequence: a sequence diagram of a protocol or of the calls in the code (requests, responses, retries, errors), with the exact names used in the article/code.
- chart: ONLY if the article cites real numbers from its sources; never invent data.
Rules: 0-2 figures per article (the mechanism is already shown by the isometric stage, generate-stage.mjs: add a figure only for a protocol exchange or real numbers), each tied to the section it explains, each adding understanding that the text alone does not give. Technical accuracy first: names, order of events and behavior must match the article and the code exactly.`;

const slugs = process.argv.slice(2);
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
  const file = path.join(DIR, f);
  const p = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!p.article || (slugs.length ? !slugs.includes(p.slug) : p.article.it.figures?.length)) continue;
  const a = p.article.it;
  const material = {
    title: a.title,
    sections: a.sections.map((s, i) => ({ index: i, heading: s.heading, body: s.body, code: s.code })),
    sources: p.sources,
    files: p.files.map((x) => ({ filename: x.filename, code: x.code.slice(0, 6000) })),
  };
  process.stdout.write(`${p.slug}: designing… `);
  const draft = await cached(`fig-draft-${p.id}-${hash(material)}`, () =>
    claude(`Design the figures for this technical article (Italian labels and captions). ${GUIDE}\n\nARTICLE, CODE AND SOURCES:\n${JSON.stringify(material)}`, FIGURES),
  );
  process.stdout.write("reviewing… ");
  const review = await cached(`fig-review-${p.id}-${hash([material, draft])}`, () =>
    claude(
      `You are the technical reviewer of "Codice Chiaro". Review these figures against the article, its code and its sources. Check: every message matches what the article and the code really do, in the right order, with the right names; captions are correct and precise; chart numbers exist in the sources (otherwise remove the chart); each figure is tied to the right section. Fix everything that is wrong, improve clarity, drop figures that cannot be made accurate. Keep Italian. ${GUIDE}\n\nARTICLE, CODE AND SOURCES:\n${JSON.stringify(material)}\n\nFIGURES TO REVIEW:\n${JSON.stringify(draft.figures)}`,
      REVIEW,
    ),
  );
  const it = validate(review.figures, a.sections.length);
  process.stdout.write(`translating (${it.length} figures, ${review.notes.length} review notes)… `);
  const en = await cached(`fig-en-${p.id}-${hash(it)}`, () =>
    claude(
      `Translate the human-readable text of these figures into natural, precise English: title, caption, labels, details, message labels and captions, series labels, source. Do NOT change ids, kinds, from/to, numbers or the number/order of items.\n\n${JSON.stringify({ figures: it })}`,
      FIGURES,
      "medium",
    ),
  );
  p.article.it.figures = it;
  p.article.en.figures = validate(en.figures, p.article.en.sections.length);
  p.article.figureReview = review.notes;
  fs.writeFileSync(file, JSON.stringify(p, null, 2));
  console.log("ok");
  review.notes.forEach((n) => console.log(`   · ${n}`));
}
