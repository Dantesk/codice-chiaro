# Codice Chiaro

Portfolio and tech blog — **AI, security and software architecture, explained inside the code** — in Italian and English.

- Site: <https://dantesk.github.io/codice-chiaro/>
- Example code: <https://github.com/Dantesk/codice-chiaro-examples>

Every article is a long-form, guided explanation: while you read, the panel next to the text follows along. It shows an
isometric diagram of the system that changes state section by section, and switches to the code, opening the right file
and lighting up the exact lines being discussed, when the text talks about it.

## Content

Each article is one JSON file in `content/posts/<slug>.json`, in Italian and English, containing only what the site
renders: title, subtitle, sections, figures, diagram states, code files and sources. Articles dated in the future stay
hidden until their day (the deploy workflow rebuilds every morning). Publishing online is a `git push`.

## Structure

| Path | What |
|---|---|
| `src/app/[lang]/` | Static pages for `it` and `en`: home, articles (filters + search), code, legal, article |
| `src/app/[lang]/p/[slug]/og.png/` | Open Graph image of each article (1200×630) |
| `src/app/[lang]/og.png/`, `src/lib/og-card.tsx` | Open Graph image of the site and the shared card (journal style, Newsreader and IBM Plex fonts in `assets/fonts`, SIL OFL) |
| `src/app/global-not-found.tsx` | Bilingual 404 page |
| `src/app/sitemap.ts`, `robots.ts` | Sitemap with hreflang alternates, robots |
| `src/components/stage/` | Isometric diagram (SVG primitives, label placement, animated camera) and its scroll-driven panel |
| `src/components/GuidedCode.tsx` | Code panel that follows the reading |
| `src/components/figures/` | Sequence diagrams and charts |
| `src/lib/morph.ts` | Language switch: words on screen morph into the other language |
| `content/posts/` | Posts with article, figures and stage, in both languages |
| `scripts/` | `preview.mjs` (local static preview) and `legacy-it-redirects.mjs` (post-build redirects from old `/it/` URLs) |

## Develop

```bash
npm install
npm run dev                       # http://localhost:3100/
npm run build && npm run preview  # static build served like GitHub Pages on http://localhost:3200
```

`preview` serves each folder's `index.html` and
the site's `404.html` for unknown URLs, as GitHub Pages does. Code comments are always in English.

## Deploy

Static export (`output: "export"`) deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
(Settings → Pages → Source: **GitHub Actions**). The workflow sets the base path and the public URL: a repository named
`<user>.github.io` is served from the domain root, any other one from `/<repository>`.

Optional build variables:

| Variable | What |
|---|---|
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact shown on the legal page |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BASE_PATH`, `NEXT_PUBLIC_REPO_URL`, `NEXT_PUBLIC_EXAMPLES_URL` | Set by the workflow; override them for another host. The navbar GitHub link goes to the examples repository |

On a project site `robots.txt` is not at the domain root, so submit `sitemap.xml` in Google Search Console.

## License

Code: MIT. Text content © Codice Chiaro.
