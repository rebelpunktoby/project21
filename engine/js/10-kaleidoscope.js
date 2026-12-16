/* ------------------------------------------------------------------ *
 * 10c. KALEIDOSCOPE — eight mirrored wedges of one cover plate.
 * Source: the last project hovered or scrolled past (KOKOA to start),
 * taken from the index thumbnail already in cache. Draws only while
 * the band is on screen, and only on scroll; crossfades on a source
 * change. Reduced motion gets one still frame.
 * ------------------------------------------------------------------ */
const kal = { slug: PROJECTS[0].slug, img: null, prev: null, fadeT0: 0, visible: false, raf: 0, progress: 0 };
const KAL_N = 8, KAL_FADE = 700;

/* rotation is a function of scroll position, shared by the background
   and the band, so the band continues the turn the background began */
const kalRot = () => SY * 0.0005;

/* paint one kaleidoscope. scale: canvas pixels per CSS pixel (the
   background uses ¼, which also softens it). lens: dark radial fall-off
   (the band). Returns true while a source crossfade is still running. */
/* each canvas's size, measured when it changes rather than on every frame it draws */
const cvSizes = new WeakMap();
const cvRO = "ResizeObserver" in window ? new ResizeObserver(es => es.forEach(e => {
  const b = e.contentBoxSize && e.contentBoxSize[0];
  cvSizes.set(e.target, b ? [Math.round(b.inlineSize), Math.round(b.blockSize)] : [e.target.clientWidth, e.target.clientHeight]);
})) : null;
function cvSize(cv) {
  let s = cvSizes.get(cv);
  if (!s) { s = [cv.clientWidth, cv.clientHeight]; cvSizes.set(cv, s); cvRO && cvRO.observe(cv); }
  return s;
}
function kaleidoPaint(cv, now, { scale, p, lens, img: only, rot: rotOverride }) {
  if (!cv || !(only || kal.img)) return false;
  const ctx = cv.getContext("2d");
  const [w, h] = cvSize(cv);
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const R = Math.hypot(w / 2, h / 2) + 2;
  const a = (Math.PI * 2) / KAL_N;
  const rot = rotOverride ?? kalRot();
  const fade = !only && kal.prev ? Math.min(1, (now - kal.fadeT0) / KAL_FADE) : 1;

  const wedges = (img, alpha) => {
    /* the plate sits mid-wedge, logo over the wedge's centre line, and
       slides outward along the wedge as the band crosses the viewport */
    const S = R * 1.15, Sh = S * img.naturalHeight / img.naturalWidth;
    const cx = R * (.38 + p * .34), cy = (p - .5) * Sh * .12;
    const eps = .012;                                          /* overlap: no hairline seams */
    ctx.globalAlpha = alpha;
    for (let i = 0; i < KAL_N; i++) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rot);
      if (i % 2) { ctx.rotate((i + 1) * a); ctx.scale(1, -1); } else { ctx.rotate(i * a); }
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -eps, a + eps); ctx.closePath(); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate(a / 2);
      ctx.drawImage(img, -S * .5, -Sh * .5, S, Sh);
      ctx.restore();
    }
  };
  if (only) wedges(only, 1);
  else { if (kal.prev && fade < 1) wedges(kal.prev, 1); wedges(kal.img, fade); }
  ctx.globalAlpha = 1;
  if (lens) {
    /* soft fall-off into the dark band at the edges */
    const g = ctx.createRadialGradient(w / 2, h / 2, R * .42, w / 2, h / 2, R * .98);
    g.addColorStop(0, "rgba(27,27,23,0)"); g.addColorStop(1, "rgba(27,27,23,.96)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  return fade < 1;
}

/* the band */
function kaleidoDraw(now) {
  const more = kaleidoPaint($("#kaleido-canvas"), now, { scale: Math.min(devicePixelRatio || 1, 2), p: kal.progress, lens: true });
  if (more) kal.raf = requestAnimationFrame(kaleidoDraw);
  else { kal.raf = 0; dimSettle(); }
}

/* the background — the focused project's dimension behind Work */
const dim = { visible: false, raf: 0 };
function dimDraw(now) {
  const p = .5 + Math.sin(SY * 0.0004) * .3;          /* the sampled region breathes with scroll */
  const more = kaleidoPaint($("#dim-canvas"), now, { scale: .25, p, lens: false });
  if (more) dim.raf = requestAnimationFrame(dimDraw);
  else { dim.raf = 0; dimSettle(); }
}
function dimSchedule() {
  if (!dim.visible || dim.raf) return;
  dim.raf = requestAnimationFrame(t => { dim.raf = 0; dimDraw(t); });
}
/* a crossfade is finished once neither canvas needs the old image */
function dimSettle() { if (!kal.raf && !dim.raf) kal.prev = null; }

function kaleidoSchedule() {
  if (!kal.visible || kal.raf) return;
  kal.raf = requestAnimationFrame(t => { kal.raf = 0; kaleidoDraw(t); });
}

function setKaleidoSource(slug) {
  if (slug === kal.slug) return;
  kal.slug = slug;
  const img = new Image();
  img.decoding = "async";
  /* the inside image if the hover peek already loaded it, else the index thumb — both cached */
  const peek = document.querySelector(`.plate[data-slug="${slug}"] .plate-peek.is-ready`);
  img.src = peek ? peek.src : thumb(slug);
  (img.decode ? img.decode() : Promise.resolve()).then(() => {
    if (kal.slug !== slug) return;
    if (kal.img && (kal.visible || dim.visible || fx.on) && !prefersReduced()) { kal.prev = kal.img; kal.fadeT0 = performance.now(); }
    kal.img = img;
    if (kal.visible) { cancelAnimationFrame(kal.raf); kal.raf = 0; kaleidoSchedule(); }
    if (dim.visible) { cancelAnimationFrame(dim.raf); dim.raf = 0; dimSchedule(); }
  }, () => {});
}

function initKaleido() {
  const band = $("#kaleido"); if (!band) return;
  const first = new Image();
  first.src = thumb(kal.slug);
  const ready = first.decode ? first.decode() : Promise.resolve();
  const update = () => {
    const r = band.getBoundingClientRect();
    kal.progress = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    /* the band's own position decides; the observer below only gates work while it's off screen */
    kal.visible = r.bottom > -innerHeight * .1 && r.top < innerHeight * 1.1;
    kaleidoSchedule();
  };
  ready.then(() => {
    kal.img = first;
    if (prefersReduced() || !("IntersectionObserver" in window)) {
      kal.visible = true; kal.progress = .5; kaleidoDraw(performance.now()); kal.visible = !prefersReduced();
      return;
    }
    new IntersectionObserver(([e]) => {
      kal.visible = e.isIntersecting;
      if (kal.visible) {
        update();
        /* first paint synchronously, so the band is never blank on entry */
        if (kal.raf) { cancelAnimationFrame(kal.raf); kal.raf = 0; }
        kaleidoDraw(performance.now());
      }
    }, { rootMargin: "10% 0px" }).observe(band);
    let tick = 0;
    const onScroll = () => { if (!kal.visible || tick) return; tick = requestAnimationFrame(() => { tick = 0; update(); }); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", update, { passive: true });
    update();
  }, () => {});
}

