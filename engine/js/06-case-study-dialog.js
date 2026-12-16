/* ------------------------------------------------------------------ *
 * 8. CASE STUDY DIALOG
 * ------------------------------------------------------------------ */
const dialog = $("#project-dialog");
const dCat = $("#d-cat"), dTitle = $("#d-title"), dScope = $("#d-scope"),
      dDesc = $("#d-desc"), dBody = $("#d-body"), dBar = $("#d-bar-title"),
      dNext = $("#d-next"), dSheetTitle = $("#d-sheet-title");

/* the background's colour grade follows the work: monochrome projects sit on a quiet grey, colourful ones keep
   their colour (each project's average colourfulness, measured from its images by tools/score-rich.py) */
/* DIM_SAT: generated into the MANIFEST block at the top by tools/build.py */

function fillDialog(p) {
  dialog.style.setProperty("--accent", p.accent);
  dialog.style.setProperty("--dim-sat", DIM_SAT[p.slug] ?? 1);
  /* the enquiry from the end of a project names that project in its subject */
  const start = $("#d-start");
  if (start) start.href = `mailto:${SITE.email}?subject=` + encodeURIComponent(`${L.enquiry} — ${p.title}`);
  dCat.innerHTML = pair(L.categories[p.category]);
  dTitle.textContent = p.title;
  dBar.textContent = p.title;
  dScope.innerHTML = pair(p.scope);
  dDesc.innerHTML =
    `<div class="read-col" lang="en"><p>${esc(p.description.en)}</p></div>` +
    `<div class="read-col" lang="zh-Hant"><p>${esc(p.description.zh)}</p></div>`;
  dSheetTitle.textContent = p.title;
  caseSheet.set(false);    /* every project opens with the text put away */

  const list = visibleProjects();
  const next = list.length > 1 ? list[(list.indexOf(p) + 1) % list.length] : null;
  dNext.hidden = !next;
  $("#case-prev").disabled = $("#case-next").disabled = !next;
  if (next) {
    dNext.dataset.slug = next.slug;
    dNext.style.setProperty("--accent", next.accent);
    $(".next-name", dNext).textContent = next.title;
  }

  dBody.innerHTML = sequenceHTML(p);
  watchImages(dBody);
}

/* the address follows the open project, so a project can be copied and sent: its own page
   (/work/<slug>/) when the site has project pages, else #slug. replaceState keeps Back meaning
   "leave the site", not "step through every project looked at" */
const projectURL = p => SITE.pages ? new URL(`work/${p.slug}/`, ROOT).href : "#" + p.slug;
const onProjectAddress = () => PROJECTS.some(x => location.hash === "#" + x.slug || location.pathname.endsWith(`/work/${x.slug}/`));
function markAddress(p) {
  document.title = p ? `${p.title} — ${SITE.name}` : SITE.title;
  try {
    if (p) { const want = new URL(projectURL(p), location.href).href; if (want !== location.href) history.replaceState(null, "", want); }
    else if (onProjectAddress()) history.replaceState(null, "", location.pathname.includes("/work/") ? ROOT : location.pathname + location.search);
  } catch (_) {}
}
function showProject(p) {
  active = p;
  markAddress(p);
  fillDialog(p);
  caseDimSet(p);
  dBody.classList.toggle("wipe-x", PROJECTS.indexOf(p) % 2 === 1);
  document.body.classList.add("dialog-open");
  if (!dialog.open) dialog.showModal();
  /* land on the project's name, not on the first button in the bar */
  if (dTitle) { dTitle.setAttribute("tabindex", "-1"); try { dTitle.focus({ preventScroll: true }); } catch (_) {} }
  dialog.scrollTop = 0;
  const tr = $("#case-track"); if (tr) tr.scrollTop = 0;
  const gh = $("#case-ghost"); if (gh) gh.textContent = p.title;
  dialog.dispatchEvent(new Event("case:open"));
}

/* The clicked frame (index plate, or the hero) expands into the case
   study's opening image. Feature-detected; plain open elsewhere. */
