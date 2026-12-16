#!/usr/bin/env python3
"""
PROJECT21 — one build step for everything derived from ./projects/.

    pip install pillow numpy
    python3 tools/build.py            # build what is missing or out of date
    python3 tools/build.py --force    # rebuild every derived image
    python3 tools/build.py --check    # validate only, write nothing

Source of truth
  projects/<slug>/01.webp … NN.webp   the supplied images (never touched here)
  PROJECTS in site.js                  text, category, cover, accent, draft flag
  tools/picks.json                     curated choices; anything missing is picked
                                       automatically and written back, so the next
                                       build is identical and you can edit the pick

What it writes (only when missing or older than its source)
  thumbs/<slug>.webp                   900px title plate (Flow view, share fallbacks)
  tags/<slug>.webp                     400x300 title plate pinned on the Work grid
  show/<slug>-900|1200.webp            the piece the Work grid opens on
  lead/<slug>-800|1600.webp            16:10 crop, for a project that leads its chapter
  reel/<slug>-a|b|c.webp               440px-high strips for the hero reel
  site.js  MANIFEST block              SIZES/SHEETS, SHOW, REEL, RICH, DIM_SAT
  sitemap.xml                          lastmod, when anything changed

It refuses to run when numbering has a gap, a cover is missing, or a published
project lacks its English or Chinese text.
"""
import argparse, datetime, glob, json, os, re, sys

try:
    from PIL import Image, ImageFilter
    import numpy as np
except ImportError:
    sys.exit("Needs Pillow and numpy:  pip install pillow numpy")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)
SITE_JS, PICKS, SITEMAP = P("site.js"), P("content", "picks.json"), P("sitemap.xml")
KEY = "0123456789abcdefghijklmnopqrstuvwxyz"
BUDGET = {900: 110, 1200: 170}          # KB ceilings for the show images

changed = []


