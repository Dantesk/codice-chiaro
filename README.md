# Codice Chiaro

Personal tech blog — **AI & security, coding & architecture** — in Italian and English.

The site is a circuit board rendered with Three.js: every post is a chip, the CPU in the middle connects them.
Opening a post turns the page into data, the camera rides the copper trace as current, the destination chip opens and
the article decodes out of it. Code examples are browsable in the page and live in [`examples/`](./examples).

## Structure

| Path | What |
|---|---|
| `src/components/world/` | The 3D board (React Three Fiber): chips, traces, current pulses, data particles, camera rig |
| `src/lib/board.ts` | Deterministic board geometry: chip slots, Manhattan trace routing, decorative copper |
| `src/lib/nav.ts`, `src/components/Shell.tsx` | The transition director: dissolve → travel → open |
| `src/app/[lang]/` | Static pages for `it` and `en` |
| `content/posts/` | Posts exported from SMCreator (Italian + English, code comments in English) |
| `examples/` | Full source of the examples, one folder per post (published by SMCreator) |

## Develop

```bash
npm install
npm run dev            # http://localhost:3100/it/
npm run export-content -- 10 14 16 20 22 24   # re-export posts from SMCreator
```

The site is a static export (`output: "export"`) deployed to GitHub Pages by `.github/workflows/deploy.yml`
on every push to `main`. Users with *reduced motion* get simple fades instead of the 3D transition.

## License

Code: MIT. Text content © Codice Chiaro.
