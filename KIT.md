# The 21 kit

One engine, any bilingual studio or artist site. A site is a config file, its
content, a few section partials and its images. PROJECT21 is the first site
built this way; `tools/new-site.py` makes the next one.

## What is whose

| | where | who edits it |
|---|---|---|
| **Engine** | `engine/js/`, `engine/css/`, `engine/*.template.html`, `engine/sections/` | the kit (shared by every site) |
| **Tools** | `tools/` — `build.py`, `intake.py`, `audit.py`, `parity.py`, `new-site.py` | the kit |
| **Site** | `site.config.json`, `content/`, `site/`, `projects/`, `fonts/`, icons, `og.jpg`, `CNAME` | the site |
| **Generated** | `index.html`, `404.html`, `styles.css`, `site.js`, `work/<slug>/index.html`, `og/`, `sitemap.xml`, `content/manifest.json`, `thumbs/ tags/ show/ lead/ reel/` | `tools/build.py` only — never by hand |

The generated files are committed, so the site still runs from GitHub Pages
as plain files with nothing to install to view it.

    python3 tools/build.py          # after any change to config, content, site/ or engine/
    python3 tools/build.py --check  # validate only

## Start a new site

    python3 tools/new-site.py ../my-site --config my.config.json
    cd ../my-site && python3 -m http.server 8040
    python3 tools/audit.py http://localhost:8040/

Copy `tools/scaffold/example.config.json` for your config. The new folder
gets the engine, tools and fonts, placeholder sections, and two placeholder
projects drawn by the script (abstract shapes). Then:

1. Replace `site/mark.svg` (the wordmark, one inline SVG using
   `currentColor`), the favicons and `og.jpg`.
2. Edit `site.config.json` and the partials in `site/sections/`.
3. Bring real work in with update packs (UPDATE-PACK.md), then delete the two
   placeholder projects from `content/projects.json` and `projects/`.
4. `python3 tools/build.py`, `python3 tools/audit.py`, publish.

## site.config.json

| key | what it sets |
|---|---|
| `name`, `email`, `url` | site name, contact address (every mailto), canonical address |
| `pages` | `true` to build a page per project (see Project pages) |
| `lang`, `locale`, `secondLocale` | page language and share locales |
| `title`, `description`, `shareDescription`, `shareImageAlt` | `<title>`, search and share text |
| `markLabel` | spoken label of the wordmark link |
| `year` | the © year in the footer (omit to use the build year) |
| `hero.lines` | the two headline lines (the second is drawn in outline) |
| `hero.second` | the second-language line under them |
| `hero.reelLabel` | spoken label of the reel |
| `colors` | `paper`, `paper2`, `ink`, `ink2` (dark chapters), `muted` (keep ≥ 4.5:1 on paper), `seal` (the one mark colour), `hot` (404 link hover) |
| `fonts.display / text / mono` | woff2 files in `fonts/` with their weights; `"preload": true` for the ones the first screen needs. Leave a role empty to use the fallback stack |
| `fonts.sansFallback / monoFallback / second` | fallback stacks; `second` is the second language's stack |
| `sections` | the page, in order. `work` is the engine's own section. Every other id is a partial: `site/sections/<id>.html`, else `engine/sections/<id>.html` (`kaleido` ships with the engine). Give a section a `nav` pair to put it in the header |
| `rights` | the note under the footer (EN + second language) |
| `notFound` | the 404 page's line and link text |

Values are plain text; the build escapes them for HTML.

## content/

