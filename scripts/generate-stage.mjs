// The "stage" of an article: one isometric architecture diagram that changes while the reader scrolls.
// Claude designs it (components on an isometric grid, links, one state per narrative section),
// a second Claude pass reviews it against the article and the code, then it is validated and translated.
//
// Usage: node scripts/generate-stage.mjs [slug ...]   (no args = every article without a stage)
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIR = path.resolve("content/posts");
const CACHE = path.resolve("content/.translations");
fs.mkdirSync(CACHE, { recursive: true });

export const KINDS = ["app", "phone", "browser", "server", "api", "database", "queue", "cache", "cloud", "gateway", "firewall", "user", "attacker", "agent", "terminal", "file", "package", "repo", "lock", "key", "shield", "secret", "vm", "container", "ci"];
const STATUS = ["idle", "active", "ok", "danger", "safe", "dim", "busy"];
const FLOW = ["data", "request", "response", "attack", "blocked", "leak"];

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

const STAGE = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short title of the diagram" },
    components: {
      type: "array",
      description: "3-8 components of the system the article is about",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          kind: { type: "string", enum: KINDS },
          label: { type: "string", description: "max 3 words" },
          detail: { type: "string", description: "max 4 words (technology, role)" },
          x: { type: "integer", description: "isometric grid column 0-4 (left to right along the flow)" },
          y: { type: "integer", description: "isometric grid row 0-3" },
        },
        required: ["id", "kind", "label", "x", "y"],
      },
    },
    links: {
      type: "array",
      items: { type: "object", properties: { id: { type: "string" }, from: { type: "string" }, to: { type: "string" }, label: { type: "string", description: "optional, max 3 words" } }, required: ["id", "from", "to"] },
    },
    states: {
      type: "array",
      description: "One state for each narrative section that benefits from the diagram (sections are indexed from 0). Sections without a state keep the previous one.",
      items: {
        type: "object",
        properties: {
          section: { type: "integer" },
          caption: { type: "string", description: "What the diagram shows now (1-2 sentences, precise)" },
          status: { type: "array", items: { type: "object", properties: { id: { type: "string" }, status: { type: "string", enum: STATUS } }, required: ["id", "status"] } },
          flows: {
            type: "array",
            description: "What travels on the links in this state",
            items: { type: "object", properties: { link: { type: "string" }, kind: { type: "string", enum: FLOW }, reverse: { type: "boolean", description: "true = from 'to' back to 'from'" }, label: { type: "string", description: "max 4 words, e.g. 'POST /payments', 'Idempotency-Key: k1'" } }, required: ["link", "kind"] },
          },
          badges: { type: "array", description: "Short notes attached to components (status codes, counts, values)", items: { type: "object", properties: { on: { type: "string" }, text: { type: "string" }, tone: { type: "string", enum: ["info", "ok", "danger", "warn"] } }, required: ["on", "text"] } },
        },
        required: ["section", "caption"],
      },
    },
  },
  required: ["title", "components", "links", "states"],
};

const REVIEW = { type: "object", properties: { stage: STAGE, notes: { type: "array", items: { type: "string" } } }, required: ["stage", "notes"] };

/** Only stages the renderer can draw correctly are kept. */
function validate(st, nSections) {
  const ids = new Set();
  st.components = st.components.filter((c) => KINDS.includes(c.kind) && !ids.has(c.id) && ids.add(c.id)).map((c) => ({ ...c, x: Math.max(0, Math.min(4, c.x)), y: Math.max(0, Math.min(3, c.y)) }));
  // two components on the same cell: move the second one to the nearest free cell
  const taken = new Set();
  for (const c of st.components) {
    let k = `${c.x},${c.y}`;
    for (let d = 1; taken.has(k) && d < 6; d++) {
      const cand = [[c.x + d, c.y], [c.x, c.y + d], [c.x - d, c.y], [c.x, c.y - d]].find(([x, y]) => x >= 0 && x <= 4 && y >= 0 && y <= 3 && !taken.has(`${x},${y}`));
      if (cand) [c.x, c.y] = cand;
      k = `${c.x},${c.y}`;
    }
    taken.add(k);
  }
  const lids = new Set();
  st.links = st.links.filter((l) => ids.has(l.from) && ids.has(l.to) && l.from !== l.to && !lids.has(l.id) && lids.add(l.id));
  st.states = st.states
    .filter((s) => Number.isInteger(s.section) && s.section >= 0 && s.section < nSections)
    .map((s) => ({
      ...s,
      status: (s.status ?? []).filter((x) => ids.has(x.id) && STATUS.includes(x.status)),
      flows: (s.flows ?? []).filter((f) => lids.has(f.link) && FLOW.includes(f.kind)),
      badges: (s.badges ?? []).filter((b) => ids.has(b.on)),
    }))
    .sort((a, b) => a.section - b.section);
  return st.components.length >= 2 && st.states.length >= 2 ? st : null;
}