# ---------------------------------------------------------------- reading
def load(*path, default=None):
    f = P(*path)
    if not os.path.exists(f):
        if default is not None: return default
        sys.exit(f"✗ missing {os.path.relpath(f, ROOT)}")
    try:
        return json.load(open(f, encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.exit(f"✗ {os.path.relpath(f, ROOT)} is not valid JSON: {e}")


def write_if_changed(path, text):
    if os.path.exists(path) and open(path, encoding="utf-8").read() == text: return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(text); changed.append(os.path.relpath(path, ROOT)); return True


def read_projects():
    out = []
    for p in load("content", "projects.json"):
        sc, de = p.get("scope") or {}, p.get("description") or {}
        q = dict(p); q["draft"] = bool(p.get("draft"))
        q["text_ok"] = all(isinstance(x, str) and x.strip() and x != "TODO" for x in (sc.get("en"), sc.get("zh"), de.get("en"), de.get("zh")))
        out.append(q)
    return out


def images_for(slug):
    files = sorted(glob.glob(P("projects", slug, "[0-9][0-9].webp")))
    names = [os.path.basename(f) for f in files]
    want = [f"{i:02d}.webp" for i in range(1, len(files) + 1)]
    if names != want:
        sys.exit(f"✗ {slug}: images must be numbered 01…NN with no gaps.\n  found {names}")
    return files


# ---------------------------------------------------------------- scoring
def score(path):
    im = Image.open(path).convert("RGB"); im.thumbnail((400, 400))
    a = np.asarray(im).astype(float)
    rg = a[..., 0] - a[..., 1]; yb = .5 * (a[..., 0] + a[..., 1]) - a[..., 2]
    colour = np.hypot(rg.std(), yb.std()) + .3 * np.hypot(rg.mean(), yb.mean())
    edges = np.asarray(im.convert("L").filter(ImageFilter.FIND_EDGES)).astype(float)
    detail = (edges > 40).mean() * 100
    g = np.asarray(im.convert("L")).astype(float)
    empty = (np.abs(g - np.median(g)) < 10).mean()
    return {"colour": colour, "detail": detail, "rank": colour / 42 + detail / 10 - empty * 1.2}


def auto_picks(slug, files, cover, have):
    s = {int(os.path.basename(f)[:2]): score(f) for f in files}
    order = sorted((n for n in s if n != cover), key=lambda n: -s[n]["rank"])
    pk = {}
    if "rich" not in have:
        pk["rich"] = sorted([int(n) for n in order if (s[n]["colour"] >= 42 and s[n]["detail"] >= 7) or s[n]["detail"] >= 13]
                            [: max(1, round(len(files) * .45))])
    if "sat" not in have:
        avg = sum(v["colour"] for v in s.values()) / len(s)
        pk["sat"] = float(round(min(1.12, max(.55, .5 + avg / 70)), 2))
    if "show" not in have and order:
        pk["show"] = order[0]
    if "reel" not in have:
        pk["reel"] = (order[:2] + [cover, cover])[:2]
    return pk


# ---------------------------------------------------------------- writing
def stale(out, src, force):
    return force or not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src)


def save(im, out, q=76, cap_kb=None):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    while True:
        im.save(out, "WEBP", quality=q, method=6)
        if not cap_kb or os.path.getsize(out) <= cap_kb * 1024 or q <= 46:
            break
        q -= 6
    changed.append(os.path.relpath(out, ROOT))


def to_width(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if im.width > w else im


def crop_ratio(im, r):
    w, h = im.size
    if w / h > r:
        nw = round(h * r); x = (w - nw) // 2; return im.crop((x, 0, x + nw, h))
    nh = round(w / r); y = (h - nh) // 2; return im.crop((0, y, w, y + nh))


def build_one(p, files, pk, force):
    slug, cover = p["slug"], p["cover"]
    src = lambda n: P("projects", slug, f"{n:02d}.webp")
    cov = src(cover)
    if stale(P("thumbs", f"{slug}.webp"), cov, force):
        save(to_width(Image.open(cov).convert("RGB"), 900), P("thumbs", f"{slug}.webp"), 74)
    if stale(P("tags", f"{slug}.webp"), cov, force):
        save(crop_ratio(Image.open(cov).convert("RGB"), 4 / 3).resize((400, 300), Image.LANCZOS), P("tags", f"{slug}.webp"), 74)
    sh = pk.get("show")
    if sh:
        for w in (900, 1200):
            out = P("show", f"{slug}-{w}.webp")
            if stale(out, src(sh), force):
                save(to_width(Image.open(src(sh)).convert("RGB"), w), out, 76, BUDGET[w])
    if pk.get("lead"):
        for w in (800, 1600):
            out = P("lead", f"{slug}-{w}.webp")
            if stale(out, src(pk["lead"]), force):
                im = crop_ratio(Image.open(src(pk["lead"])).convert("RGB"), 1.6)
                save(im.resize((w, round(w / 1.6)), Image.LANCZOS) if im.width > w else im, out, 78)
    for k, n in zip("abc", [cover] + list(pk.get("reel", []))[:2]):
        out = P("reel", f"{slug}-{k}.webp")
        if stale(out, src(n), force):
            im = Image.open(src(n)).convert("RGB")
            save(im.resize((round(im.width * 440 / im.height), 440), Image.LANCZOS), out, 70)


# ---------------------------------------------------------------- manifest
def manifest(projects, all_files, picks):
    sizes, index, sheets, show, reel = [], {}, {}, {}, {}
    for p in projects:
        s = p["slug"]; chars = ""
        for f in all_files[s]:
            with Image.open(f) as im:
                wh = im.size
            if wh not in index:
                index[wh] = len(sizes); sizes.append(wh)
            chars += KEY[index[wh]]
        sheets[s] = chars
        pk = picks[s]
        if pk.get("show"):
            with Image.open(P("projects", s, f"{pk['show']:02d}.webp")) as im:
                show[s] = [pk["show"], *im.size]
        reel[s] = {}
        for k in "abc":
            f = P("reel", f"{s}-{k}.webp")
            if os.path.exists(f):
                with Image.open(f) as im:
                    reel[s][k] = list(im.size)
    if len(sizes) > len(KEY):
        sys.exit(f"✗ Too many distinct image sizes ({len(sizes)}) for the compact manifest.")
    return {"sizes": [list(x) for x in sizes], "sheets": sheets, "show": show, "reel": reel,
            "rich": {s: picks[s]["rich"] for s in sheets if picks[s].get("rich")},
            "sat": {s: picks[s]["sat"] for s in sheets}}


J = lambda o: json.dumps(o, separators=(",", ":"), ensure_ascii=False)


def content_block(config, projects, chapters, strings, man):
    """Everything site-specific the engine needs, as one block of constants at the top of site.js."""
    keep = ("slug", "title", "category", "cover", "accent", "scope", "description")
    L = {"all": strings["all"], "categories": {c["id"]: c["label"] for c in chapters},
         **{k: v for k, v in strings.items() if k != "all"}}
    ch = {c["id"]: {k: v for k, v in c.items() if k not in ("id", "label")} for c in chapters}
    lines = [
        "/* == CONTENT — generated by tools/build.py from site.config.json and content/*.json == */",
        "const SITE = " + J({"name": config["name"], "email": config["email"], "title": config["title"], "pages": bool(config.get("pages"))}) + ";",
        "/* image manifest: SHEETS[slug] holds one character per image (01…NN), each indexing SIZES */",
        "const SIZES = " + J(man["sizes"]) + ";",
        f'const KEY = "{KEY}";',
        "const SHEETS = " + J(man["sheets"]) + ";",
        "/* the piece each project opens on in the Work grid: [image, width, height] */",
        "const SHOW = " + J(man["show"]) + ";",
        "/* hero reel strips, 440px high: a = title plate, b / c = two pieces */",
        "const REEL = " + J(man["reel"]) + ";",
        "/* colourful, detailed pieces: these always get a full slide in the project view */",
        "const RICH = " + J(man["rich"]) + ";",
        "/* how much colour the project view background carries */",
        "const DIM_SAT = " + J(man["sat"]) + ";",
        "const PROJECTS = " + J([{k: p[k] for k in keep} for p in projects]) + ";",
        "const CATEGORIES = " + J([c["id"] for c in chapters]) + ";",
        "const CHAPTER = " + J(ch) + ";",
        "const PLATE_ZOOM = " + J({p["slug"]: p["zoom"] for p in projects if p.get("zoom")}) + ";",
        "const L = " + J(L) + ";",
        "/* == CONTENT:END == */"]
    return "\n".join(lines)


def hex_rgb(h):
    h = h.lstrip("#"); return ", ".join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))


