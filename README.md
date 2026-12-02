# Codice Chiaro

Portfolio and tech blog — **AI, security and software architecture, explained inside the code** — in Italian and English.

Every article is a long-form, guided explanation: while you read, the code panel next to the text opens the right file
and lights up the exact lines being discussed. The full example projects live in [`examples/`](./examples).

## The journey

Navigating is a trip inside the computer, simulating what really happens there:

1. **The page breaks apart** piece by piece, tilting and sinking into the screen in 3D, and turns into particles.
2. **Monitor**: RGB subpixels and black matrix → twisting liquid-crystal molecules → TFT matrix (gate/data lines) →
   LED backlight → monitor board with the scaler → HDMI receptacle (steel shell, 19 gold contacts).
3. **HDMI cable**: copper braid, four foil-shielded twisted pairs (3 TMDS data + clock), service wires (CEC, DDC, +5V, HPD),
   differential signal (one conductor high, its twin low).
4. **Motherboard and DDR5**: length-matched serpentine traces, vias, capacitors → DDR5 module (DRAM packages, PMIC,
   gold fingers) → inside a DRAM chip: 1T1C cells on word/bit lines, ACTIVATE, READ, BURST.
5. **CPU**: the heat spreader lifts off (delid) → die shot (cores, L3 slices, memory controller, I/O) → SRAM cache walls
   L3 → L2 → L1 → pipeline running `VAESDEC xmm1, xmm2`.
6. **AES-NI**: decrypting the TLS record — InvShiftRows, InvSubBytes, AddRoundKey, InvMixColumns on the 4×4 state.
7. **Back to the screen**: the frame rushes back and the article materializes from the depth of the screen.

Depth: physically based materials, a light travelling with the camera, a depth of field that pulls focus on the next
component (desktop), fog, and dust streaming past the lens. Shaders and textures are prepared at page load; the
journey runs at 60 fps.

The full journey plays once per visit, the first time an article is opened (~9 s, filmed as a sequence of shots: dolly zoom into the screen, crane over
the boards, banking inside the cable, orbits around the CPU and the AES unit, a tracking shot along the pipeline);
every other navigation is a black hole jump: the page spirals into a black hole, the stars at the edges stretch
into hyperspace streaks, then they slow down and the new page rises from below. Click, Esc, Space or Enter skip it. Switching language is not a journey: the words
on screen decode into the other language in place.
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
