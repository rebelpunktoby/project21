/* ------------------------------------------------------------------ *
 * 10a. HERO REEL — the work in moving rows (see initHero below).
 * ------------------------------------------------------------------ */

/* The hero reel: three rows of the work sliding past in opposite directions (two on a phone).
   Row a is the covers, rows b and c each project's strongest pieces, all in small reel/ copies (~17KB);
   each set appears twice so the loop never shows a seam. Hovering or focusing a row holds it; a tile opens
   its project and lights its name in the frame. Reduced motion: still rows you can scroll by hand. */
/* REEL: generated into the MANIFEST block at the top by tools/build.py */
function initHero() {
  const reel = $("#reel"); if (!reel) return;
  const order = { a: PROJECTS.map(p => p.slug), b: null, c: null };
  /* the lower rows run in their own order, so the same project never stacks in a column */
  const shift = (arr, k) => arr.slice(k).concat(arr.slice(0, k));
  order.b = shift(order.a, 5).reverse(); order.c = shift(order.a, 9);
  const tile = (slug, set, dup) => {
    const p = PROJECTS.find(x => x.slug === slug), r = REEL[slug] && REEL[slug][set]; if (!p || !r) return "";
    return `<button class="reel-tile" type="button" data-slug="${slug}" style="--accent:${p.accent};--w:${r[0]};--h:${r[1]}"`
      + (dup ? ` tabindex="-1" aria-hidden="true"` : ` aria-label="${esc(L.openProject + ": " + p.title)}"`) + `>`
      + `<img src="${ROOT}reel/${slug}-${set}.webp" width="${r[0]}" height="${r[1]}" alt="" loading="lazy" decoding="async"></button>`;
  };
  $$(".reel-row", reel).forEach((row, k) => {
    const set = row.dataset.set, list = order[set].filter(s => REEL[s]);
    /* a small site repeats its pieces until a row is long enough to cross a wide screen */
    const reps = Math.max(1, Math.ceil(8 / Math.max(1, list.length)));
    const run = dupFrom => Array.from({ length: reps }, (_, i) => list.map(s => tile(s, set, i >= dupFrom)).join("")).join("");
    const once = run(1), twice = run(0);
    row.innerHTML = `<div class="reel-track" style="--n:${list.length * reps}">${once}${twice}</div>`;
    row.classList.add(k % 2 ? "is-rtl" : "is-ltr");
  });
  /* the tiles that open on screen load at once and are decoded before the rows start to run,
     so the reel never slides in half-empty; each row fades up in turn (at most 1.6 s of waiting) */
  /* only the tiles that actually open on screen: rows that are shown, and only as many tiles as cross
     the screen's width; the top row asks first, the rest of the reel loads lazily behind them */
  const first = [];
  /* on a project page the project view opens over the hero: the reel stays lazy and gives way to it */
  const covered = !!document.documentElement.dataset.open;
  $$(".reel-row", reel).filter(row => !covered && row.offsetHeight > 0).forEach((row, k) => {
    const h = row.offsetHeight || 140; let wsum = 0;
    for (const t of $$(".reel-tile:not([aria-hidden])", row)) {
      if (wsum > innerWidth * 1.05) break;
      const i = t.querySelector("img"); if (!i) continue;
      wsum += (+i.getAttribute("width") || 300) * h / (+i.getAttribute("height") || 440);
      i.loading = "eager"; i.fetchPriority = k === 0 ? "high" : "auto"; first.push(i);
    }
  });
  if (!prefersReduced() && !covered) {
    reel.classList.add("is-waiting");
    const go = () => reel.classList.remove("is-waiting");
    Promise.race([
      Promise.all(first.map(i => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}))),
      new Promise(r => setTimeout(r, 1600))
    ]).then(() => requestAnimationFrame(go));
  }
  const hero = reel.closest(".hero");
  let fillT = 0, filled = "";
  /* the outlined line takes the piece's artwork: fade out, swap the picture, fade back in */
  const pour = slug => {
    if (!hero || slug === filled) return;
    filled = slug; clearTimeout(fillT);
    const go = () => { hero.style.setProperty("--hfill", `url("${ROOT}reel/${slug}-a.webp")`); hero.classList.add("is-filled"); };
    if (hero.classList.contains("is-filled") && !prefersReduced()) { hero.classList.remove("is-filled"); fillT = setTimeout(go, 380); }
    else go();
  };
  const light = (slug, fill = true) => { weather.set(slug); nameFrame.mark(slug); if (fill) pour(slug); };
  reel.addEventListener("click", e => { const t = e.target.closest(".reel-tile"); if (t) openProject(t.dataset.slug, t); });
  /* only a real move of the pointer lights a project, and only after it rests on a tile for a moment:
     tiles sliding under a still cursor must not repaint the page's colour again and again */
  let lit = "", dwell = 0, px = -1, py = -1;
  reel.addEventListener("pointermove", e => {
    if (e.clientX === px && e.clientY === py) return;          /* Chrome's synthetic moves as tiles slide under a still pointer */
    px = e.clientX; py = e.clientY;
    const t = e.target.closest(".reel-tile"); if (!t || t.dataset.slug === lit) return;
    clearTimeout(dwell);
    dwell = setTimeout(() => { lit = t.dataset.slug; light(lit); }, 220);
  }, { passive: true });
  reel.addEventListener("pointerleave", () => clearTimeout(dwell));
  reel.addEventListener("focusin", e => { const t = e.target.closest(".reel-tile"); if (t && t.dataset.slug !== lit) { lit = t.dataset.slug; light(lit); } });
  light(PROJECTS[0].slug, false);
  /* touch screens have no resting pointer: the line cycles through the work on its own, slowly,
     only while the hero is on screen and the tab is visible; never under reduced motion */
  let onScreen = true, cyc = 0, ci = 0;
  const cycle = () => {
    clearInterval(cyc);
    if (!onScreen || document.hidden || prefersReduced() || matchMedia("(hover: hover)").matches) return;
    cyc = setInterval(() => { ci = (ci + 1) % PROJECTS.length; lit = PROJECTS[ci].slug; light(lit); }, 4200);
  };
  document.addEventListener("visibilitychange", cycle);
  /* rows stop drawing while the hero is off screen */
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; reel.classList.toggle("is-off", !onScreen); cycle(); }).observe(reel);
  else cycle();
}

