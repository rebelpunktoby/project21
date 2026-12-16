#!/usr/bin/env python3
"""
PROJECT21 — check the site the way a visitor meets it, before and after a push.

    pip install playwright && python3 -m playwright install chromium
    python3 -m http.server 8031 &                  # from the site folder
    python3 tools/audit.py                          # local copy
    python3 tools/audit.py https://project21design.com/

For desktop (1440) and phone (390), with motion on and with reduced motion:
  · opens every project, scrolls it to the end and closes it
  · no console errors, no failed requests (4xx/5xx)
  · the page never runs wider than the screen, at 320 … 1920 as well
  · every Work image loads
  · no lone last word on a line in running text and no over-long lines
  · idle cost on the hero (main-thread busy %) — should stay near 0 on desktop
  · every project page (/work/<slug>/) opens its project and has its own title, description, canonical,
    share image, structured data and plain-HTML content
Exit code 1 if anything fails, so it can gate a push.
"""
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8031/"
fails = []

LINES = r"""() => {
  const out = [];
  for (const e of document.querySelectorAll('main p, main li, main h1, main h2, main h3, footer p')) {
    if (!e.offsetParent || e.closest('[aria-hidden="true"], .name-frame, .reel') || e.textContent.trim().length < 24) continue;
    if (/Mono|monospace/.test(getComputedStyle(e).fontFamily)) continue;   /* one-line labels, not running text */
    if ([...e.children].some(c => /^(P|LI|UL|DIV)$/.test(c.tagName))) continue;
    const r = document.createRange(); r.selectNodeContents(e);
    const L = [];
    for (const x of r.getClientRects()) { if (x.width < 2) continue; const l = L.find(l => Math.abs(l.t - x.top) < 4); if (l) { l.r = Math.max(l.r, x.right); l.l = Math.min(l.l, x.left); } else L.push({ t: x.top, l: x.left, r: x.right }); }
    if (L.length < 2) continue;
    L.sort((a, b) => a.t - b.t);
    const w = Math.max(...L.map(l => l.r - l.l)), last = L.at(-1), fs = parseFloat(getComputedStyle(e).fontSize);
    const cjk = /[一-鿿]/.test(e.textContent) && !/[a-z]{4}/i.test(e.textContent);
    if (last.r - last.l < w * .12) out.push('lone last word: ' + e.textContent.trim().slice(0, 50));
    if (!cjk && w / (fs * .5) > 90) out.push('line too long: ' + e.textContent.trim().slice(0, 50));
  }
  return out;
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for W, H, m in [(1440, 900, False), (390, 844, True)]:
        for rm in ["no-preference", "reduce"]:
            ctx = b.new_context(viewport={"width": W, "height": H}, has_touch=m, is_mobile=m, reduced_motion=rm)
            pg = ctx.new_page(); errs, bad = [], []
            pg.on("pageerror", lambda e: errs.append(str(e)[:140]))
            pg.on("console", lambda x: x.type == "error" and errs.append(x.text[:140]))
            pg.on("response", lambda r: r.status >= 400 and bad.append(f"{r.status} {r.url[-60:]}"))
            pg.goto(URL); pg.wait_for_timeout(1500)
            slugs = pg.evaluate("PROJECTS.map(p => p.slug)"); ok = 0
            for s in slugs:
                pg.evaluate(f"openProject('{s}')"); pg.wait_for_timeout(450)
                if pg.evaluate("document.querySelector('#project-dialog').open && document.querySelectorAll('#case-track .case-body > *').length > 0"): ok += 1
                pg.evaluate("document.querySelector('#case-track').scrollTop = 1e6"); pg.wait_for_timeout(150)
                pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
            wide = set()
            for y in range(0, 12000, 500):
                pg.evaluate(f"scrollTo(0,{y})"); pg.wait_for_timeout(30)
                wide.add(pg.evaluate("document.documentElement.scrollWidth - innerWidth"))
            tag = f"{W} {rm}"
            if ok != len(slugs): fails.append(f"{tag}: {ok}/{len(slugs)} projects opened")
            if errs: fails.append(f"{tag}: errors {errs[:3]}")
            if bad: fails.append(f"{tag}: failed requests {bad[:3]}")
            if max(wide) > 0: fails.append(f"{tag}: page wider than screen by {max(wide)}px")
            print(f"  {tag:18} projects {ok}/{len(slugs)}  errors {len(errs)}  failed {len(bad)}  overflow {max(wide)}px")
            if rm == "no-preference":
                pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')"); pg.wait_for_timeout(3000)
                broken = pg.evaluate("[...document.querySelectorAll('#project-index img, .reel img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src'))")
                if broken: fails.append(f"{tag}: images not loading {broken[:4]}")
                for line in pg.evaluate(LINES): fails.append(f"{tag}: {line}")
                for w in [1920, 1280, 1024, 700, 360, 320]:
                    pg.set_viewport_size({"width": w, "height": 800}); pg.wait_for_timeout(250)
                    d = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                    if d > 0: fails.append(f"{w}px: page wider than screen by {d}px")
                pg.set_viewport_size({"width": W, "height": H}); pg.evaluate("scrollTo(0,0)"); pg.wait_for_timeout(1500)
                cdp = ctx.new_cdp_session(pg); cdp.send("Performance.enable")
                g = lambda: {x["name"]: x["value"] for x in cdp.send("Performance.getMetrics")["metrics"]}
                a0 = g(); pg.wait_for_timeout(2000); a1 = g()
                busy = (a1["TaskDuration"] - a0["TaskDuration"]) / 2 * 100
                print(f"  {W} hero idle: main thread busy {busy:.0f}%")
                if W > 1000 and busy > 15: fails.append(f"{W}: hero idle main thread {busy:.0f}% (should be near 0)")
            ctx.close()
    # project pages (/work/<slug>/), when the site has them
    ctx = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(800)
    pages = pg.evaluate("SITE.pages ? PROJECTS.map(p => [p.slug, p.title]) : []"); good = 0
    for slug, title in pages:
        errs, bad = [], []
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)[:140]))
        pg.on("console", lambda x: x.type == "error" and errs.append(x.text[:140]))
        pg.on("response", lambda r: r.status >= 400 and bad.append(f"{r.status} {r.url[-60:]}"))
        r = pg.goto(URL + f"work/{slug}/"); pg.wait_for_timeout(1300)
        tag = f"page work/{slug}/"
        if not r or r.status != 200: fails.append(f"{tag}: HTTP {r.status if r else '—'}"); pg.close(); continue
        m = pg.evaluate("""() => ({ open: document.querySelector('#project-dialog').open, shown: (document.querySelector('#d-title') || {}).textContent,
            canon: (document.querySelector('link[rel=canonical]') || {}).href || '', og: (document.querySelector('meta[property="og:image"]') || {}).content || '',
            desc: (document.querySelector('meta[name=description]') || {}).content || '', h1: (document.querySelector('#project-static h1') || {}).textContent,
            ld: (() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@type'] } catch (e) { return '' } })(),
            imgs: document.querySelectorAll('#project-static img').length })""")
        html = r.text()
        want = [(m["open"] and m["shown"] == title, "does not open its project"), (f"<title>{title}".replace("&", "&amp;") in html, "title is not its own"),
                (m["canon"].endswith(f"/work/{slug}/"), "canonical is not its own"), (m["og"].endswith(f"/og/{slug}.jpg"), "share image is not its own"),
                (len(m["desc"]) > 40, "description missing"), (m["h1"] == title and m["imgs"] >= 1, "plain HTML content missing"), (m["ld"] == "CreativeWork", "structured data missing or invalid")]
        og = pg.request.get(URL + f"og/{slug}.jpg")
        if og.status != 200: want.append((False, "share image file missing"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        if pg.evaluate("location.pathname").endswith(f"/work/{slug}/"): want.append((False, "closing does not return to the home address"))
        mine = [w for ok, w in want if not ok] + errs[:2] + bad[:2]
        if mine: fails.append(f"{tag}: " + "; ".join(mine))
        else: good += 1
        pg.close()
    if pages: print(f"  project pages {good}/{len(pages)}")
    ctx.close()
    b.close()

print("\n✓ all clear" if not fails else "\n✗ " + "\n✗ ".join(fails))
sys.exit(1 if fails else 0)