def tokens_css(config):
    """:root and the @font-face rules, from site.config.json. Everything else in the CSS reads these."""
    c, f = config["colors"], config["fonts"]
    faces = "".join(
        f'@font-face {{ font-family: "Site {role.title()}"; font-weight: {x["weight"]}; font-style: normal; font-display: swap;\n'
        f'  src: url("./fonts/{x["file"]}") format("woff2"); }}\n'
        for role in ("text", "mono", "display") for x in f.get(role, []))
    fam = lambda role, fallback: (f'"Site {role.title()}", ' if f.get(role) else "") + fallback
    return f"""/* ==================================================================
   {config["name"]} — the 21 kit. GENERATED by tools/build.py from site.config.json,
   engine/css/ and site/css/: edit those, never this file.
   The frame is small, gridded and typographic; the work is large.
   Each project contributes exactly one colour (--accent), sampled from its own imagery.
   ================================================================== */

:root {{
  --paper:   {c["paper"]};
  --paper-2: {c["paper2"]};   /* plate field */
  --ink:     {c["ink"]};
  --ink-2:   {c["ink2"]};   /* dark chapters */
  --muted:   {c["muted"]};   /* keep at 4.5:1 or better on paper */
  --paper-rgb: {hex_rgb(c["paper"])};
  --ink-rgb: {hex_rgb(c["ink"])};
  --line:    rgba(var(--ink-rgb), .16);
  --line-2:  rgba(var(--ink-rgb), .08);
  --seal:    {c["seal"]};   /* the site's only mark colour */
  --accent:  var(--seal);

  --pad: clamp(1.1rem, 3.2vw, 3.25rem);
  --gap: clamp(1rem, 2vw, 2rem);
  --bar: 3.5rem;

  --sans: {fam("text", f["sansFallback"])};
  --mono: {fam("mono", f["monoFallback"])};
  --zh:   {f["second"]};
  --display: {('"Site Display", ' if f.get("display") else "")}var(--sans);

  --t: .45s cubic-bezier(.22, .68, .28, 1);
}}

{faces}"""


