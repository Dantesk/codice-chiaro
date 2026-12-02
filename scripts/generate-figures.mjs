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

const SHAPES = ["server", "database", "cloud", "agent", "user", "attacker", "laptop", "phone", "document", "email", "code", "lock", "key", "shield", "firewall", "bug", "package", "chip", "globe", "router", "eye", "cube", "sphere"];
const ACTIONS = ["appear", "flow", "attack", "compromise", "block", "shield", "highlight", "leak"];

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
    kind: { type: "string", enum: ["scene3d", "sequence", "chart"] },
    section: { type: "integer", description: "Index (from 0) of the section the figure illustrates; it is shown after that section's text" },
    title: { type: "string" },
    caption: { type: "string", description: "One or two sentences: what the figure shows and why it matters" },
    layout: { type: "string", enum: ["row", "ring", "hub", "column", "grid"], description: "scene3d only" },
    objects: {
      type: "array",
      description: "scene3d only: 2-7 objects",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          shape: { type: "string", enum: SHAPES },
          label: { type: "string", description: "max 3 words" },
          detail: { type: "string", description: "max 4 words" },
          role: { type: "string", enum: ["neutral", "primary", "accent", "danger", "safe"] },
        },
        required: ["id", "shape", "label"],
      },
    },
    links: { type: "array", description: "scene3d only", items: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, kind: { type: "string", enum: ["flow", "attack", "dependency"] } }, required: ["from", "to"] } },
    steps: {
      type: "array",
      description: "scene3d only: 3-7 steps in order; target is an object id or 'from>to' for flow/attack/block/leak",
      items: { type: "object", properties: { action: { type: "string", enum: ACTIONS }, target: { type: "string" }, caption: { type: "string", description: "What happens in this step, precisely (1-2 sentences)" } }, required: ["action", "target", "caption"] },
    },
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
    if (f.kind === "scene3d") {
      const ids = new Set((f.objects ?? []).map((o) => o.id));
      if (ids.size < 2 || ids.size > 7 || !f.layout) return false;
      if ((f.objects ?? []).some((o) => !SHAPES.includes(o.shape))) return false;
      f.links = (f.links ?? []).filter((l) => ids.has(l.from) && ids.has(l.to));
      f.steps = (f.steps ?? []).filter((s) => ACTIONS.includes(s.action) && (s.target.includes(">") ? s.target.split(">").every((x) => ids.has(x.trim())) : ids.has(s.target)));
      return f.steps.length >= 2;
    }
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
- scene3d: an interactive 3D scene of the MECHANISM (who talks to whom, where the data goes, where the attack enters, where it is stopped). Objects are real actors/components with fitting shapes (${SHAPES.join(", ")}). Steps tell the story in order: appear, flow (a>b data), attack (a>b), compromise (object), block (a>b stopped by a control), shield (object protected), highlight (object), leak (a>b exfiltration). Each step caption explains precisely what happens.
- sequence: a sequence diagram of a protocol or of the calls in the code (requests, responses, retries, errors), with the exact names used in the article/code.
- chart: ONLY if the article cites real numbers from its sources; never invent data.
Rules: 2-3 figures per article, each tied to the section it explains, each adding understanding that the text alone does not give. Technical accuracy first: names, order of events and behavior must match the article and the code exactly.`;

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
      `You are the technical reviewer of "Codice Chiaro". Review these figures against the article, its code and its sources. Check: every step and message matches what the article and the code really do, in the right order, with the right names; objects and shapes make sense; captions are correct and precise; chart numbers exist in the sources (otherwise remove the chart); each figure is tied to the right section. Fix everything that is wrong, improve clarity, drop figures that cannot be made accurate. Keep Italian. ${GUIDE}\n\nARTICLE, CODE AND SOURCES:\n${JSON.stringify(material)}\n\nFIGURES TO REVIEW:\n${JSON.stringify(draft.figures)}`,
      REVIEW,
    ),
  );
  const it = validate(review.figures, a.sections.length);
  process.stdout.write(`translating (${it.length} figures, ${review.notes.length} review notes)… `);
  const en = await cached(`fig-en-${p.id}-${hash(it)}`, () =>
    claude(
      `Translate the human-readable text of these figures into natural, precise English: title, caption, labels, details, step captions, message labels and captions, series labels, source. Do NOT change ids, kinds, shapes, layouts, targets, from/to, numbers or the number/order of items.\n\n${JSON.stringify({ figures: it })}`,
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
