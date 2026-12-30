# Maintenance

## Repository model

This repo replaces a Quartz fork with a thin overlay: only content, owner overrides, and a version pin are committed. No upstream Quartz code and no upstream git history live in this repo.

- **`.quartz-version`** pins the upstream release with two lines: `tag=<quartz tag>` and `sha=<commit sha>`.
- **`scripts/assemble.sh`** materializes upstream Quartz at the pinned sha into the working tree:
  1. Downloads `https://github.com/jackyzha0/quartz/archive/<sha>.tar.gz`, cached under `.quartz-dist/<sha>`.
  2. Deletes files materialized by a previous run, tracked in the manifest `.quartz-dist/materialized.txt` (handles version bumps and upstream deletions cleanly).
  3. Copies every upstream file into the working tree, except `.github/`, `docs/`, `content/`, `.gitignore`, `.gitattributes`, `README.md`, `LICENSE.txt`, `CODE_OF_CONDUCT.md`, `Dockerfile`, `.dockerignore` — and except any path already tracked in this repo (**tracked files always win**).
  4. Writes every materialized path into `.git/info/exclude`, so `git status` stays clean without touching `.gitignore`.

> **Warning — never add materialized paths to `.gitignore`.** Quartz's build globs use `globby` with `gitignore: true`, so any path listed in `.gitignore` is silently **dropped from the build output**. This has bitten us before: `quartz/static/giscus/*` vanished from the built site because it was gitignored. That is exactly why `assemble.sh` manages `.git/info/exclude` instead of `.gitignore` — exclude affects `git status` only, never the build.

**Never edit a materialized file in place** — the next `assemble.sh` run deletes and recopies it from upstream, discarding local edits. To customize an upstream file, copy it to a tracked, owned path (e.g. `quartz/components/custom/`) and wire it in via `quartz.config.ts` / `quartz.layout.ts`.

## Updating Quartz

1. Pick the new release from https://github.com/jackyzha0/quartz/releases and resolve its commit sha:
   ```sh
   git ls-remote https://github.com/jackyzha0/quartz.git 'refs/tags/v4.x.y*'
   ```
   If two lines come back, use the sha from the peeled `^{}` line — that's the commit the tag points at.
2. Edit `.quartz-version`, updating both `tag=` and `sha=`.
3. Re-materialize upstream:
   ```sh
   ./scripts/assemble.sh
   ```
