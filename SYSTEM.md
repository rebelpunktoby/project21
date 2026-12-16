# The 21 system — what this site is made of

A map for anyone (you, Claude, a Fable run) who changes this site or builds
the next one from it. README.md says how to run it and UPDATE-PACK.md how to
feed it. This file says how it's built and which rules hold it together.

Baseline (Dec 2026): index.html 41 KB (9 KB gz) · styles.css 83 KB (20 KB gz) ·
site.js 104 KB (35 KB gz) · fonts 92 KB · 14 projects, 255 images.

## 1. Layers

Since Dec 2026 the site is built from the 21 kit (KIT.md): `tools/build.py`
assembles `index.html`, `styles.css` and `site.js` from the sources below.

| layer | where | generic or PROJECT21-only |
|---|---|---|
| Config: name, colours, fonts, hero lines, section order | `site.config.json` | PROJECT21-only |
| Content: projects, chapters, strings, picks | `content/*.json`, `projects/` | PROJECT21-only |
| Site parts: wordmark, sections' copy, structured data | `site/mark.svg`, `site/sections/*.html`, `site/head.html` | PROJECT21-only |
| Manifest: image sizes, show/reel/rich/sat | `content/manifest.json`, inlined at the top of site.js | generated |
| Tokens: colour, type, spacing, motion | `:root`, generated from the config | generic, values per site |
| Page template: head, header, hero, Work, dialog, footer | `engine/index.template.html` | generic |
| Project pages: `work/<slug>/` + share image `og/<slug>.jpg` | built from the same template (KIT.md, "Project pages") | generated |
| Styles | `engine/css/01…22-*.css` (+ `site/css/`) | generic |
| Behaviours | `engine/js/01…17-*.js` | generic |
| Tools: intake, build, audit, parity, new-site | `tools/` | generic |

## 2. Tokens (`:root`, from `site.config.json`)
- **Paper / ink:** `--paper #F2F0EA`, `--paper-2 #E8E5DC` (plate field),
  `--ink #131310`, dark ground `#1B1B17`, `--muted #5E5D55` (6:1 on paper).
  Secondary text never sits below 4.5:1.
- **Accent:** one colour per project, sampled from its work. It's the only
  colour the site borrows. It tints the weather layers, the thread, the
  chapter ground and the name ring.
- **Type:** P21 Display (Bricolage 700, subset) for the hero, the Work word
  and chapter labels. P21 Text (Instrument Sans var) for reading. P21 Mono
  (DM Mono 400/500) for labels. Chinese falls through to the system
  (PingFang / Noto). The project view uses a 1.25 scale from 11px.
- **Pairs:** English first, 繁中 beside or below it. Inline pairs sit at .94em
  and .92 opacity; stacked pairs are blocks. One `pair()` / `duo()` helper
  builds every pair.

## 3. Page rhythm
- **Light / dark:** light hero + Consumer, then the **dark Food chapter
  (41–62%, turning at the golden point)**, then light Experiments + Contact,
  dark Studio, light Services, dark footer. About 62 : 38 light to dark by
  section.
- **Work chapters:** each category has a sticky label with a scroll-driven
  hairline, a ground (tint + grain, held still), and a lead piece at 16:10.
  A 萬花筒 band, turned by the scroll, sits between chapters. Order inside a
  chapter is like with like.
- **Work grid:** two to a row by shape (wide 7 + upright 5, uprights 5 + 5,
  wides 6 + 6). The second of each pair drops and carries its caption right.
  On phones every piece runs edge to edge. Each piece is the project's
  strongest image at its own shape, with the 4:3 title plate pinned as a label.
- **Hero:** "Strategy, made visible. / Value, made to last." Three reel rows
  sit under it, and a ring of project names runs round the edge. Resting on
  a reel piece pours its artwork into the outlined line.

## 4. Motion and performance rules
- Only transform / opacity animate. Nothing scroll-linked runs in JS when CSS
  can do it (scroll timelines for the kaleidoscope turn and the chapter
  hairline).
- One shared scroll value `SY` and the `geo` cache are read once per frame.
  No layout reads inside scroll handlers.
- Canvases draw only while on screen and stop in hidden tabs.
- Idle hero: 0% main thread on desktop. Scroll: 60 fps on desktop, p95
  ≤ 34 ms on a 4× slowed phone.
- Reduced motion: every moving layer is still, and the reel becomes a
  manual scroller.
- Images: lazy except the first screen. The Work grid serves 900/1200 webp
  pieces and 400px labels; it never ships a full-size image as a thumbnail.

## 5. Working rules (learned on this site)
- Never invent client facts. Anything unverified goes to
  NOTES-to-confirm.md (Mac only), and its project stays `draft: true`.
- 繁中 in its own voice: no stock phrasing, and never 喇叭 for speakers (外放).
- Edit in place; don't rebuild. Mac preview first, then the claude.ai
  preview, and push only on the owner's "p".
- Never delete CNAME. Commits end with the co-author lines.
- `tools/audit.py` must end "✓ all clear" before a push, and again against
  the live site after it.

## 6. Where things live in the engine

| `engine/js/` | what |
|---|---|
| 01-content | where the generated content block goes (SITE, manifest, PROJECTS, CHAPTER, L) |
| 02-state | state, `$`, the shared scroll value `SY` |
| 03-image-helpers | `sheet`, `src`, `imgTag`, `pair` / `duo` |
| 04-project-index | Work chapters: `plateHTML`, `placeRow`, `renderIndex`, filters |
| 05-case-study-sequencing | how a project's images are grouped and hung |
| 06-case-study-dialog | the project view, its kaleidoscope, Prev / Next |
| 07-read | Read sheet |
| 08-orientation | `geo` cache, hero travel, page-up, header tuck, active nav |
| 09-hero-reel | the reel and the artwork fill |
| 10-kaleidoscope · 11-dimensions · 12-flow | canvas band, Work backdrop, Flow view |
| 13-name-frame · 14-living-background · 15-accent-thread | the ring of names, colour weather, header thread |
| 16-motion | reveals, image error fallback |
| 17-boot | start order: a project page opens its project first; else hero first, the rest when idle |

`engine/css/` follows the page: 01-base, 02-living-background, 03-header,
04-hero, 05-chapters, 06-work, 07-sales, 08-project-view-type,
09-kaleidoscope, 10-flow, 11-studio, 12-services, 13-contact, 14-footer,
15-case-study, 16-view-transition, 17-the-case, 18-error-state, 19-reveals,
20-responsive, 21-reduced-motion, 22-print.
