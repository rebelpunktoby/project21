/* ------------------------------------------------------------------ *
 * 10f. FLOW 流 — the second way to browse the work.
 * One project in focus, big; its neighbours peek at the sides, smaller
 * and dimmed, stacked at depth, over a full-strength kaleidoscope of the
 * project in front (hue drifting). Wheel, drag, ←/→, the side arrows or
 * a click on a neighbour move the row; a click on the focused plate
 * opens it. One rAF loop, only while on screen.
 * Phones, touch screens and reduced motion get the "lite" Flow: the same
 * row as a native scroll-snap strip, no canvas, no JS motion.
 * ------------------------------------------------------------------ */
const fx = { view: "grid", on: false, raf: 0, el: null, cv: null, items: [], q: 0, tq: 0, mouse: { x: 0, y: 0 }, front: null, io: null, lite: false, cw: 0 };
const fxLite = () => prefersReduced() || !matchMedia("(min-width: 760px) and (hover: hover)").matches;

function fxItem(p, cls = "") {
  const cov = sheet(p.slug).find(x => x.n === p.cover);
  return `<button class="plate fx-item ${cls}" type="button" data-slug="${p.slug}" style="--accent:${p.accent}" aria-label="${esc(L.openProject + ": " + p.title)}">
  <span class="plate-frame"><img src="${thumb(p.slug)}" width="${cov.w}" height="${cov.h}" alt="${esc(p.title)} — title plate" decoding="async" loading="lazy"></span>
  <span class="plate-foot"><span class="plate-name">${esc(p.title)}</span><span class="plate-scope">${pair(p.scope)}</span></span>
</button>`;
}
const fxCapHTML = () => `<div class="fx-cap">
  <button class="fx-arrow fx-arrow--prev" type="button" aria-label="Previous project 上一個項目"><i aria-hidden="true">‹</i></button>
  <span class="fx-cap-text" aria-live="polite"><span class="fx-cap-name"></span><span class="fx-cap-cat"></span><span class="fx-cap-n"></span></span>
  <button class="fx-arrow fx-arrow--next" type="button" aria-label="Next project 下一個項目"><i aria-hidden="true">›</i></button>
</div>`;

function fxRender() {
  const box = $("#fx"); if (!box) return;
  cancelAnimationFrame(fx.raf); fx.raf = 0;
  if (fx.io) { fx.io.disconnect(); fx.io = null; }
  if (fx.view !== "flow") { box.hidden = true; box.innerHTML = ""; fx.on = false; fx.el = null; return; }
  const list = visibleProjects();
  box.hidden = false;
  fx.lite = fxLite();
  fx.front = null;
  if (fx.lite) {
    box.innerHTML = `<div class="fx-flow fx-flow--lite"><div class="fx-snap" tabindex="0" aria-label="Projects 項目">${list.map(p => fxItem(p)).join("")}</div>${fxCapHTML()}</div>`;
  } else {
    box.innerHTML = `<div class="fx-flow"><div class="fx-stage"><canvas class="fx-canvas"></canvas>${list.map(p => fxItem(p)).join("")}</div>${fxCapHTML()}
      <p class="fx-hint">Scroll, drag or ← → <span lang="zh-Hant">滾動、拖曳或方向鍵</span></p></div>`;
  }
  fx.el = $(".fx-flow", box);
  fx.cv = $(".fx-canvas", box);
  fx.items = $$(".fx-item", box).map((el, i) => ({ el, i, slug: el.dataset.slug, p: list[i] }));
  fx.q = fx.tq = Math.max(0, Math.min(list.length - 1, fx.tq | 0));
  $(".fx-arrow--prev", box).addEventListener("click", () => flowStep(-1));
  $(".fx-arrow--next", box).addEventListener("click", () => flowStep(1));
  if (fx.lite) flowLiteSetup(); else flowSetup();
  if (!list.length) return;
  fx.io = new IntersectionObserver(([e]) => {
    fx.on = e.isIntersecting;
    if (fx.on && !fx.lite && !fx.raf) fx.raf = requestAnimationFrame(fxLoop);
  });
  fx.io.observe(fx.el);
  if (fx.lite) flowLiteSync(true); else flowFront(fx.items[fx.tq]);
}

/* the caption under the focused plate: name · category · 3 / 14 */
function flowFront(it) {
  if (!it || it.slug === fx.front) return;
  fx.front = it.slug;
  const cap = $(".fx-cap", fx.el); if (!cap) return;
  $(".fx-cap-name", cap).textContent = it.p.title;
  $(".fx-cap-cat", cap).innerHTML = pair(L.categories[it.p.category]);
  $(".fx-cap-n", cap).textContent = `${it.i + 1} / ${fx.items.length}`;
  fx.el.style.setProperty("--accent", it.p.accent);
  setKaleidoSource(it.slug); weather.set(it.slug); setThread(it.p.accent);
}