function openProject(slug, trigger) {
  const p = PROJECTS.find(x => x.slug === slug);
  if (!p) return;
  if (trigger) lastTrigger = trigger;
  openedSlug = slug;

  const source = trigger && (trigger.closest(".plate")?.querySelector(".plate-frame")
                          || trigger.closest(".reel-tile"));
  if (!document.startViewTransition || prefersReduced() || !source || dialog.open) {
    showProject(p); return;
  }
  source.style.viewTransitionName = "plate";
  const vt = document.startViewTransition(() => {
    source.style.viewTransitionName = "";
    showProject(p);
    $(".seq--opening", dBody).style.viewTransitionName = "plate";
  });
  vt.finished.finally(() => {
    const o = $(".seq--opening", dBody); if (o) o.style.viewTransitionName = "";
    source.style.viewTransitionName = "";
  });
}

/* ------------------------------------------------------------------ *
 * CASE DIMENSION — opening a project steps inside its kaleidoscope.
 * Two layers made from the project's own cover: a far one, large and
 * slow, and a near one — a smaller inner ring turning the other way,
 * faster. Both follow the strip: they turn with the scroll, open up
 * (brighter, wider) in the gap between two panels and settle back when
 * a panel is centred, and carry the project's accent, strongest while a
 * panel is in focus. Drawn only when the strip moves — nothing runs
 * while you look. If a frame costs too much the near layer is dropped.
 * Off under reduced motion.
 * ------------------------------------------------------------------ */
const caseDim = { img: null, slug: null, raf: 0, centres: [], cost: 0, frames: 0, near: true, open: 0 };
/* wider screens: a left-hung piece after a right-hung one rises beside it, as far as the free
   space allows (never into the window or the image above it), so a project is shorter */
function caseInterleave() {
  const tr = $("#case-track"); if (!tr) return;
  const wide = false;   /* pieces are full slides now: nothing rises beside its neighbour */
  $$(".case-body > .hang--high", tr).forEach(h => {
    h.style.marginTop = "";
    const low = h.previousElementSibling;
    if (!wide || !low || !low.classList.contains("hang--low")) return;
    const lb = low.getBoundingClientRect(), pad = parseFloat(getComputedStyle(h).paddingTop) || 0;
    const hs = h.querySelector(":scope > .seq"), ls = low.querySelector(":scope > .seq");
    if (!hs || !ls) return;
    const hr = hs.getBoundingClientRect(), lr = ls.getBoundingClientRect();
    let free = innerHeight * .3;
    const xHit = (a, b) => a.left < b.right - 4 && a.right > b.left + 4;
    if (xHit(hr, lr)) free = Math.min(free, lb.bottom - lr.bottom - 40);
    const w = low.querySelector(".kwin-wrap");
    if (w) { const wr = w.getBoundingClientRect(); if (xHit(hr, wr)) free = Math.min(free, lb.bottom - wr.bottom - 28 - pad); }
    if (free <= 24) return;
    h.style.marginTop = (-free).toFixed(0) + "px";
    /* this piece's own window (bottom-right) must clear the piece above and its label */
    const hw = h.querySelector(".kwin-wrap");
    if (hw) {
      const wr = hw.getBoundingClientRect();
      const above = [lr, ...$$(":scope > .hang-n", low).map(l => l.getBoundingClientRect())].filter(r => xHit(wr, r));
      const clash = Math.max(0, ...above.map(r => r.bottom + 16 - wr.top));
      if (clash > 0) { const f = free - clash; h.style.marginTop = f > 24 ? (-f).toFixed(0) + "px" : ""; }
    }
  });
}
function caseDimMeasure() {
  const tr = $("#case-track"); if (!tr) return;
  const tb = tr.getBoundingClientRect(), base = tr.scrollTop - tb.top;
  caseDim.centres = $$(".case-head, .case-body > *, .case-foot", tr)
    .map(el => el.getBoundingClientRect()).filter(r => r.width > 0)
    .map(r => ({ c: base + r.top + r.height / 2, half: r.height / 2 }));
}
/* 0 while a panel sits in the middle of the view, 1 in the gap between two */
function caseDimOpenness(tr) {
  if (!caseDim.centres.length) return 0;
  const mid = tr.scrollTop + tr.clientHeight / 2;
  let best = Infinity, half = 1;
  for (const p of caseDim.centres) { const d = Math.abs(p.c - mid); if (d < best) { best = d; half = p.half; } }
  const k = Math.max(0, Math.min(1, best / Math.max(1, half)));
  return k * k * (3 - 2 * k);
}
/* the windows: the same kaleidoscope at full strength, in the gaps of the wall.
   Only windows on screen are drawn (three at most per frame); each starts at its own
   angle and turns with the strip. Still frames under reduced motion and on slow devices. */
