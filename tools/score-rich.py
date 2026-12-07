#!/usr/bin/env python3
"""Pick the colourful, information-dense pieces of each project.

Scores every projects/<slug>/NN.webp for colour (Hasler–Süsstrunk colourfulness)
and detail (share of strong edges), and prints the RICH and DIM_SAT tables to paste over the ones
in site.js. Rich pieces stand alone at full slide size inside the project view.

    pip install pillow numpy
    python3 tools/score-rich.py
"""
import os, numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..", "projects")
out, sat = {}, {}
for slug in sorted(os.listdir(ROOT)):
    d = os.path.join(ROOT, slug)
    if not os.path.isdir(d):
        continue
    rows = []
    for f in sorted(os.listdir(d)):
        if not (f.endswith(".webp") and f[:2].isdigit()):
            continue
        im = Image.open(os.path.join(d, f)).convert("RGB"); im.thumbnail((400, 400))
        a = np.asarray(im).astype(float)
        rg = a[..., 0] - a[..., 1]; yb = .5 * (a[..., 0] + a[..., 1]) - a[..., 2]
        colour = np.hypot(rg.std(), yb.std()) + .3 * np.hypot(rg.mean(), yb.mean())
        edges = np.asarray(im.convert("L").filter(ImageFilter.FIND_EDGES)).astype(float)
        detail = (edges > 40).mean() * 100
        rows.append((colour / 42 + detail / 10, int(f[:2]), colour, detail))
    avg = sum(r[2] for r in rows) / len(rows)
    sat[slug] = round(min(1.12, max(.55, .5 + avg / 70)), 2)
    rows.sort(reverse=True)
    picked = [n for _, n, c, t in rows if (c >= 42 and t >= 7) or t >= 13][: max(1, round(len(rows) * .45))]
    if picked:
        out[slug] = sorted(picked)

print("const RICH = {")
print(",\n".join(f'  "{s}": [{", ".join(map(str, v))}]' for s, v in out.items()))
print("};")
print("const DIM_SAT = {" + ", ".join(f'"{s}": {v}' for s, v in sat.items()) + "};")