const hash = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);
async function cached(key, fn) {
  const f = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v, null, 2));
  return v;
}

const GUIDE = `The stage is ONE isometric diagram of the system the article explains, shown next to the text while the reader scrolls.
- Components: the real actors of the article (e.g. app, API, database, payment provider, attacker, agent, proxy, VM, CI runner), with the closest kind among: ${KINDS.join(", ")}.
- Place them on a small isometric grid (x 0-4, y 0-3) following the flow left to right; avoid crossing links; keep related components close.
- States: one per narrative section that the diagram can illustrate (not the sections that are only about code lines). Each state shows exactly what that section describes: which components are active, which are compromised (danger) or protected (safe), what travels on which link (request, response, data, attack, blocked, leak) and short badges (status codes, counts, values).
- Accuracy first: names, order and behavior must match the article and the code. Captions are precise and short.`;

const slugs = process.argv.slice(2);
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
  const file = path.join(DIR, f);
  const p = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!p.article || (slugs.length ? !slugs.includes(p.slug) : p.article.it.stage)) continue;
  const a = p.article.it;
  const material = {
    title: a.title,
    sections: a.sections.map((s, i) => ({ index: i, heading: s.heading, body: s.body, aboutCode: Boolean(s.code) })),
    files: p.files.map((x) => ({ filename: x.filename, code: x.code.slice(0, 5000) })),
  };
  process.stdout.write(`${p.slug}: designing… `);
  const draft = await cached(`stage-draft-${p.id}-${hash(material)}`, () => claude(`Design the stage for this technical article (Italian labels and captions). ${GUIDE}\n\nARTICLE AND CODE:\n${JSON.stringify(material)}`, STAGE));
  process.stdout.write("reviewing… ");
  const review = await cached(`stage-review-${p.id}-${hash([material, draft])}`, () =>
    claude(
      `You are the technical reviewer of "Codice Chiaro". Review this stage against the article and its code: components and their roles, every flow and status in every state, badges and captions must match exactly what the corresponding section says and what the code does. Fix what is wrong, improve clarity, keep Italian. ${GUIDE}\n\nARTICLE AND CODE:\n${JSON.stringify(material)}\n\nSTAGE TO REVIEW:\n${JSON.stringify(draft)}`,
      REVIEW,
    ),
  );
  const it = validate(review.stage, a.sections.length);
  if (!it) {
    console.log("dropped (not valid)");
    continue;
  }
  process.stdout.write(`translating (${it.components.length} components, ${it.states.length} states, ${review.notes.length} review notes)… `);
  const en = await cached(`stage-en-${p.id}-${hash(it)}`, () =>
    claude(`Translate the human-readable text of this diagram into natural, precise English: title, labels, details, link labels, captions, flow labels, badge texts. Do NOT change ids, kinds, coordinates, sections, statuses, flow kinds or the number/order of items.\n\n${JSON.stringify(it)}`, STAGE, "medium"),
  );
  p.article.it.stage = it;
  p.article.en.stage = validate(en, p.article.en.sections.length) ?? it;
  p.article.stageReview = review.notes;
  fs.writeFileSync(file, JSON.stringify(p, null, 2));
  console.log("ok");
  review.notes.forEach((n) => console.log(`   · ${n}`));
}