function flowSize() {
  const stage = fx.el && $(".fx-stage", fx.el); if (!stage) return;
  fx.cw = Math.min(stage.getBoundingClientRect().width * .44, 640);
  fx.el.style.setProperty("--cw", fx.cw.toFixed(0) + "px");
}
/* move the row by whole projects */
function flowStep(d) {
  const n = fx.items.length; if (!n) return;
  flowGo(Math.max(0, Math.min(n - 1, Math.round(fx.tq) + d)));
}
function flowGo(i, instant) {
  if (!fx.items.length || !fx.el) return;
  i = Math.max(0, Math.min(fx.items.length - 1, i));
  fx.tq = i;
  if (fx.lite) {
    const snap = $(".fx-snap", fx.el), el = fx.items[i].el;
    if (snap && el) snap.scrollTo({ left: el.offsetLeft - (snap.clientWidth - el.offsetWidth) / 2, behavior: instant || prefersReduced() ? "auto" : "smooth" });
  } else if (instant || prefersReduced()) {
    fx.q = i;
  }
}
/* which project is in focus — used when a case closes, so the row shows the project just left */
function flowFocusSlug(slug, instant) {
  const it = fx.items.find(x => x.slug === slug);
  if (it) flowGo(it.i, instant);
  return it;
}

/* ---- full Flow: pointer, wheel, keys */
function flowSetup() {
  const stage = $(".fx-stage", fx.el), n = fx.items.length;
  flowSize();

  /* click: the focused plate opens; a neighbour comes to the front */
  fx.items.forEach(it => it.el.addEventListener("click", e => {
    if (fx.dragged) { e.preventDefault(); return; }
    if (Math.abs(it.i - fx.tq) < .5) openProject(it.slug, it.el);
    else flowGo(it.i);
  }));

  /* drag: the row follows the pointer; release snaps to the nearest plate (a flick carries one further) */
  let drag = null;
  stage.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, q: fx.q, moved: 0, id: e.pointerId, t: performance.now(), vx: 0, lx: e.clientX };
    fx.dragged = false;
  });
  stage.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    fx.mouse.x = (e.clientX - r.left) / r.width - .5; fx.mouse.y = (e.clientY - r.top) / r.height - .5;
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    if (drag.moved > 6 && !fx.dragged) {
      fx.dragged = true; stage.classList.add("is-dragging");
      try { stage.setPointerCapture(drag.id); } catch (_) {}
    }
    if (!fx.dragged) return;
    const now = performance.now();
    drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.t); drag.lx = e.clientX; drag.t = now;
    fx.q = fx.tq = Math.max(-.4, Math.min(n - .6, drag.q - dx / (fx.cw * .74)));
  });
  const end = () => {
    if (!drag) return;
    if (fx.dragged) {
      let to = Math.round(fx.q);
      if (Math.abs(drag.vx) > .6) to = Math.round(fx.q + (drag.vx < 0 ? .5 : -.5));
      flowGo(to);
    }
    drag = null; stage.classList.remove("is-dragging"); setTimeout(() => fx.dragged = false, 0);
  };
  stage.addEventListener("click", e => { if (fx.dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  stage.addEventListener("dragstart", e => e.preventDefault());        /* the browser's own image drag would cancel the pointer */
  stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end); stage.addEventListener("lostpointercapture", end);

  /* wheel / trackpad: a notch moves one project; at either end the page scrolls on as usual */
  let acc = 0, lastStep = 0, accT = 0;
  stage.addEventListener("wheel", e => {
    const now = performance.now();
    if (now - accT > 220) acc = 0; accT = now;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    const dir = Math.sign(d), at = Math.round(fx.tq);
    if ((dir < 0 && at <= 0) || (dir > 0 && at >= n - 1)) return;      /* let the page take it */
    e.preventDefault();
    acc += d * k;
    if (Math.abs(acc) > 70 && now - lastStep > 300) { flowStep(dir); acc = 0; lastStep = now; }
  }, { passive: false });

  /* tabbing onto a plate brings it to the front, so the keyboard sees what it has */
  fx.items.forEach(it => it.el.addEventListener("focus", () => {
    if (it.el.matches(":focus-visible") && Math.abs(it.i - fx.tq) >= .5) flowGo(it.i);   /* keyboard only: a mouse press must not promote before its click lands */
  }));
}

/* ---- lite Flow: native snap strip; the caption follows the card nearest the middle */
function flowLiteSetup() {
  const snap = $(".fx-snap", fx.el);
  fx.items.forEach(it => it.el.addEventListener("click", () => openProject(it.slug, it.el)));
  let tick = false;
  snap.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; flowLiteSync(); }); } }, { passive: true });
  snap.addEventListener("keydown", e => {
    if (e.target !== snap) return;
    if (e.key === "ArrowRight") { flowStep(1); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { flowStep(-1); e.preventDefault(); }
  });
}
function flowLiteSync(initial) {
  const snap = $(".fx-snap", fx.el); if (!snap || !fx.items.length) return;
  if (initial) { flowGo(fx.tq, true); flowFront(fx.items[fx.tq]); return; }
  const mid = snap.scrollLeft + snap.clientWidth / 2;
  let best = null, bd = Infinity;
  for (const it of fx.items) { const d = Math.abs(it.el.offsetLeft + it.el.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = it; } }
  if (best) { fx.tq = best.i; flowFront(best); }
}

