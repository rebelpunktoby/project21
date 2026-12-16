#!/usr/bin/env python3
"""
The 21 kit — start a new site.

    python3 tools/new-site.py ../my-site                         # the example config
    python3 tools/new-site.py ../my-site --config my.config.json  # your own (copy tools/scaffold/example.config.json)

Makes <dir> with the engine, the tools, the fonts, your config, placeholder sections and two
placeholder projects drawn by this script (abstract shapes: no real work, no real people), then
runs the build. Replace the placeholders through update packs (UPDATE-PACK.md) and edit
site.config.json, content/ and site/ — never the generated index.html, styles.css or site.js.
"""
import argparse, json, os, random, shutil, subprocess, sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    sys.exit("Needs Pillow and numpy:  pip install pillow numpy")

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCAF = os.path.join(KIT, "tools", "scaffold")


def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def piece(size, pal, seed, title=None):
    """An abstract composition: bands, discs and bars in the project's palette."""
    r = random.Random(seed); w, h = size
    im = Image.new("RGB", size, pal[0]); d = ImageDraw.Draw(im)
    if title:
        d.rectangle([0, h * .72, w, h], fill=pal[1])
        f = ImageFont.load_default(size=int(h * .16))
        d.text((w / 2, h * .38), title, fill=pal[2], font=f, anchor="mm")
        for i in range(5): d.rectangle([w * (.1 + i * .17), h * .8, w * (.22 + i * .17), h * .92], fill=pal[(i % 3) + 2])
        return im
    for i in range(r.randint(4, 7)):
        c = pal[r.randint(1, len(pal) - 1)]; x, y = r.random() * w, r.random() * h; s = r.uniform(.12, .4) * min(w, h)
        k = r.choice("dbs")
        if k == "d": d.ellipse([x - s, y - s, x + s, y + s], fill=c)
        elif k == "b": d.rectangle([0, y, w, y + s * .6], fill=c)
        else: d.rectangle([x, 0, x + s * .5, h], fill=c)
    for i in range(0, w, max(24, w // 40)): d.line([i, 0, i + h // 3, h], fill=pal[2], width=2)
    return im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dir"); ap.add_argument("--config", default=os.path.join(SCAF, "example.config.json"))
    a = ap.parse_args()
    dest = os.path.abspath(a.dir)
    if os.path.exists(dest) and os.listdir(dest):
        sys.exit(f"✗ {dest} exists and is not empty")
    cfg = json.load(open(a.config, encoding="utf-8"))
    for d in ("engine", "tools", "fonts"):
        shutil.copytree(os.path.join(KIT, d), os.path.join(dest, d), ignore=shutil.ignore_patterns("__pycache__"))
    for d in ("content", "site/sections", "site/css"):
        os.makedirs(os.path.join(dest, d), exist_ok=True)
    W = lambda rel, text: open(os.path.join(dest, rel), "w", encoding="utf-8").write(text)
    J = lambda o: json.dumps(o, ensure_ascii=False, indent=2) + "\n"
    W("site.config.json", J(cfg))
    for x in cfg["sections"]:
        src = os.path.join(SCAF, "sections", x["id"] + ".html")
        if os.path.exists(src): shutil.copy(src, os.path.join(dest, "site", "sections", x["id"] + ".html"))
    ink = cfg["colors"]["ink"]
    W("site/mark.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {len(cfg["name"]) * 54} 95" aria-hidden="true" focusable="false"><text x="0" y="74" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="84" letter-spacing="-3" fill="currentColor">{cfg["name"]}</text></svg>\n')
    initials = "".join(w[0] for w in cfg["name"].split())[:2]
    W("favicon.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="{cfg["colors"]["paper"]}"/><text x="32" y="43" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="30" fill="{ink}">{initials}</text></svg>\n')
    for name, size in (("favicon-32.png", 32), ("apple-touch-icon.png", 180), ("logo.png", 512)):
        im = Image.new("RGB", (size, size), cfg["colors"]["paper"])
        ImageDraw.Draw(im).text((size / 2, size / 2), initials, fill=ink, font=ImageFont.load_default(size=int(size * .5)), anchor="mm"); im.save(os.path.join(dest, name))
    piece((1200, 630), [rgb(cfg["colors"]["paper"]), rgb(cfg["colors"]["seal"]), rgb(ink), rgb(cfg["colors"].get("hot", cfg["colors"]["seal"]))], 7).save(os.path.join(dest, "og.jpg"), quality=82)
    W("robots.txt", f'User-agent: *\nAllow: /\nDisallow: /tools/\nDisallow: /404.html\n\nSitemap: {cfg["url"]}sitemap.xml\n')
    W("sitemap.xml", f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>{cfg["url"]}</loc><lastmod>2026-01-01</lastmod></url>\n</urlset>\n')
    W(".gitignore", "update-pack/\nprojects/*.bak/\n__pycache__/\nparity/\n")

    demo = [("field-notes", "FIELD NOTES", "objects", "#C4572B", ["#EDE6D8", "#C4572B", "#23342E", "#E0A53A", "#5B7F6A"]),
            ("soft-signal", "SOFT SIGNAL", "studies", "#3D6FB0", ["#E4E9F0", "#3D6FB0", "#141C2B", "#E36A5C", "#9DB7D8"])]
    shapes = [(1600, 1200), (1200, 1600), (1920, 1080), (1200, 1600), (1600, 1600), (1920, 1080)]
    projects = []
    for k, (slug, title, cat, accent, pal) in enumerate(demo):
        os.makedirs(os.path.join(dest, "projects", slug))
        palr = [rgb(c) for c in pal]
        for i, size in enumerate(shapes):
            piece(size, palr, k * 100 + i, title if i == 0 else None).save(os.path.join(dest, "projects", slug, f"{i + 1:02d}.webp"), quality=80)
        projects.append({"slug": slug, "title": title, "category": cat, "cover": 1, "accent": accent,
                         "scope": {"en": "Placeholder · Generated shapes", "zh": "範例 · 生成圖形"},
                         "description": {"en": "A placeholder project drawn by the kit, so every part of the site has something to show. Replace it with an update pack.",
                                         "zh": "由 kit 畫出的範例項目，讓網站的每一部分都有東西可看。之後用更新包換掉它。"}})
    W("content/projects.json", J(projects))
    W("content/chapters.json", J([
        {"id": "objects", "label": {"en": "Objects", "zh": "物件"}, "lead": None, "tint": "#C4572B",
         "line": {"en": "Placeholder chapter one: things made to be held.", "zh": "範例章節一：拿在手上的東西。"}},
        {"id": "studies", "label": {"en": "Studies", "zh": "研究"}, "lead": None, "tint": "#3D6FB0", "kal": "soft-signal-b", "tone": "dark",
         "line": {"en": "Placeholder chapter two: where a new idea gets tried first.", "zh": "範例章節二：新的想法先在這裡試。"}}]))
    W("content/strings.json", J({"all": {"en": "All", "zh": "全部"}, "openProject": "Open project 開啟項目",
                                 "noResults": {"en": "No projects in this category yet.", "zh": "此類別目前尚無項目。"},
                                 "enquiry": "Project enquiry · 項目諮詢", "workAlt": "work by " + cfg["name"]}))
    W("content/picks.json", J({"projects": {}}))
    subprocess.run([sys.executable, os.path.join(dest, "tools", "build.py")], check=True)
    print(f"\n✓ new site in {dest}\n  cd {dest} && python3 -m http.server 8040   then open http://localhost:8040/\n  python3 tools/audit.py http://localhost:8040/")


if __name__ == "__main__":
    main()
