# Codice Chiaro

Portfolio and tech blog — **AI, security and software architecture, explained inside the code** — in Italian and English.

Every article is a long-form, guided explanation: while you read, the code panel next to the text opens the right file
and lights up the exact lines being discussed. The full example projects live in [`examples/`](./examples).

## The journey

Navigating is a trip inside the computer, simulating what really happens there:

1. **The page breaks apart** piece by piece and turns into particles sucked into the screen.
2. **Monitor**: RGB subpixels → color filter → liquid crystal / TFT matrix → backlight.
3. **HDMI**: the cable shield, three TMDS data pairs plus the clock pair, 8b/10b symbols on the lanes.
4. **DRAM**: ACTIVATE opens a row into the sense amplifiers, READ selects a column, a BURST leaves on the bus.
5. **CPU**: L3 → L2 → L1 cache hit, then the pipeline fetch → decode → execute → memory → write-back.
6. **AES-256-GCM**: SubBytes, ShiftRows, MixColumns and AddRoundKey on the 4×4 state.
7. **Back to the screen**: the frame goes back through HDMI and the article materializes at the center.

Opening an article plays the full journey (~3.7 s); other pages use a short version. Click, Esc, Space or Enter skip it.
Reduced-motion users get no animation. Phones get the same journey with a wider lens.

## Structure

| Path | What |
|---|---|
| `src/components/journey/` | The journey (React Three Fiber): stations, particles, camera, HUD |
| `src/lib/nav.ts`, `src/components/Shell.tsx` | Transition director: break → journey → assemble; link interception, skip |
| `src/components/GuidedCode.tsx` | Sticky code panel that follows the reading |
| `src/app/[lang]/` | Static pages for `it` and `en`: home, articles (filters + search), code, article |
| `content/posts/` | Posts exported from SMCreator, with the long-form article in both languages |
| `scripts/` | `export-from-smcreator.mjs` (posts + English translation), `generate-articles.mjs` (long-form guided articles) |

## Develop

```bash
npm install
npm run dev                                     # http://localhost:3100/it/
node scripts/export-from-smcreator.mjs 16 20    # export posts from SMCreator
node scripts/generate-articles.mjs              # write the long-form articles that are missing
```

Static export (`output: "export"`) deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
Code comments are always in English.

## License

Code: MIT. Text content © Codice Chiaro.
