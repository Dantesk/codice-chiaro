# Codice Chiaro

Portfolio and tech blog — **AI, security and software architecture, explained inside the code** — in Italian and English.

- Site: <https://dantesk.github.io/codice-chiaro/>
- Example code: <https://github.com/Dantesk/codice-chiaro-examples>

Every article is a long-form, guided explanation: while you read, the panel next to the text follows along. It shows an
isometric diagram of the system that changes state section by section, and switches to the code, opening the right file
and lighting up the exact lines being discussed, when the text talks about it.

## How content is made

Posts are written in SMCreator, the local social-content dashboard. From there, **"Pubblica sul sito"** runs the whole
pipeline for one post. Every Claude step is reviewed by a second Claude pass:

1. **Examples** — SMCreator translates the example code into English (comments, messages, README, Italian identifiers),
   a second pass checks that the behaviour is identical, the syntax is checked locally without running anything, a
   security review blocks anything that is not defensive, and the files are committed to the
   [examples repository](https://github.com/Dantesk/codice-chiaro-examples).
2. **Export** — `scripts/export-from-smcreator.mjs` writes `content/posts/<slug>.json` with the post in Italian and
   English. The code is taken from the examples repository, so the site and GitHub show the same files.
3. **Article** — `scripts/generate-articles.mjs` writes the long-form article, with references to real files and lines.
4. **Figures** — `scripts/generate-figures.mjs`: sequence diagrams for protocol exchanges and charts only with numbers
   from the sources (design → review → translate).
5. **Stage** — `scripts/generate-stage.mjs`: the isometric diagram with one state per section (design → review → translate).
6. **Build** — a static build to check that everything renders.

Claude outputs are cached by content hash in `content/.translations/` (not committed), so re-running only redoes what
changed. Publishing online is a `git push` of this repository and of the examples repository.

## Structure

| Path | What |
|---|---|
| `src/app/[lang]/` | Static pages for `it` and `en`: home, articles (filters + search), code, legal, article |
| `src/app/[lang]/p/[slug]/og.png/` | Open Graph image of each article (1200×630) |
| `src/app/global-not-found.tsx` | Bilingual 404 page |
| `src/app/sitemap.ts`, `robots.ts` | Sitemap with hreflang alternates, robots |
| `src/components/stage/` | Isometric diagram (SVG primitives, label placement, animated camera) and its scroll-driven panel |
| `src/components/GuidedCode.tsx` | Code panel that follows the reading |
| `src/components/figures/` | Sequence diagrams and charts |
| `src/lib/morph.ts` | Language switch: words on screen morph into the other language |
| `content/posts/` | Posts with article, figures and stage, in both languages |
| `scripts/` | Content pipeline (above) and `preview.mjs` |

## Develop

```bash
npm install
npm run dev                                  # http://localhost:3100/it/
node scripts/export-from-smcreator.mjs 16    # export a post from SMCreator (by id)
node scripts/generate-articles.mjs [slug]    # long-form articles that are missing or out of date
node scripts/generate-figures.mjs [slug]     # figures
node scripts/generate-stage.mjs [slug]       # isometric diagram
npm run build && npm run preview             # static build served like GitHub Pages on http://localhost:3200
```

The scripts call `claude -p` with the Claude Code login (no API key). `preview` serves each folder's `index.html` and
the site's `404.html` for unknown URLs, as GitHub Pages does. Code comments are always in English.

## Deploy

Static export (`output: "export"`) deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
(Settings → Pages → Source: **GitHub Actions**). The workflow sets the base path and the public URL: a repository named
`<user>.github.io` is served from the domain root, any other one from `/<repository>`.

Optional build variables:

| Variable | What |
|---|---|
| `NEXT_PUBLIC_OWNER_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL` | Owner and contact shown on the legal page |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BASE_PATH`, `NEXT_PUBLIC_REPO_URL`, `NEXT_PUBLIC_EXAMPLES_URL` | Set by the workflow; override them for another host. The navbar GitHub link goes to the examples repository |

On a project site `robots.txt` is not at the domain root, so submit `sitemap.xml` in Google Search Console.

## License

Code: MIT. Text content © Codice Chiaro.