function fxLoop(t) {
  fx.raf = 0;
  if (!fx.on || fx.view !== "flow" || fx.lite) return;
  const n = fx.items.length, cw = fx.cw, spread = cw * .74;
  fx.q += (fx.tq - fx.q) * .13;
  if (Math.abs(fx.tq - fx.q) < .001) fx.q = fx.tq;
  let front = null, bd = Infinity;
  for (const it of fx.items) {
    const d = it.i - fx.q, ad = Math.abs(d), c = Math.min(ad, 3);
    if (ad > 2.7) { it.el.style.opacity = "0"; it.el.style.pointerEvents = "none"; it.el.style.visibility = "hidden"; continue; }
    it.el.style.visibility = "";
    const bob = Math.sin(t * .0007 + it.i * 1.9) * 5;
    const x = d * spread + fx.mouse.x * 14 * (1 - c * .25);
    const s = 1 - c * .14, op = ad < .5 ? 1 : Math.max(0, 1 - c * .42);      /* 1 → .58 → .16: the row falls away into the dark */
    const rz = Math.sin(t * .0004 + it.i) * .8 * Math.min(1, ad);
    it.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${bob.toFixed(1)}px), ${(-c * 160).toFixed(0)}px) rotateY(${(-d * 7).toFixed(1)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    it.el.style.opacity = op.toFixed(3);
    it.el.style.zIndex = String(100 - Math.round(ad * 10));
    it.el.style.pointerEvents = "auto";
    it.el.classList.toggle("is-front", ad < .5);
    if (ad < bd) { bd = ad; front = it; }
  }
  if (front) flowFront(front);
  const p = .5 + Math.sin(t * .00017) * .3;
  const more = kaleidoPaint(fx.cv, t, { scale: .5, p, lens: true, rot: t * .00009 + fx.q * .35 + SY * .0006 });
  if (!more && !kal.raf && !dim.raf) kal.prev = null;
  fx.raf = requestAnimationFrame(fxLoop);
}

function initViews() {
  const box = $("#views"); if (!box) return;
  const setView = v => {
    fx.view = v; document.body.dataset.view = v;
    $$("[data-view]", box).forEach(b => { const on = b.dataset.view === v; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on)); });
    fxRender();
    /* bring the whole row into view, controls just above it */
    if (v !== "grid" && fx.el) fx.el.scrollIntoView({ block: "end", behavior: prefersReduced() ? "auto" : "smooth" });
  };
  $$("[data-view]", box).forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  /* ← → while the row is on screen and nothing modal is open (registered once; the row is rebuilt often) */
  document.addEventListener("keydown", e => {
    if (fx.view !== "flow" || !fx.el || !fx.on || dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName; if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (fx.lite && e.target.closest(".fx-snap") !== null) return;        /* the strip handles its own keys */
    if (e.key === "ArrowRight") { flowStep(1); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { flowStep(-1); e.preventDefault(); }
  });
  /* resize: plates follow the stage; full ↔ lite follows the screen, rebuilt only when the kind changes */
  let rt = 0;
  addEventListener("resize", () => {
    if (fx.view !== "flow" || !fx.el) return;
    if (fx.lite) flowGo(fx.tq, true); else flowSize();
    clearTimeout(rt); rt = setTimeout(() => { if (fx.view === "flow" && fx.lite !== fxLite()) fxRender(); }, 200);
  });
  box.hidden = false;
  document.body.dataset.view = "grid";
}

