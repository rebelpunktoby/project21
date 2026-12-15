#!/usr/bin/env python3
"""
PROJECT21 — take an update pack into the site.

    pip install pillow numpy
    python3 tools/intake.py update-pack/new-brand            # a new project
    python3 tools/intake.py update-pack/kokoa --append        # more images for an existing one
    python3 tools/intake.py update-pack/kokoa --replace       # swap a project's whole image set

A pack folder holds the images (jpg, png, webp, tif; any names, read in natural
order: 1, 2, 10 …) and, for a new project, a brief.json (copy tools/brief-template.json).
The folder name becomes the slug unless --slug is given.

What it does
  1. Converts the images to webp (long side at most 2400px, quality 82) and numbers
     them projects/<slug>/01.webp … NN.webp. The originals in the pack are untouched.
  2. The title plate (the 4:3 image with the logotype) is the file whose name contains
     "cover" or "title", or brief.json's "cover", or --cover <file or number>.
  3. For a new project, adds its entry to PROJECTS in site.js next to the others in its
     category. If the brief is missing any English or Chinese text, the entry goes in as
     draft: true, so it stays off the site until the text is written.
  4. Runs tools/build.py, which makes every derived image and updates the manifest.
"""
import argparse, json, os, re, shutil, subprocess, sys

try:
    from PIL import Image, ImageOps
    import numpy as np
except ImportError:
    sys.exit("Needs Pillow and numpy:  pip install pillow numpy")
try:
    import pillow_heif; pillow_heif.register_heif_opener(); HEIC = (".heic", ".heif")
except ImportError:
    HEIC = ()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE_JS = os.path.join(ROOT, "site.js")
EXT = (".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp") + HEIC
CATEGORIES = ("consumer", "food", "experiment")
natural = lambda s: [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


def accent_of(paths):
    """One saturated colour that recurs across the work (the site's only borrowed colour)."""
    best, score = (200, 80, 40), -1
    for p in paths[:6]:
        im = Image.open(p).convert("RGB"); im.thumbnail((160, 160))
        q = im.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
        pal = q.getpalette()[:24]; counts = q.getcolors()
        for n, i in counts:
            r, g, b = pal[i * 3:i * 3 + 3]
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / mx if mx else 0
            if 60 < mx < 245 and sat > .35:
                s = sat * n ** .5
                if s > score: best, score = (r, g, b), s
    return "#%02X%02X%02X" % best


def js(s):
    return json.dumps(s, ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pack"); ap.add_argument("--slug"); ap.add_argument("--cover")
    g = ap.add_mutually_exclusive_group(); g.add_argument("--append", action="store_true"); g.add_argument("--replace", action="store_true")
    ap.add_argument("--no-build", action="store_true")
    a = ap.parse_args()

    pack = os.path.abspath(a.pack)
    slug = a.slug or re.sub(r"[^a-z0-9]+", "-", os.path.basename(pack.rstrip("/")).lower()).strip("-")
    files = sorted((f for f in os.listdir(pack) if f.lower().endswith(EXT) and not f.startswith(".")), key=natural)
    if not files:
        sys.exit(f"✗ No images in {pack}")
    brief_path = os.path.join(pack, "brief.json")
    brief = json.load(open(brief_path, encoding="utf-8")) if os.path.exists(brief_path) else {}

    site = open(SITE_JS, encoding="utf-8").read()
    exists = re.search(r'slug:\s*"' + re.escape(slug) + '"', site) is not None
    dest = os.path.join(ROOT, "projects", slug)
    have = sorted(f for f in os.listdir(dest) if re.fullmatch(r"\d\d\.webp", f)) if os.path.isdir(dest) else []
    if (exists or have) and not (a.append or a.replace):
        sys.exit(f"✗ '{slug}' already exists. Use --append to add images or --replace to swap the set.")
    if a.append and not exists:
        sys.exit(f"✗ '{slug}' is not on the site yet; drop --append for a new project.")

    # which file is the title plate
    cover_name = None
    if not a.append:
        want = a.cover or brief.get("cover")
        if want and str(want).isdigit():
            cover_name = files[int(want) - 1]
        elif want:
            cover_name = next((f for f in files if f == want or os.path.splitext(f)[0] == os.path.splitext(want)[0]), None)
        else:
            cover_name = next((f for f in files if re.search(r"cover|title|封面", f, re.I)), None)
        if not cover_name:
            sys.exit("✗ Which image is the title plate? Name it with 'cover', set \"cover\" in brief.json, or pass --cover.")

    if a.replace and os.path.isdir(dest):
        bak = dest + ".bak"
        shutil.rmtree(bak, ignore_errors=True); shutil.move(dest, bak)
        print(f"  old images moved to projects/{slug}.bak/ (delete it once you're happy)")
        have = []
    os.makedirs(dest, exist_ok=True)
    start = len(have) + 1
    written, cover_n = [], None
    for i, f in enumerate(files):
        n = start + i
        if n > 99: sys.exit("✗ A project can hold at most 99 images.")
        im = ImageOps.exif_transpose(Image.open(os.path.join(pack, f))).convert("RGB")
        if max(im.size) > 2400:
            k = 2400 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        out = os.path.join(dest, f"{n:02d}.webp"); im.save(out, "WEBP", quality=82, method=6); written.append(out)
        if f == cover_name: cover_n = n
        print(f"  {f}  →  projects/{slug}/{n:02d}.webp  {im.width}x{im.height}")

    if not exists:
        cat = brief.get("category")
        if cat not in CATEGORIES:
            sys.exit(f"✗ brief.json needs \"category\": one of {CATEGORIES}")
        title = brief.get("title") or slug.replace("-", " ").upper()
        sc, de = brief.get("scope") or {}, brief.get("description") or {}
        complete = all([sc.get("en"), sc.get("zh"), de.get("en"), de.get("zh")])
        accent = brief.get("accent") or accent_of([os.path.join(dest, f"{cover_n:02d}.webp")] + written)
        entry = (f'  {{\n    slug: {js(slug)}, title: {js(title)}, category: {js(cat)}, cover: {cover_n}, accent: {js(accent)},'
                 + ("" if complete else " draft: true,") + "\n"
                 f'    scope: {{ en: {js(sc.get("en", "TODO"))}, zh: {js(sc.get("zh", "TODO"))} }},\n'
                 f'    description: {{\n      en: {js(de.get("en", "TODO"))},\n      zh: {js(de.get("zh", "TODO"))}\n    }}\n  }}')
        body_start = site.index("const PROJECTS = [")
        body_end = site.index("\n]", body_start)
        after = brief.get("after")
        blocks = list(re.finditer(r"\n  \{\s*\n\s*slug:\s*\"([^\"]+)\".*?\n  \}", site[body_start:body_end], re.S))
        same = [b for b in blocks if (after and b.group(1) == after) or (not after and re.search(r'category:\s*"' + cat + '"', b.group(0)))]
        at = body_start + (same[-1].end() if same else blocks[-1].end())
        site = site[:at] + ",\n" + entry + site[at:]
        site = site.replace("\n  },\n,\n", "\n  },\n")
        open(SITE_JS, "w", encoding="utf-8").write(site)
        print(f"  + PROJECTS: {slug} ({cat}, cover {cover_n}, accent {accent})" + ("" if complete else "  — DRAFT: write its scope and description, then delete draft: true"))

    if not a.no_build:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build.py")], check=True)


if __name__ == "__main__":
    main()