def assemble_css(config):
    parts = sorted(glob.glob(P("engine", "css", "*.css"))) + sorted(glob.glob(P("site", "css", "*.css")))
    write_if_changed(P("styles.css"), tokens_css(config) + "".join(open(f, encoding="utf-8").read() for f in parts))


def render(text, ctx):
    """{{key}} → ctx[key]; an unknown key is an error, so a typo never ships as literal braces."""
    def put(m):
        if m.group(1) not in ctx: sys.exit(f"✗ template asks for {{{{{m.group(1)}}}}} but site.config.json has no value for it")
        return ctx[m.group(1)]
    return re.sub(r"\{\{([A-Za-z0-9]+)\}\}", put, text)


def page_context(config, strings):
    from urllib.parse import quote
    e = lambda t: str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    c, f, hero, nf, rights = config["colors"], config["fonts"], config["hero"], config.get("notFound", {}), config.get("rights", {})
    first = lambda role: (f.get(role) or [{"file": ""}])[0]["file"]
    work = next(x for x in config["sections"] if x["id"] == "work")
    navs = [x for x in config["sections"] if x.get("nav")]
    w = max(len(x["id"]) for x in navs) + 9
    ctx = {
        "lang": config.get("lang", "en"), "locale": config.get("locale", "en_US"), "secondLocale": config.get("secondLocale", "zh_TW"),
        "name": e(config["name"]), "url": config["url"], "email": e(config["email"]),
        "mailto": f'mailto:{config["email"]}?subject=' + quote(strings["enquiry"]),
        "title": e(config["title"]), "description": e(config["description"]),
        "shareDescription": e(config.get("shareDescription", config["description"])), "shareImageAlt": e(config.get("shareImageAlt", config["name"])),
        "markLabel": e(config.get("markLabel", config["name"])), "year": str(config.get("year", datetime.date.today().year)),
        "paper": c["paper"], "ink": c["ink"], "paperRgb": hex_rgb(c["paper"]).replace(" ", ""), "hot": c.get("hot", c["seal"]),
        "heroLine1": e(hero["lines"][0]), "heroLine2": e(hero["lines"][1]), "heroSecond": e(hero["second"]), "reelLabel": e(hero.get("reelLabel", "Selected work")),
        "workEn": e(work["nav"]["en"]), "workZh": e(work["nav"]["zh"]),
        "rightsEn": e(rights.get("en", "")), "rightsZh": e(rights.get("zh", "")),
        "nfEn": e(nf.get("en", "This page isn't here.")), "nfZh": e(nf.get("zh", "")), "nfLinkEn": e(nf.get("linkEn", "Home")), "nfLinkZh": e(nf.get("linkZh", "")),
        "fontDisplay": first("display"), "fontText": first("text"), "fontMono": (f.get("mono") or [{"file": ""}])[-1]["file"],
        "mark": open(P("site", "mark.svg"), encoding="utf-8").read().strip(),
        "head": open(P("site", "head.html"), encoding="utf-8").read() if os.path.exists(P("site", "head.html")) else "",
        "preloads": "".join(f'    <link rel="preload" href="./fonts/{x["file"]}" as="font" type="font/woff2" crossorigin>\n'
                            for role in ("display", "text", "mono") for x in f.get(role, []) if x.get("preload")),
        "nav": "".join(f'          <a {(chr(104) + "ref=" + chr(34) + "#" + x["id"] + chr(34)).ljust(w)}data-chapter="{x["id"]}">{e(x["nav"]["en"])} <span lang="zh-Hant">{e(x["nav"]["zh"])}</span></a>\n' for x in navs),
    }
    ctx.update({"htmlAttrs": "", "ogType": "website", "pageTitle": ctx["title"], "pageDescription": ctx["description"],
                "pageShareDescription": ctx["shareDescription"], "pageShareAlt": ctx["shareImageAlt"],
                "pageUrl": ctx["url"], "shareImage": ctx["url"] + "og.jpg", "pageStatic": ""})
    return ctx


