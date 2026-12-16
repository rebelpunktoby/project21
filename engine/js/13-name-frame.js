/* ------------------------------------------------------------------ *
 * 10g. NAME FRAME — the project names run clockwise round the hero.
 * One straight lane per edge (desktop: an outer ring and a fainter inner
 * one running the other way; phone: the top and bottom edges only).
 * Each lane is turned to face outward and its strip of names slides
 * forward by CSS transform, so the motion runs on the compositor with no
 * per-frame layout. Paused off screen and in a hidden tab; still under
 * reduced motion. Decorative (aria-hidden).
 * ------------------------------------------------------------------ */
function initNameFrame() {
  const box = $("#name-frame"), hero = box && box.parentElement;
  if (!box) return nameFrame;
  const still = prefersReduced();
  const LAP_S = 75, PHONE_PX_PER_S = 15;                    /* desktop: about one lap in 75 s; phone: slower drift */
  const CAP = 11;
  let current = null;

  const seq = () => PROJECTS.map(p =>
    `<span class="nf-name" data-slug="${p.slug}">${esc(p.title)}</span><span class="nf-sep"> · </span>`).join("");

  /* one sequence's width, measured once per build */
  function seqWidth() {
    const t = document.createElement("div");
    t.className = "nf-track"; t.style.cssText = "position:absolute;visibility:hidden;animation:none";
    t.innerHTML = seq(); box.appendChild(t);
    const wd = t.getBoundingClientRect().width; t.remove(); return wd;
  }

  /* a lane: placed at (x, y), turned by deg, len long; its track holds two equal halves and slides one half */
  function lane(x, y, deg, len, cyc, pxPerS, inner) {
    const k = Math.max(1, Math.ceil(len / cyc));           /* sequences per half: a half always covers the lane */
    const half = seq().repeat(k);
    const dur = (k * cyc / pxPerS).toFixed(1);
    return `<div class="nf-lane${inner ? " is-in" : ""}" style="width:${Math.round(len)}px;transform:translate(${Math.round(x)}px,${Math.round(y)}px) rotate(${deg}deg)">`
      + `<div class="nf-track" style="--dur:${dur}s">${half}${half}</div></div>`;
  }
  /* four lanes round a rectangle whose glyph tops sit o px in from the hero's edges */
  function ring(w, h, o, cyc, pxPerS, inner) {
    const lw = w - 2 * (o + CAP), lh = h - 2 * (o + CAP);
    return lane(o + CAP, o, 0, lw, cyc, pxPerS, inner)                 /* top: travels right   */
      + lane(w - o, o + CAP, 90, lh, cyc, pxPerS, inner)               /* right: travels down  */
      + lane(w - o - CAP, h - o, 180, lw, cyc, pxPerS, inner)          /* bottom: travels left */
      + lane(o, h - o - CAP, 270, lh, cyc, pxPerS, inner);             /* left: travels up     */
  }

  function build() {
    const w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    const cyc = seqWidth(); if (!cyc) return;
    const phone = w <= 620, ins = phone ? 7 : 14;
    let out = "";
    if (!phone) {
      const pxPerS = 2 * (w + h) / LAP_S;
      out = ring(w, h, ins, cyc, pxPerS, false);
      const g = CAP + 5;
      const cs = getComputedStyle(hero), room = Math.min(parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight), parseFloat(cs.paddingTop));
      if (room >= ins + g + CAP + 4 && w - 2 * (ins + g) > 200 && h - 2 * (ins + g) > 200)
        out += ring(w, h, ins + g, cyc, pxPerS / 1.35, true);
    } else {
      /* two upright lines: the top drifts right, the bottom drifts left */
      out = lane(ins, ins, 0, w - 2 * ins, cyc, PHONE_PX_PER_S, false)
        + `<div class="nf-lane is-in-phone" style="width:${Math.round(w - 2 * ins)}px;transform:translate(${ins}px,${Math.round(h - ins - CAP)}px)">`
        + `<div class="nf-track" style="--dur:${(Math.ceil((w - 2 * ins) / cyc) * cyc / PHONE_PX_PER_S).toFixed(1)}s;animation-direction:reverse">${seq().repeat(Math.ceil((w - 2 * ins) / cyc)).repeat(2)}</div></div>`;
    }
    box.innerHTML = out;
    if (current) mark(current);
  }

  function mark(slug) {
    current = slug;
    const p = PROJECTS.find(x => x.slug === slug);
    if (p) box.style.setProperty("--nf-accent", p.accent);
    $$(".nf-name.is-mark", box).forEach(el => el.classList.remove("is-mark"));
    $$(`.nf-name[data-slug="${slug}"]`, box).forEach(el => el.classList.add("is-mark"));
  }

  build();
  let rt = 0, lastW = hero.clientWidth, lastH = hero.clientHeight;
  new ResizeObserver(() => {
    const w = hero.clientWidth, h = hero.clientHeight;
    if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
    lastW = w; lastH = h; clearTimeout(rt); rt = setTimeout(build, 150);
  }).observe(hero);
  if (!still) {
    let onScreen = true;
    const sync = () => box.classList.toggle("is-paused", !(onScreen && !document.hidden));
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(hero);
    document.addEventListener("visibilitychange", sync);
  }
  return { mark };
}

