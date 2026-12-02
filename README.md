# Codice Chiaro

Portfolio and tech blog — **AI, security and software architecture, explained inside the code** — in Italian and English.

Every article is a long-form, guided explanation: while you read, the code panel next to the text opens the right file
and lights up the exact lines being discussed. The full example projects live in [`examples/`](./examples).

## Figures

Articles are illustrated with figures designed by Claude and **reviewed by a second Claude pass** against the article,
the code and the sources (wrong steps are fixed, unsupported numbers are removed), then validated before saving:

- **Interactive 3D scenes** of the mechanism (React Three Fiber): real actors and components (server, database, agent,
  attacker, lock, key…), links, and a step-by-step script — flow, attack, compromise, block, shield, leak. Drag to rotate,
  play/pause, step back and forth; the state of past steps persists.
- **Sequence diagrams** of protocols and calls, with the current message highlighted.
- **Charts** only with numbers taken from the sources.

Navigation is plain and instant. Switching language decodes the words on screen into the other language, in place.

## Structure

| Path | What |
|---|---|
| `src/components/figures/` | Figure engine: 3D scenes, sequence diagrams, charts, step playback |
| `src/lib/morph.ts` | Language switch: words morph into the other language |
| `src/components/GuidedCode.tsx` | Sticky code panel that follows the reading |
| `src/app/[lang]/` | Static pages for `it` and `en`: home, articles (filters + search), code, article |
| `content/posts/` | Posts exported from SMCreator, with the long-form article in both languages |
| `scripts/` | `export-from-smcreator.mjs` (posts + English), `generate-articles.mjs` (long-form guided articles), `generate-figures.mjs` (figures: design → review → translate) |

## Develop

```bash
npm install
npm run dev                                     # http://localhost:3100/it/
node scripts/export-from-smcreator.mjs 16 20    # export posts from SMCreator
node scripts/generate-articles.mjs              # write the long-form articles that are missing
node scripts/generate-figures.mjs               # design, review and translate the figures
```

Static export (`output: "export"`) deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
Code comments are always in English.

## License

Code: MIT. Text content © Codice Chiaro.

## Stage (isometric diagram that follows the reading)

`node scripts/generate-stage.mjs [slug]` — Claude designs one isometric diagram per article with a state for each
narrative section, a second Claude pass reviews it against the article and the code, then it is validated and translated.
The page shows it next to the text and switches state while the reader scrolls (code sections show the code instead).

## Local preview

`npm run build && npm run preview` serves `out/` on http://localhost:3200 like GitHub Pages does
(folders serve `index.html`, unknown URLs get the site's `404.html`).
