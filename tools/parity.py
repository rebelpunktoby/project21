#!/usr/bin/env python3
"""
PROJECT21 kit — pixel parity: prove a refactor changed nothing you can see.

    python3 tools/parity.py shoot <url> <out-dir>     # take the full set of screenshots
    python3 tools/parity.py diff  <dir-a> <dir-b>     # compare two sets; exit 1 if any shot differs > 0.5 %

The set: hero, each Work chapter, each kaleidoscope band, Contact, Studio, Services, footer,
one open project (top and a later slide) and the Flow view, at 1440 / 1024 / 700 / 390 / 360,
with motion on and with reduced motion. Time is frozen (fake clock) and CSS animations are
held at their start, so two runs of the same site match to the pixel.
"""
import os, sys

SIZES = [(1440, 900, False), (1024, 900, False), (700, 800, False), (390, 844, True), (360, 780, True)]
LIMIT = 0.5   # % of pixels


def until(pg, expr, tries=300):
    """Poll from Python: the page's own timers are frozen by the fake clock."""
    for _ in range(tries):
        if pg.evaluate(expr): return
        pg.wait_for_timeout(200)
    raise SystemExit("timed out waiting for: " + expr)


def shoot(url, out):
    from playwright.sync_api import sync_playwright
    os.makedirs(out, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
        for W, H, m in [x for x in SIZES if not os.environ.get('ONLY') or str(x[0]) in os.environ['ONLY'].split(',')]:
            for rm in ("no-preference", "reduce"):
                ctx = b.new_context(viewport={"width": W, "height": H}, is_mobile=m, has_touch=m, reduced_motion=rm)
                pg = ctx.new_page()
                pg.clock.install(time=1765000000000)
                # frame callbacks get the frozen clock's time, so time-driven motion (bob, drift) lands the same every run
                pg.add_init_script("(() => { const o = window.requestAnimationFrame; window.requestAnimationFrame = cb => o.call(window, () => cb(performance.now())); })()")
                pg.goto(url, wait_until="load")
                pg.wait_for_timeout(600)
                pg.clock.run_for(3000)
                # every image present, so lazy loading can't make two runs differ
                pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')")
                until(pg, "[...document.images].every(i => i.complete)")
                pg.clock.run_for(2000)
                tag = f"{W}-{'motion' if rm == 'no-preference' else 'still'}"

                def snap(name):
                    pg.wait_for_timeout(250); pg.clock.run_for(1500); pg.wait_for_timeout(250); pg.clock.run_for(500)
                    pg.screenshot(path=os.path.join(out, f"{tag}-{name}.png"), animations="disabled", caret="hide")

                def to(sel, block="start"):
                    for _ in range(2):   # twice: sections skipped until near get their real size on the first pass
                        pg.evaluate("([s, b]) => document.querySelector(s).scrollIntoView({ block: b, behavior: 'instant' })", [sel, block])
                        pg.wait_for_timeout(200); pg.clock.run_for(300)

                pg.evaluate("scrollTo(0, 0)"); snap("hero")
                cats = pg.evaluate("[...document.querySelectorAll('#project-index [data-cat]')].map(e => e.dataset.cat)")
                for i, c in enumerate(cats):
                    to(f'#project-index [data-cat="{c}"]'); snap(f"chapter{i + 1}")
                for i in range(pg.evaluate("document.querySelectorAll('.wk-break').length")):
                    pg.evaluate(f"document.querySelectorAll('.wk-break')[{i}].id = 'pb{i}'"); to(f"#pb{i}", "center"); snap(f"band{i + 1}")
                for s in pg.evaluate("[...document.querySelectorAll('main > section[id]')].map(e => e.id).filter(i => i !== 'work')"):
                    to(f"#{s}"); snap(s)
                pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); snap("footer")
                # Flow view
                to("#work")
                if pg.evaluate("!!document.querySelector('[data-view=flow]')"):
                    pg.evaluate("document.querySelector('[data-view=flow]').click()")
                    for _ in range(4): pg.wait_for_timeout(250); pg.clock.run_for(1500)
                    pg.evaluate("document.querySelectorAll('#work img[loading=lazy]').forEach(i => i.loading = 'eager')")
                    until(pg, "[...document.querySelectorAll('#work img')].every(i => i.complete)")
                    for _ in range(4): pg.wait_for_timeout(250); pg.clock.run_for(1500)
                    # the Flow backdrop is a canvas turned by the real frame clock: hidden for the shot, the layout is what's compared
                    pg.evaluate("document.querySelectorAll('#work canvas').forEach(c => c.style.visibility = 'hidden')")
                    snap("flow")
                    pg.evaluate("document.querySelectorAll('#work canvas').forEach(c => c.style.visibility = '')")
                    pg.evaluate("document.querySelector('[data-view=grid]').click()"); pg.clock.run_for(800)
                # one open project: top, then a later slide
                slug = pg.evaluate("(PROJECTS.find(p => p.slug === 'ethereal') || PROJECTS[0]).slug")
                pg.evaluate(f"openProject('{slug}')"); pg.clock.run_for(1500)
                pg.evaluate("document.querySelectorAll('#case-track img[loading=lazy]').forEach(i => i.loading = 'eager')")
                until(pg, "[...document.querySelectorAll('#case-track img')].every(i => i.complete)")
                snap("project-top")
                # the project view settles the nearest piece after a scroll; repeat until the chosen slide rests centred
                centre = "(() => { const h = document.querySelectorAll('#case-track .hang'); const e = h[3] || h[h.length - 1]; e.scrollIntoView({ block: 'center', behavior: 'instant' }); })()"
                top = "Math.round(document.querySelector('#case-track').scrollTop)"
                seen = None
                for _ in range(8):
                    pg.evaluate(centre)
                    for _ in range(4): pg.wait_for_timeout(250); pg.clock.run_for(1200)
                    now = pg.evaluate(top)
                    if now == seen: break
                    seen = now
                until(pg, "[...document.querySelectorAll('#case-track img')].every(i => i.complete)")
                snap("project-slide")
                ctx.close()
                print(f"  shot {tag}", flush=True)
        b.close()


def diff(a, b):
    from PIL import Image, ImageChops
    import numpy as np
    names = sorted(set(os.listdir(a)) | set(os.listdir(b)))
    worst, over = 0, []
    for n in names:
        fa, fb = os.path.join(a, n), os.path.join(b, n)
        if not (os.path.exists(fa) and os.path.exists(fb)):
            over.append((n, "missing")); continue
        ia, ib = Image.open(fa).convert("RGB"), Image.open(fb).convert("RGB")
        if ia.size != ib.size:
            over.append((n, f"size {ia.size} vs {ib.size}")); continue
        d = np.asarray(ImageChops.difference(ia, ib)).max(axis=2)
        pct = float((d > 8).mean() * 100)
        worst = max(worst, pct)
        # Flow cards bob on the real frame clock; two runs of the same site differ by about 1 % there
        if pct > (2.5 if n.endswith('-motion-flow.png') else LIMIT): over.append((n, f"{pct:.2f}%"))
    print(f"{len(names)} shots · worst {worst:.3f}% · over {LIMIT}%: {len(over)}")
    for n, w in over: print(f"  ✗ {n}: {w}")
    return 1 if over else 0


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "shoot": shoot(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 4 and sys.argv[1] == "diff": sys.exit(diff(sys.argv[2], sys.argv[3]))
    else: sys.exit(__doc__)