/* cursor cue: on fine pointers the "Open" label follows the cursor inside
   the frame (CSS positions it from --cx/--cy; this only writes them). */
function initCursorCue(scope) {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  $$(".plate-frame", scope).forEach(frame => {
    frame.addEventListener("pointermove", e => {
      const r = frame.getBoundingClientRect();
      frame.style.setProperty("--cx", (e.clientX - r.left) + "px");
      frame.style.setProperty("--cy", (e.clientY - r.top) + "px");
    }, { passive: true });
  });
}

/* plate peek: on hover, an image from inside the project fades over the
   title plate. Loaded on first hover only; fine pointers only. */
function initPeek(scope) {
  if (prefersReduced() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  $$(".plate", scope).forEach(el => {
    el.addEventListener("pointerenter", () => {
      setKaleidoSource(el.dataset.slug);
      if (el.dataset.peeked) return;
      el.dataset.peeked = "1";
      const p = PROJECTS.find(x => x.slug === el.dataset.slug);
      const skip = [p.cover, +el.dataset.show], n = [1, 2, 3].find(k => !skip.includes(k));
      const img = new Image();
      img.className = "plate-peek"; img.alt = ""; img.decoding = "async";
      img.src = src(p.slug, n);
      $(".plate-frame", el).insertBefore(img, $(".plate-cue", el));
      img.decode().then(() => img.classList.add("is-ready"), () => img.remove());
    });
  });
}