const caseWinIO = "IntersectionObserver" in window ? new IntersectionObserver(es => {
  for (const e of es) { const w = (caseDim.wins || []).find(x => x.cv === e.target); if (w) w.on = e.isIntersecting; }
  caseDimSchedule();
}, { rootMargin: "80px" }) : null;
function caseWinCollect() {
  if (caseWinIO) caseWinIO.disconnect();
  caseDim.wins = $$(".kwin", dBody).map((cv, i) => ({ cv, i, on: !caseWinIO, done: false }));
  if (caseWinIO) caseDim.wins.forEach(w => caseWinIO.observe(w.cv));
}
function caseWinDraw(st, still) {
  let n = 0;
  for (const w of caseDim.wins || []) {
    if (still ? w.done : (!w.on || ++n > 3)) continue;
    kaleidoPaint(w.cv, 0, { scale: .6, img: caseDim.img, lens: false, p: .4 + (w.i % 3) * .14,
      rot: (still ? 0 : st * .0022 * (w.i % 2 ? -1 : 1)) + w.i * 1.3 });
    w.done = true;
  }
}
function caseDimDraw() {
  caseDim.raf = 0;
  if (!dialog.open || !caseDim.img || document.hidden) return;
  if (prefersReduced()) { caseWinDraw(0, true); return; }
  const t0 = performance.now();
  const tr = $("#case-track");
  const st = tr ? tr.scrollTop : dialog.scrollTop;
  const max = tr ? trackMax(tr) : Math.max(1, dialog.scrollHeight - dialog.clientHeight);
  const idx = PROJECTS.findIndex(x => x.slug === caseDim.slug);
  const open = tr ? caseDimOpenness(tr) : 0;
  const accent = dialog.style.getPropertyValue("--accent") || "#A8402F";
  const tint = (cv, alpha) => {
    const ctx = cv.getContext("2d");
    ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = alpha; ctx.fillStyle = accent;
    ctx.fillRect(0, 0, cv.clientWidth, cv.clientHeight);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  };
  const far = $("#case-dim"), near = $("#case-dim-near");
  kaleidoPaint(far, t0, { scale: .14, img: caseDim.img, lens: false, p: .3 + (st / max) * .45, rot: st * 0.0004 + idx * .4 });
  tint(far, .55 - open * .3);
  if (caseDim.near && near) {
    kaleidoPaint(near, t0, { scale: .2, img: caseDim.img, lens: false, p: .78 - (st / max) * .4, rot: -st * 0.0011 - idx * .7 });
    tint(near, .7 - open * .35);
    /* fade the ring out toward its rim, inside the canvas */
    const nx = near.getContext("2d"), nw = near.clientWidth, nh = near.clientHeight;
    const g = nx.createRadialGradient(nw / 2, nh / 2, nw * .2, nw / 2, nh / 2, nw * .5);
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
    nx.globalCompositeOperation = "destination-in"; nx.fillStyle = g; nx.fillRect(0, 0, nw, nh);
    nx.globalCompositeOperation = "source-over";
  }
  caseWinDraw(st, dialog.classList.contains("dim-lite"));
  if (Math.abs(open - caseDim.open) > .01) { caseDim.open = open; dialog.style.setProperty("--dim-open", open.toFixed(3)); }
  /* cost watch: a slow device keeps the far layer only */
  const dt = performance.now() - t0;
  if (++caseDim.frames > 3) caseDim.cost += (dt - caseDim.cost) * .2;       /* the first frames carry the image upload */
  /* and the real test: how far apart frames land while the strip is moving */
  const gap = t0 - (caseDim.last || 0); caseDim.last = t0;
  if (gap < 100) { caseDim.gap = caseDim.gap ? caseDim.gap + (gap - caseDim.gap) * .1 : gap; caseDim.run = (caseDim.run || 0) + 1; } else caseDim.run = 0;
  if (caseDim.near && ((caseDim.frames > 12 && caseDim.cost > 8) || (caseDim.run > 24 && caseDim.gap > 28))) {
    caseDim.near = false; if (near) near.classList.remove("is-on");
    dialog.classList.add("dim-lite");                       /* and the hue stops breathing */
  }
}
function caseDimSchedule() { if (!caseDim.raf) caseDim.raf = requestAnimationFrame(caseDimDraw); }
function caseDimSet(p) {
  const cv = $("#case-dim"), near = $("#case-dim-near");
  if (!cv) return;
  cv.classList.remove("is-on"); if (near) near.classList.remove("is-on");
  caseDim.slug = p.slug; caseDim.img = null;
  const img = new Image(); img.decoding = "async"; img.src = thumb(p.slug);
  (img.decode ? img.decode() : Promise.resolve()).then(() => {
    if (caseDim.slug !== p.slug) return;
    caseDim.img = img; caseDimMeasure(); caseWinCollect(); caseDimDraw();
    if (prefersReduced()) return;                             /* still windows only; no backdrop */
    cv.classList.add("is-on"); if (near && caseDim.near) near.classList.add("is-on");
  }, () => {});
}
/* laptop and up: scroll freely, and when you stop near a piece it eases into the middle of the screen */
(() => {
  const tr = $("#case-track"); if (!tr) return;
  let t = 0, settling = false, last = tr.scrollTop, dir = 0;
  const settle = () => {
    if (!dialog.open || !matchMedia("(min-width: 900px)").matches || prefersReduced()) return;
    const tb = tr.getBoundingClientRect(), mid = tb.top + tb.height / 2;
    const ds = $$(".case-body > .hang, .case-foot", tr).map(el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 - mid; });
    if (!ds.length) return;
    /* carry on to the next piece in the direction you were scrolling once you are a quarter of the way there */
    const ahead = ds.filter(d => dir > 0 ? d > 3 : d < -3).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    let best = ds.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a);
    if (dir && ahead !== undefined && Math.abs(ahead) < tb.height * .75) best = ahead;
    if (Math.abs(best) < 3 || Math.abs(best) > tb.height * .9) return;
    if (tr.scrollTop + best < 0 || tr.scrollTop + best > tr.scrollHeight - tr.clientHeight) return;
    settling = true; tr.scrollBy({ top: best, behavior: "smooth" });
    setTimeout(() => { settling = false; }, 700);
  };
  tr.addEventListener("scroll", () => {
    const s = tr.scrollTop; if (s !== last) dir = s > last ? 1 : -1; last = s;
    if (settling) return; clearTimeout(t); t = setTimeout(settle, 160);
  }, { passive: true });
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach(ev => tr.addEventListener(ev, () => { clearTimeout(t); }, { passive: true }));
})();
dialog.addEventListener("case:open", () => { caseInterleave(); caseDimMeasure(); setTimeout(() => { caseInterleave(); caseDimMeasure(); }, 700); });
addEventListener("resize", () => { if (dialog.open) { caseInterleave(); caseDimMeasure(); caseDimSchedule(); } });
document.addEventListener("visibilitychange", () => { if (!document.hidden && dialog.open) caseDimSchedule(); });
dialog.addEventListener("scroll", caseDimSchedule, { passive: true });