4. Reinstall dependencies (the lockfile is upstream's, and is itself materialized):
   ```sh
   npm ci
   ```
5. Typecheck and build:
   ```sh
   npx tsc --noEmit && npx quartz build
   ```
   Compile errors in the owned files are the new "merge conflicts" — this is the entire conflict surface, so fix them consciously rather than papering over them.
6. Review the result locally:
   ```sh
   npx quartz build --serve
   ```
7. Branch as `d/*` and open a PR to `master`. Never merge from upstream Quartz directly — the pin bump plus reassembly is the only update path.

## Overlay registry

| File(s) | Role | Bump guidance |
| --- | --- | --- |
| `quartz.config.ts`, `quartz.layout.ts` | Site configuration and page layout | Re-check plugin/component names and options against upstream after every bump; imports from `./quartz/...` only resolve after assembly |
| `quartz/components/custom/Footer.tsx` | Own footer component, derived from upstream's `Footer.tsx` | Diff against the freshly materialized `quartz/components/Footer.tsx` after a bump and port any upstream improvements worth keeping |
| `quartz/components/custom/ContentMeta.tsx` | Own content-meta component, derived from upstream's `ContentMeta.tsx` | Same as above — diff against `quartz/components/ContentMeta.tsx` post-bump |
| `quartz/components/custom/profileLinks.ts` | Profile URLs (GitHub, LinkedIn, X) shared by the footer links in `quartz.layout.ts` and the `Person` `sameAs` in `structuredData.ts`, each in the form its host serves without a redirect | Own code, not derived from upstream. If a host starts redirecting one of them, change it here; `profileLinks.test.ts` checks the built footer |
| `quartz/components/custom/Head.tsx` | Own head component, derived from upstream's `Head.tsx`, with the unconditional `cdnjs.cloudflare.com` preconnect removed, one JSON-LD block added, the type of the default share image written as `image/png`, and `og:image:alt` placed after the image it describes | Diff against `quartz/components/Head.tsx` post-bump and port upstream changes; keep the preconnect out, and keep the literal type, because upstream builds `image/.png` there; keep `og:image:alt` below `additionalHead`, which emits `og:image` |
| `quartz/components/custom/structuredData.ts` | The JSON-LD graph `Head.tsx` renders: `WebSite` plus a `Person` that reuses dawidrylko.com's `@id` (`https://dawidrylko.com/#person`) on every page, a `TechArticle` per note with `citation` taken from the ordered list under `## Sources`, a `CollectionPage` per folder. The home page, tag pages, the noindexed legal pages and the verbatim third-party copies under `sources/` get no page node | Reads `fileData.dates` and the hast `tree` from component props; after a bump confirm both still reach `Head`. If dawidrylko.com ever changes its Person `@id`, change it here too. `structuredData.test.ts` asserts the built output, and skips that half when `public/` does not exist yet |
| `quartz/components/custom/tagDescription.ts` | Meta description for `/tags/*` pages, which upstream's `TagPage` emits with the i18n placeholder "No description provided"; `Head.tsx` falls back to it only when a page has neither a frontmatter description nor one derived from its body, so a real note under `content/tags/` keeps its own | After a bump, check whether upstream's `computeTagInfo` in `quartz/plugins/emitters/tagPage.tsx` started setting a description of its own; `tagDescription.test.ts` fails if any built page still carries the placeholder |
| `quartz/components/custom/CookieConsent.tsx`, `consentModel.ts`, `consentBrowser.ts`, `consentDefault.inline.ts`, `cookieConsent.inline.ts`, `quartz/components/styles/cookieConsent.scss` | The consent layer: pure model, browser effects, head-time Consent Mode default, banner markup and behaviour | Own code, not derived from upstream. See the consent section below before touching it |
| `quartz/plugins/emitters/robots.ts` | Own `robots.txt` emitter, wired directly in `quartz.config.ts` | Check upstream still has no equivalent emitter before assuming this is still needed |
| `quartz/plugins/emitters/katexAssets.ts`, `quartz/plugins/transformers/selfHostedLatex.ts` | Serve KaTeX from this domain instead of `cdn.jsdelivr.net`; the transformer wraps upstream's `Latex` and only swaps the resource URLs | After a bump, check upstream's `latex.ts` still exposes `externalResources` the same way, and that `katex` is still a resolvable dependency |
| `quartz/plugins/transformers/youtubeFacade.ts`, `quartz/components/custom/youtubeFacade.inline.ts` | Replace the YouTube `iframe` that Obsidian-flavored markdown emits with a click-to-load facade | After a bump, re-check the shape upstream's `ofm.ts` gives the embed (`iframe.external-embed.youtube` with an absolute `youtube.com` src); the transformer must keep running after `ObsidianFlavoredMarkdown` in `quartz.config.ts` |
| `quartz/plugins/emitters/sitemap.ts`, `quartz/components/custom/noindexRoutes.ts` | Own sitemap emitter plus the list of slugs kept out of the index; `ContentIndex` runs with `enableSiteMap: false` because upstream has no per-page filter and emitters run in parallel, so its output cannot be rewritten afterwards | After a bump, diff `generateSiteMap` in `quartz/plugins/emitters/contentIndex.tsx` against the copy here and port any format change; confirm `ContentIndex` still accepts `enableSiteMap`, and that its `includeEmptyFiles` still defaults to true (the owned emitter does not mirror that filter) |
| `quartz/plugins/emitters/rss.tsx` | Own `index.xml` emitter, same reason and same slug list as the sitemap: `ContentIndex` runs with `enableRSS: false` so the legal pages stop occupying two of the feed's ten slots. It also re-attaches the RSS autodiscovery head link, which `ContentIndex` stops emitting once `enableRSS` is off | After a bump, diff `generateRSSFeed` and the `externalResources` head link in `quartz/plugins/emitters/contentIndex.tsx` against the copies here and port any format change; confirm `ContentIndex` still accepts `enableRSS`. Three upstream options are deliberately not carried over (`rssFullHtml`, `rssSlug`, `includeEmptyFiles`), so setting any of them on `ContentIndex` will silently fail to reach the feed |
| `quartz/plugins/emitters/ogImages.ts` | Wraps upstream's `CustomOgImages` and corrects its `og:image:type`: upstream joins `image/` with an extension that keeps its dot, so pages declared `image/.webp`, and a `.jpg` file needs `image/jpeg`. It also moves `og:image` before its size, because parsers can ignore properties that stand before the image. It keeps the upstream plugin name, which `Head.tsx` looks for | After a bump, check whether upstream emits `image/webp` and, for a `.jpg` file, `image/jpeg`, and puts `og:image` before `og:image:width`; if all three, put `Plugin.CustomOgImages()` back, delete this file, and drop the `withValidImageTags` tests and their import from `ogImages.test.ts`. The build throws if upstream stops emitting `og:image:type`, and `ogImages.test.ts` checks the built pages |
| `quartz/styles/custom.scss` | Quartz's official user-CSS extension point | Verify it is still imported the same way. The narrow-viewport sidebar rule leans on upstream spacing, so re-measure a 360px viewport after a bump |
| `quartz/static/icon.png`, `quartz/static/og-image.png` | Site branding, wins over upstream defaults. `og-image.png` is the 1200x630 card of every page without one of its own; its sentence is copied from `description` in `content/index.md`, so redraw it when that changes. `icon.png` is the page icon, the source of `favicon.ico` and the logo on the generated cards | No action needed on bump beyond confirming the paths still exist upstream. Both must be real PNG files: a JPEG under that name is skipped on the cards and contradicts the declared type, which `ogImages.test.ts` checks |
| `.github/workflows/cd.yaml`, `.github/workflows/pr-build.yaml`, `.github/scripts/bing.sh` | Own CI/CD: deploy pipeline, PR build check, search-engine notification script | Independent of Quartz version; revisit only if the build/deploy steps change |
| `quartz/plugins/transformers/selfHostedObsidianMarkdown.ts`, `.mermaid-version` | Serve Mermaid from this domain instead of `cdnjs.cloudflare.com`; the transformer wraps upstream's `ObsidianFlavoredMarkdown` and only rewrites the module URL in its inline script, and the build throws if that URL is no longer found. `.mermaid-version` pins `version=` and the npm `integrity=` (sha512) that `assemble.sh` verifies before extracting `dist/mermaid.esm.min.mjs` and `dist/chunks/mermaid.esm.min/*.mjs` into `quartz/static/mermaid/` | After a Quartz bump, check upstream's `mermaid.inline.ts` still calls `mermaid.initialize` and `mermaid.run` on the default export. To move Mermaid, take `dist.integrity` from `npm view mermaid@<version> dist.integrity`, update both lines, rerun `assemble.sh`, then check a page with a diagram in a browser |
| `scripts/assemble.sh`, `.quartz-version` | The overlay mechanism itself and the version pin | `.quartz-version` changes every bump; `assemble.sh` only if the materialization logic needs to change |
| `content/**` | All site content (Obsidian notes and assets) | Not Quartz-version-sensitive |
| `README.md`, `MAINTENANCE.md`, `LICENSE.txt` | Repo documentation and license | Update `LICENSE.txt` copyright year/authors only if that changes upstream |

## Consent and third-party requests

The site must reach no third party before the visitor allows it. That property is easy to break by accident, so it is worth stating what holds it up.

- **Analytics is off in `quartz.config.ts`** (`analytics: null`). Upstream's built-in Google provider injects `gtag.js` unconditionally, which is exactly the behaviour being avoided. Turning that key back on reintroduces tracking without consent.
- **The measurement ID lives in `quartz.layout.ts`** and is handed to `CookieConsent`. Without it the component renders nothing and no analytics can load.
- **`consentDefault.inline.ts` runs in the head** (`beforeDOMLoaded`, bundled into `prescript.js`) and declares Consent Mode defaults with every purpose denied. Every purpose named there must also be answered in `consentSignals()`, otherwise `gtag.js` queues hits forever and measurement silently stops. `consentModel.test.ts` asserts the two sets match.
- **`gtag.js` is injected by `consentBrowser.ts` only after a grant.** Before that the browser makes no request to Google at all.
- **Fonts are self-hosted** through `cdnCaching: false`, which makes Quartz download the Google Fonts files at build time and emit them under `static/fonts`. Setting it back to `true` restores runtime requests to `fonts.googleapis.com` and `fonts.gstatic.com`.
- **KaTeX is self-hosted** by `KatexAssets` plus `SelfHostedLatex`. Upstream's `Latex` transformer points at `cdn.jsdelivr.net` and pins a version that may differ from the installed `katex`.
- **YouTube embeds ship as a click-to-load facade.** `YouTubeFacade` rewrites the `iframe` that upstream emits into a button; the player is fetched from `youtube-nocookie.com` only after the reader presses it. Remove the transformer and the two notes with a video go back to contacting Google on load.
- **Mermaid is self-hosted.** Upstream's script imports `mermaid.esm.min.mjs` from `cdnjs.cloudflare.com` the first time a page contains a mermaid block. `SelfHostedObsidianMarkdown` rewrites that import to `/static/mermaid/mermaid.esm.min.mjs`, and `assemble.sh` materializes the module and its chunks there from the npm tarball pinned in `.mermaid-version`. `consentMarkup.test.ts` fails the build if any page or script still names `cdnjs.cloudflare.com`, or if a chunk the module imports was not emitted. Putting `Plugin.ObsidianFlavoredMarkdown` back in `quartz.config.ts` reintroduces the third-party fetch.
- **Both policy documents describe facts, not intentions.** `content/cookies.md` lists the storage keys and cookie names that the code actually writes, and `content/privacy.md` states the retention configured on the GA4 property. Changing the code without changing them makes the documents false.

`consentMarkup.test.ts` asserts these properties against the built `public/` directory, so it runs after `npx quartz build` rather than before it. It catches a tag loader that moved into the head bundle, a banner that stopped rendering hidden, a dialog that lost its focus target, a page or script that names `cdnjs.cloudflare.com`, a mermaid chunk that was imported but not emitted, a raw YouTube iframe, and any page that gained a third-party resource.

Verification after any change to this layer is still a browser run in three states, on the built output rather than the dev server: before any decision, after a refusal, and after acceptance. Add a fourth state whenever the storage layer changes: a grant that disappears mid-session, checked across an in-page navigation rather than a reload, because the SPA router keeps module state alive. Cookie names and lifetimes go into the documents from `document.cookie` and `cookieStore.getAll()`, never from the configuration.

## Content conventions

- Every note carries `date:` frontmatter, including folder `index.md` files. Quartz maps `date:` to `created`, and — absent an explicit `modified` key — `modified` also falls back to `created`.
- Give a note a `description:` (roughly 110 to 160 characters) when its opening text makes a poor snippet. Without one, `Plugin.Description` builds the meta description from the body: a folder `index.md` with no body gets an empty one, a note that opens with a list or a code block gets up to 300 characters of it, and a one-line callout gets something far too short.
- Assets live co-located next to the notes that reference them.
- Screenshots ship as WebP at 1512 px wide (twice the content column), converted with `cwebp -q 85 -resize 1512 0`. Animations ship as H.264 MP4, not GIF, embedded as raw `<video src="Name-With-Dashes.mp4" autoplay loop muted playsinline>`: the `![[clip.mp4]]` embed renders a player with controls and no loop, so it does not behave like the GIF it replaces.
- Wikilinks, embeds, and callouts are Quartz-native Obsidian-flavored markdown; no custom syntax layer.
- Drafts go in `content/private/`: ignored by git via the `private/` rule in `.gitignore`, and excluded from the build via `ignorePatterns` in `quartz.config.ts`.
- `.obsidian/` is gitignored — vault-local Obsidian settings never get committed.

## Deployment notes

- Push to `master` runs `.github/workflows/cd.yaml`: assemble → `npm ci` → `npx quartz build` → deploy to GitHub Pages (custom domain via Quartz's CNAME emitter) → notify job pings the Bing URL Submission API.
- Add `[skip notify]` to a commit message to skip the notify job.
- `workflow_dispatch` allows triggering the deploy workflow manually from the Actions tab.
- Every pull request runs `.github/workflows/pr-build.yaml`: assemble + build only, no deploy — a fast correctness check before merge.
