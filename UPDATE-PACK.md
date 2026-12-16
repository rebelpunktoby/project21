# Update packs — how new work gets onto project21design.com

Any update (a new project, more images for one, a swapped image set) travels as
a pack. Whoever runs it, you, Claude here or a Fable run, follows the same steps,
so the site never drifts.

## 1. What a pack looks like

    update-pack/
      new-brand/                 ← folder name becomes the slug (lowercase, hyphens)
        brief.json               ← copy tools/brief-template.json
        cover.jpg                ← the 4:3 title plate with the logotype ("cover" or "title" in the name)
        01 box front.jpg         ← everything else, in the order it should be read
        02 shelf.png             ← natural order: 2 comes before 10
        …
      kokoa/                     ← an existing project: images only, no brief needed
        20 new flavour.jpg

- **Images:** jpg, png, webp, tif (heic too if `pillow-heif` is installed). Any
  size; they're cut to 2400px on the long side. Send the best export you have.
- **Title plate:** 4:3, logotype centred. It becomes the label pinned on the
  Work grid, the hero reel's first strip and the share image fallback.
- **brief.json:**
  - `category`: `consumer` | `food` | `experiment`
  - `title`: as the brand writes it
  - `scope` and `description`: EN + 繁中. Facts only, the studio's own voice,
    no stock phrasing. Traditional Chinese, never 喇叭 for speakers (外放).
  - `after`: optional slug to place it after. Otherwise it goes last in its
    category. Keep like with like: chocolate beside tea, never beside haircare.
  - `accent`: optional `#RRGGBB`. Otherwise it's sampled from the work.

  If any EN or 繁中 text is missing, the project goes in as `draft: true` and
  stays off the site until it is written.

## 2. Taking it in (one command per project)

    pip install pillow numpy
    python3 tools/intake.py update-pack/new-brand            # new project
    python3 tools/intake.py update-pack/kokoa --append        # more images
    python3 tools/intake.py update-pack/kokoa --replace       # whole new set (old one kept as projects/<slug>.bak/)

`intake.py` numbers the images into `projects/<slug>/01…NN.webp`, adds the
entry in `content/projects.json`, then runs `tools/build.py`. That builds every
derived image (Work grid piece, pinned label, hero reel strips, chapter lead
crop) and the manifest. Run `python3 tools/build.py` again after any manual
edit.

## 3. The choices worth a human look

`content/picks.json` records, per project:

| pick | what it is |
|---|---|
| `show` | the piece the Work grid opens on |
| `reel` | the two pieces beside the title plate in the hero reel |
| `rich` | pieces that always get a full slide in the project view |
| `sat`  | how much colour the project view's background carries |
| `lead` | only if it leads its chapter: the 16:10 image used large |

New projects get these picked automatically, by colour and detail, and written
back. Look at the Work grid. If the opening piece isn't the strongest, change
`show` to another image number and run `python3 tools/build.py`.

To make a project lead its chapter, set `lead` in picks.json and the `lead`
slug for that chapter in `content/chapters.json`. The chapter's one-line
description sits there too (EN + 繁中), so read it again when a chapter gains
a new kind of work.

## 4. Check, then publish

    python3 -m http.server 8031 &
    python3 tools/audit.py                                   # must end "✓ all clear"
    # look at it: Work grid at desktop and phone, the new project opened
    git add -A && git commit -m "Add <project>" && git push
    python3 tools/audit.py https://project21design.com/      # after GitHub Pages updates (~1 min)

Never delete `CNAME`. Never push without the owner's "p".

## 5. Brief for a Fable or Claude run

> Take the update pack in `update-pack/` into the PROJECT21 site (repo
> rebelpunktoby/project21). Follow UPDATE-PACK.md exactly: `tools/intake.py` for
> each folder, then look at the Work grid at 1440 and 390 and adjust
> `content/picks.json` (`show`, `reel`) if a weaker piece was chosen. Write any
> missing EN / 繁中 text only from facts in the pack; anything unverifiable
> goes to NOTES-to-confirm.md and the project stays `draft: true`. Keep like
> with like in the order. Run `tools/audit.py` until "✓ all clear", sync the
> Mac preview folder, and wait for "p" before pushing.