/* ------------------------------------------------------------------ *
 * ZOOM — tap a puzzle cell to see the whole image; ← → step through
 * the puzzle images, Esc or a tap closes and returns focus to the cell.
 * ------------------------------------------------------------------ */
(() => {
  const zoom = $("#case-zoom"); if (!zoom) return;
  const zi = $("img", zoom);
  let list = [], at = 0, opener = null;
  const show = k => {
    at = (k + list.length) % list.length;
    zi.src = list[at].dataset.zoom;
    zi.alt = list[at].querySelector("img").alt;
  };
  dBody.addEventListener("click", e => {
    const b = e.target.closest(".m-cell"); if (!b) return;
    list = $$(".m-cell", dBody); opener = b; show(list.indexOf(b));
    zoom.hidden = false; $(".case-zoom-close", zoom).focus();
  });
  const close = () => { if (zoom.hidden) return; zoom.hidden = true; zi.removeAttribute("src"); if (opener) opener.focus(); };
  zoom.addEventListener("click", e => {
    const nav = e.target.closest(".case-zoom-nav");
    if (nav) { show(at + (nav.classList.contains("next") ? 1 : -1)); return; }
    close();
  });
  dialog.addEventListener("cancel", e => { if (!zoom.hidden) { e.preventDefault(); close(); } });
  dialog.addEventListener("keydown", e => {
    if (zoom.hidden) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { show(at + (e.key === "ArrowRight" ? 1 : -1)); }
    else if (!["PageDown", "PageUp", "ArrowDown", "ArrowUp", " ", "Home", "End"].includes(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();      /* the strip behind stays put */
  }, true);
  dialog.addEventListener("close", () => { zoom.hidden = true; zi.removeAttribute("src"); });
})();

/* ------------------------------------------------------------------ *
 * THE CASE STRIP — a project reads downwards, one piece per slide; arrow,
 * page and space keys step through it. Trackpads and touch keep their
 * own sideways scroll. The head panel scrolls itself when it overflows.
 * ------------------------------------------------------------------ */
/* a project reads downwards on every screen, slide by slide */
const trackMax = tr => Math.max(1, tr.scrollHeight - tr.clientHeight);
(() => {
  const track = $("#case-track"); if (!track) return;
  track.addEventListener("scroll", caseDimSchedule, { passive: true });
  /* ghost title slides at a quarter of the strip's speed; progress rule fills */
  const ghost = $("#case-ghost"), prog = $("#case-progress"), toTop = $("#case-top");
  if (toTop) toTop.addEventListener("click", () => {
    track.scrollTo({ top: 0, behavior: prefersReduced() ? "auto" : "smooth" });
    try { dTitle.focus({ preventScroll: true }); } catch (_) {}
  });
  let tick = false;
  const layers = () => {
    tick = false;
    const max = trackMax(track), x = track.scrollTop;
    /* the name drifts sideways, slowly, as you read down */
    const k = .12;
    if (ghost && !prefersReduced()) ghost.style.transform = `translate3d(${(-x * k + innerWidth * .04).toFixed(1)}px,0,0)`;
    if (prog) prog.style.transform = `scaleX(${(x / max).toFixed(4)})`;
    if (toTop) toTop.classList.toggle("is-on", x > track.clientHeight * .5);
  };
  track.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(layers); } }, { passive: true });
  dialog.addEventListener("case:open", layers);
  dialog.addEventListener("keydown", e => {
    if (!dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "]" || (e.shiftKey && e.key === "ArrowRight")) { swapProject(1); e.preventDefault(); return; }
    if (e.key === "[" || (e.shiftKey && e.key === "ArrowLeft"))  { swapProject(-1); e.preventDefault(); return; }
    const smooth = prefersReduced() ? "auto" : "smooth";
    /* ↑ ↓, Page keys and Space go slide by slide */
    let dir = 0;
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey && tag !== "BUTTON")) dir = 1;
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey && tag !== "BUTTON")) dir = -1;
    else if (e.key === "Home") { track.scrollTo({ top: 0, behavior: smooth }); e.preventDefault(); return; }
    else if (e.key === "End") { track.scrollTo({ top: track.scrollHeight, behavior: smooth }); e.preventDefault(); return; }
    if (!dir) return;
    const tb = track.getBoundingClientRect(), mid = tb.top + tb.height / 2;
    const cs = $$(".case-body > .hang, .case-foot", track).map(el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    const next = dir > 0 ? cs.find(c => c > mid + 12) : cs.reverse().find(c => c < mid - 12);
    if (next === undefined) track.scrollTo({ top: dir > 0 ? track.scrollHeight : 0, behavior: smooth });
    else track.scrollBy({ top: next - mid, behavior: smooth });
    e.preventDefault();
  });
})();