def cut(text, n=155):
    """Shorten to about n characters at a word (or Chinese clause) boundary."""
    text = " ".join(text.split())
    if len(text) <= n: return text
    head = text[:n + 1]
    stop = max(head.rfind(" "), head.rfind("，"), head.rfind("。"), head.rfind("、"), head.rfind("；"))
    return head[:stop if stop > n * .5 else n].rstrip(" ,;:，、；—-") + "…"


def share_image(p, picks, force):
    """og/<slug>.jpg, 1200x630: the project's strongest piece filling the frame, its title plate pinned as a label."""
    slug, pk = p["slug"], picks[p["slug"]]
    piece = P("projects", slug, f"{(pk.get('lead') or pk.get('show') or p['cover']):02d}.webp")
    cover, out = P("projects", slug, f"{p['cover']:02d}.webp"), P("og", f"{slug}.jpg")
    if not (force or not os.path.exists(out) or os.path.getmtime(out) < max(os.path.getmtime(piece), os.path.getmtime(cover))): return
    im = crop_ratio(Image.open(piece).convert("RGB"), 1200 / 630).resize((1200, 630), Image.LANCZOS)
    tag = crop_ratio(Image.open(cover).convert("RGB"), 4 / 3).resize((288, 216), Image.LANCZOS)
    paper = tuple(int(load("site.config.json")["colors"]["paper"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    frame = Image.new("RGB", (288 + 12, 216 + 12), paper); frame.paste(tag, (6, 6))
    im.paste(frame, (44, 630 - 44 - frame.height))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    q = 84
    while True:
        im.save(out, "JPEG", quality=q, optimize=True, progressive=True)
        if os.path.getsize(out) <= 150 * 1024 or q <= 24: break
        q -= 6
    changed.append(os.path.relpath(out, ROOT))


def project_date(slug):
    """The day a project's images last changed: from git when there is a repository, else the files."""
    import subprocess
    try:
        d = subprocess.run(["git", "log", "-1", "--format=%cs", "--", f"projects/{slug}"], cwd=ROOT, capture_output=True, text=True, timeout=20).stdout.strip()
        if d: return d
    except Exception:
        pass
    return datetime.date.fromtimestamp(max(os.path.getmtime(f) for f in glob.glob(P("projects", slug, "*.webp")))).isoformat()


def assemble_pages(config, strings, projects, chapters, man, picks, force):
    """A real page per project at work/<slug>/index.html: its own title, description, share image, canonical
    and structured data, with the project's text and first images in the HTML itself. It is the home page's
    document underneath, so the project view opens over it and closing lands on Work without a reload."""
    if not config.get("pages"): return []
    base = page_context(config, strings)
    pick = lambda *rel: next((P(b, *rel) for b in ("site", "engine") if os.path.exists(P(b, *rel))), None)
    template = open(pick("index.template.html"), encoding="utf-8").read()
    e = lambda t: str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    label = {c["id"]: c["label"] for c in chapters}
    sizes = man["sizes"]; out = []
    for i, p in enumerate(projects):
        slug = p["slug"]; share_image(p, picks, force)
        prev, nxt = projects[i - 1], projects[(i + 1) % len(projects)]
        url = config["url"] + f"work/{slug}/"
        title = f'{p["title"]} — {p["scope"]["en"]} · {config["name"]}'
        desc = cut(p["description"]["en"])
        sheet = [sizes["0123456789abcdefghijklmnopqrstuvwxyz".index(ch)] for ch in man["sheets"][slug]]
        first = [(pk := picks[slug]).get("show") or p["cover"]] + [n for n in range(1, len(sheet) + 1) if n != (pk.get("show") or p["cover"])]
        imgs = "".join(
            f'          <img src="../../projects/{slug}/{n:02d}.webp" width="{sheet[n - 1][0]}" height="{sheet[n - 1][1]}" loading="lazy" decoding="async" alt="{e(p["title"])} — {e(strings.get("workAlt", config["name"]))}, image {k + 1}">\n'
            for k, n in enumerate(first[:6]))
        ld = {"@context": "https://schema.org", "@type": "CreativeWork", "@id": url + "#work", "name": p["title"], "url": url,
              "description": p["description"]["en"], "image": config["url"] + f"og/{slug}.jpg", "inLanguage": [config.get("lang", "en"), "zh-Hant"],
              "genre": label[p["category"]]["en"], "keywords": p["scope"]["en"].replace(" · ", ", "),
              "creator": {"@type": "ProfessionalService", "@id": config["url"] + "#studio", "name": config["name"], "url": config["url"]}}
        ctx = dict(base)
        ctx.update({
            "htmlAttrs": f' data-open="{slug}"', "ogType": "article", "pageTitle": e(title), "pageDescription": e(desc), "pageShareDescription": e(desc),
            "pageShareAlt": e(f'{p["title"]} — {strings.get("workAlt", config["name"])}'), "pageUrl": url, "shareImage": config["url"] + f"og/{slug}.jpg",
            "head": '    <script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>\n"
                    '    <script>document.documentElement.classList.add("js")</script>\n'
                    f'    <link rel="preload" as="image" href="../../projects/{slug}/{p["cover"]:02d}.webp" imagesrcset="../../thumbs/{slug}.webp 900w, ../../projects/{slug}/{p["cover"]:02d}.webp {sheet[p["cover"] - 1][0]}w" imagesizes="(max-width: 620px) 300px, 100vw" fetchpriority="high">\n',
            "pageStatic": f'''    <!-- this project in plain HTML: what shows with scripts off, and what search engines and link previews read -->
    <article class="project-static" id="project-static" aria-labelledby="ps-title">
      <p class="ps-kicker"><a href="../../#work">{base["workEn"]} <span lang="zh-Hant">{base["workZh"]}</span></a> · {e(label[p["category"]]["en"])} <span lang="zh-Hant">{e(label[p["category"]]["zh"])}</span></p>
      <h1 id="ps-title">{e(p["title"])}</h1>
      <p class="ps-scope">{e(p["scope"]["en"])} <span lang="zh-Hant">{e(p["scope"]["zh"])}</span></p>
      <p class="ps-desc">{e(p["description"]["en"])}</p>
      <p class="ps-desc" lang="zh-Hant">{e(p["description"]["zh"])}</p>
      <div class="ps-images">
{imgs}      </div>
      <nav class="ps-nav" aria-label="Projects">
        <a rel="prev" href="../{prev["slug"]}/">← {e(prev["title"])}</a>
        <a rel="next" href="../{nxt["slug"]}/">{e(nxt["title"])} →</a>
      </nav>
    </article>
'''})
        parts = []
        for x in config["sections"]:
            if x["id"] == "work": continue
            parts.append(render(open(pick("sections", x["id"] + ".html"), encoding="utf-8").read(), ctx))
        ctx["sections"] = "\n".join(parts).rstrip("\n")
        html = render(template, ctx)
        html = re.sub(r'((?:href|src)=")\./', r"\1../../", html)          # the page sits two folders down
        write_if_changed(P("work", slug, "index.html"), html)
        out.append((url, project_date(slug)))
    return out


def assemble_html(config, strings):
    """index.html and 404.html from the engine templates. A site may replace either by putting its own
    template at site/index.template.html / site/404.template.html, and any section at site/sections/<id>.html."""
    ctx = page_context(config, strings)
    pick = lambda *rel: next((P(base, *rel) for base in ("site", "engine") if os.path.exists(P(base, *rel))), None)
    parts = []
    for x in config["sections"]:
        if x["id"] == "work": continue                      # the Work section is the engine's own, in the template
        f = pick("sections", x["id"] + ".html")
        if not f: sys.exit(f'✗ section "{x["id"]}" has no site/sections/{x["id"]}.html (or engine/sections/)')
        parts.append(render(open(f, encoding="utf-8").read(), ctx))
    ctx["sections"] = "\n".join(parts).rstrip("\n")
    write_if_changed(P("index.html"), render(open(pick("index.template.html"), encoding="utf-8").read(), ctx))
    if pick("404.template.html"):
        write_if_changed(P("404.html"), render(open(pick("404.template.html"), encoding="utf-8").read(), ctx))


def assemble_js(block):
    parts = sorted(glob.glob(P("engine", "js", "*.js"))) or [P("engine", "site.src.js")]
    src = "".join(open(f, encoding="utf-8").read() for f in parts)
    if "/*{{CONTENT}}*/" not in src:
        sys.exit("✗ engine JS has no /*{{CONTENT}}*/ marker")
    write_if_changed(SITE_JS, src.replace("/*{{CONTENT}}*/", block))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true"); ap.add_argument("--check", action="store_true")
    a = ap.parse_args()

    config = load("site.config.json")
    chapters, strings = load("content", "chapters.json"), load("content", "strings.json")
    CATEGORIES = tuple(c["id"] for c in chapters)
    projects = read_projects()
    data = json.load(open(PICKS, encoding="utf-8")) if os.path.exists(PICKS) else {"projects": {}}
    picks = data.setdefault("projects", {})

    problems, dirs = [], {d for d in os.listdir(P("projects")) if os.path.isdir(P("projects", d)) and not d.startswith((".", "_"))}
    for p in projects:
        s = p["slug"]
        if s not in dirs: problems.append(f"{s}: in content/projects.json but no projects/{s}/ folder")
        if p["category"] not in CATEGORIES: problems.append(f"{s}: category must be one of {CATEGORIES}")
        if not p["draft"]:
            if not p["text_ok"]: problems.append(f"{s}: needs scope and description in both English and Chinese (or mark it draft: true)")
            if not re.fullmatch(r"#[0-9A-Fa-f]{6}", p["accent"] or ""): problems.append(f"{s}: accent must be a #RRGGBB colour")
    for d in sorted(dirs - {p["slug"] for p in projects}):
        print(f"  ! projects/{d}/ has no entry in content/projects.json — ignored (run tools/intake.py or add one)")
    if problems:
        sys.exit("✗ Fix these first:\n  " + "\n  ".join(problems))

    all_files = {}
    for p in projects:
        all_files[p["slug"]] = files = images_for(p["slug"])
        if not p["cover"] or not os.path.exists(P("projects", p["slug"], f"{p['cover']:02d}.webp")):
            sys.exit(f"✗ {p['slug']}: cover {p['cover']} does not exist")
        with Image.open(P("projects", p["slug"], f"{p['cover']:02d}.webp")) as im:
            if abs(im.width / im.height - 4 / 3) > .08:
                print(f"  ! {p['slug']}: cover is {im.width}x{im.height}, not 4:3 — the label will be cropped to 4:3")
        have = picks.setdefault(p["slug"], {})
        new = auto_picks(p["slug"], files, p["cover"], have)
        if new:
            print(f"  + {p['slug']}: picked automatically {new} (edit content/picks.json to change)")
            have.update(new)
        for k in ("show", "lead"):
            if have.get(k) and not 1 <= have[k] <= len(files):
                sys.exit(f"✗ {p['slug']}: picks.{k} = {have[k]} but there are {len(files)} images")

    if a.check:
        print(f"✓ {len(projects)} projects valid ({sum(p['draft'] for p in projects)} draft)."); return

    for p in projects:
        build_one(p, all_files[p["slug"]], picks[p["slug"]], a.force)
    json.dump(data, open(PICKS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    live = [p for p in projects if not p["draft"]]          # drafts are built but never shipped
    man = manifest(live, all_files, picks)
    write_if_changed(P("content", "manifest.json"), json.dumps(man, ensure_ascii=False, indent=1).replace("\n   ", " ").replace("\n  ]", " ]") + "\n")
    assemble_js(content_block(config, live, chapters, strings, man))
    assemble_css(config)
    assemble_html(config, strings)
    pages = assemble_pages(config, strings, live, chapters, man, picks, a.force)

    if os.path.exists(SITEMAP):
        sm = open(SITEMAP, encoding="utf-8").read()
        home = (re.search(r"<lastmod>([^<]*)</lastmod>", sm) or [None, str(datetime.date.today())])[1]
        if any(not c.startswith(("work/", "og/", "sitemap")) for c in changed): home = str(datetime.date.today())
        rows = [(config["url"], home)] + pages
        write_if_changed(SITEMAP, '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                         + "".join(f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{d}</lastmod>\n  </url>\n" for u, d in rows) + "</urlset>\n")

    print(f"✓ {len(projects)} projects · {sum(len(v) for v in all_files.values())} images")
    print("  wrote: " + (", ".join(changed[:12]) + (" …" if len(changed) > 12 else "") if changed else "nothing (all up to date)"))


if __name__ == "__main__":
    main()