- `projects.json`: one entry per project, in display order. Fields: `slug`,
  `title`, `category` (a chapter id), `cover` (the 4:3 title plate's number),
  `accent`, `scope` and `description` (EN + second language). Optional:
  `zoom` (`[scale, "x% y%"]`, how far a sparse title plate zooms in as a
  label) and `draft: true` (built, never shipped). `tools/intake.py` writes
  entries for you.
- `chapters.json`: the Work chapters, in order. Fields: `id`, `label`,
  `lead` (slug of the project shown large, or `null`), `tint`, `side`
  (`left` / `right`, where the lead sits), `kal` (reel strip used for the
  kaleidoscope band that leads into this chapter, e.g. `"<slug>-c"`), `kpos`
  (its position), `tone: "dark"` (a dark chapter), `ground: "lines"` (ruled
  ground) and `line` (the chapter's one-line description).
- `strings.json`: the few strings the engine builds itself (filter "All",
  empty state, enquiry subject, image alt suffix).
- `picks.json`: curated image choices per project (UPDATE-PACK.md §3).
- `manifest.json`: generated. Image sizes and picks as the engine reads them.

## Project pages

With `"pages": true` in `site.config.json`, the build also writes a real page
per project at `work/<slug>/index.html`, plus its share image `og/<slug>.jpg`
(1200×630: the project's strongest piece with its title plate pinned on it).

- Each page has its own title (`TITLE — scope · Site name`), description (the
  project's own text, cut at a word boundary), canonical address, share
  preview and `CreativeWork` structured data.
- The project's title, scope, both descriptions, six images and Prev / Next
  links are in the HTML itself. That is what shows with scripts off, and what
  search engines and link previews read.
- With scripts on, the page opens that project's view at once. Closing it
  lands on the home page's Work section at that project, without a reload.
- On the home page, opening a project changes the address to its page, so the
  address bar is always something you can copy and send. `#slug` links still
  open their project.
- Drafts get no page. `sitemap.xml` lists the home page and every project
  page; a project's date is the day its images last changed.
- `tools/audit.py` opens every project page and checks all of the above.

Image paths in the engine are built from the script's own address (`ROOT`),
so they stay right two folders down and on any host or sub-path.

## Overriding a component

- **A section's content:** edit or add `site/sections/<id>.html` and list the
  id in `sections`. Partials may use `{{name}}`, `{{email}}`, `{{mailto}}`,
  `{{year}}`. Reuse the engine's patterns:
  - `chapter chapter--contact`: the big call + contact list;
  - `chapter chapter--studio`: a dark text chapter, with or without the Read
    drawer;
  - `chapter chapter--services`: rows on a thread;
  - `close-call`: the last line before the footer.
- **Styles:** add `site/css/*.css`. They are appended after the engine's CSS,
  so they win at equal specificity. Never edit `engine/css/` for one site.
- **The whole page or the 404:** put your own `site/index.template.html` or
  `site/404.template.html`; it replaces the engine's.
- **Extra `<head>` markup** (structured data, verification tags):
  `site/head.html`.

If a change would help every site, make it in `engine/` instead and run
`tools/parity.py` on a site you trust before and after.

## How the engine is laid out

`engine/js/NN-name.js` are concatenated in order into one `site.js`, with the
content block (config + content + manifest) placed where
`engine/js/01-content.js` says `/*{{CONTENT}}*/`. They share one scope by
design: one request, no module graph to load before the hero can paint.

`engine/css/NN-name.css` are concatenated after the generated `:root` and
`@font-face` block. Colours come from the tokens (`var(--paper)`,
`rgba(var(--ink-rgb), .16)` …), so a new palette needs no CSS edits.

## Proving a change is safe

    python3 tools/parity.py shoot http://localhost:8031/ parity/before
    # … change the engine, rebuild …
    python3 tools/parity.py shoot http://localhost:8031/ parity/after
    python3 tools/parity.py diff parity/before parity/after     # must report 0 over 0.5 %
    python3 tools/audit.py                                      # must end "✓ all clear"

`parity.py` takes 140 screenshots (5 widths × motion on / reduced × 14
views) with time frozen, so two runs of the same site match exactly.

## Known limits

- Interface labels in the engine template (Grid / Flow, Read, Close, Prev /
  Next and their 繁中 pairs) are English + Traditional Chinese. A site with a
  different second language overrides `site/index.template.html`.
- The work is the centre of the page: the hero reel, name ring, chapters and
  project view all assume at least two projects with a 4:3 title plate each.