/* ‹ Prev / Next › — swap the project in place: no close and reopen. The strip
   dips for a beat, comes back at its start with the new accent, ghost title
   and progress (showProject does the reset; the case bar stays where it is). */
function neighbourProject(dir) {
  const list = visibleProjects(), i = list.indexOf(active);
  if (list.length < 2 || i < 0) return null;
  return list[(i + dir + list.length) % list.length];
}
function swapProject(dir) {
  const p = neighbourProject(dir); if (!p) return;
  const track = $("#case-track");
  const go = () => { showProject(p); if (track) track.scrollTop = 0; };
  if (prefersReduced() || !track) { go(); return; }
  track.classList.add("is-swapping");
  requestAnimationFrame(() => { go(); requestAnimationFrame(() => track.classList.remove("is-swapping")); });
}
$("#case-prev").addEventListener("click", () => swapProject(-1));
$("#case-next").addEventListener("click", () => swapProject(1));
/* phone: a clear pull past the strip's last panel goes to the next project — once per touch, measured from the end */
(() => {
  const track = $("#case-track"); if (!track) return;
  let ts = null;
  const at = t => t.clientY;
  track.addEventListener("touchstart", e => { ts = { x: at(e.touches[0]), fired: false }; }, { passive: true });
  track.addEventListener("touchmove", e => {
    if (!ts || ts.fired) return;
    const x = at(e.touches[0]);
    /* "at the end" has some tolerance: snap and rubber-banding stop a little short */
    const atEnd = track.scrollTop >= trackMax(track) - 48;
    if (!atEnd) { ts.x = x; return; }
    if (ts.x - x > 90) { ts.fired = true; swapProject(1); }
  }, { passive: true });
  track.addEventListener("touchend", () => { ts = null; }, { passive: true });
  track.addEventListener("touchcancel", () => { ts = null; }, { passive: true });
})();

const closeProject = () => { if (dialog.open) dialog.close(); };

/* single cleanup path — also catches Escape */
dialog.addEventListener("close", () => {
  markAddress(null);
  document.body.classList.remove("dialog-open");
  $$(".case-dim").forEach(cd => cd.classList.remove("is-on"));
  caseDim.img = null; caseDim.slug = null;
  dBody.innerHTML = "";
  const slug = active && active.slug;
  active = null;
  /* back to the project just left, in whichever Work view is showing. Opened from the
     hero and never moved: the hero gets the focus back as before. */
  let target = lastTrigger;
  const fromHero = lastTrigger && !!lastTrigger.closest?.(".reel");   /* opened from the hero reel: focus goes back to that tile */
  if (slug && !(fromHero && slug === openedSlug)) {
    let el = null;
    if (fx.view === "flow" && fx.el) {
      const it = flowFocusSlug(slug, true); el = it && it.el;
      const r = fx.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) fx.el.scrollIntoView({ block: "center", behavior: "auto" });
    } else {
      el = $(`#project-index [data-slug="${slug}"]`);
      if (el) { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: "center", behavior: "auto" }); }
    }
    if (el) target = el;
  }
  if (target && document.contains(target)) { try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); } }
  lastTrigger = null; openedSlug = null;
});

$$(".js-close").forEach(b => b.addEventListener("click", closeProject));
dialog.addEventListener("click", e => { if (e.target === dialog) closeProject(); });
dNext.addEventListener("click", () => swapProject(1));

/* CASE TEXT — Read 閱讀 sits in the case bar beside Close, so it is in the
   same place wherever you are in the strip. It slides a text sheet over the
   images (right side on desktop, bottom on phone). Esc, Hide, or a tap on the
   images puts it away. */
const caseSheet = (() => {
  const btn = $("#case-info"), sheet = $("#case-sheet"), track = $("#case-track");
  if (!btn || !sheet) return { set() {} };
  const isOpen = () => !sheet.hidden;
  function set(open) {
    sheet.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    dialog.classList.toggle("sheet-open", open);
    if (open) {
      dialog.style.setProperty("--bar-h", $(".case-bar", dialog).offsetHeight + "px");
      sheet.scrollTop = 0;
    }
  }
  btn.addEventListener("click", () => set(!isOpen()));
  track.addEventListener("click", e => {
    if (isOpen() && !e.target.closest("button, a")) set(false);
  });
  dialog.addEventListener("cancel", e => {
    if (e.defaultPrevented) return;                      /* the zoom took this Esc */
    if (isOpen()) { e.preventDefault(); set(false); btn.focus(); }
  });
  return { set };
})();

