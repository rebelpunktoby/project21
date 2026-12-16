/* ------------------------------------------------------------------ *
 * 10e. DIMENSIONS — while Work is on screen, the plate nearest the
 * middle of the viewport is in focus: it drives the background
 * kaleidoscope, the thread and the tint; the other plates step back.
 * Leaving Work, the background fades and the band takes the same
 * source, so one dimension opens up fully. Off under reduced motion.
 * ------------------------------------------------------------------ */
function initDimensions() {
  const work = $("#work"), cv = $("#dim-canvas"), wx = $("#weather");
  if (!work || !cv || prefersReduced()) return;
  let ticking = false, focused = null;
  const update = () => {
    ticking = false;
    const top = geo.top(work) - SY, bottom = top + geo.height(work);     /* cached: no layout read per frame */
    const inWork = fx.view === "grid" && top < innerHeight * .6 && bottom > innerHeight * .4;
    if (inWork !== dim.visible) {
      dim.visible = inWork;
      cv.classList.toggle("is-on", inWork);
      wx.classList.toggle("in-work", inWork);
      grid.classList.toggle("has-focus", inWork);
      if (!inWork && focused) { $$(".plate.is-focus", grid).forEach(el => el.classList.remove("is-focus")); focused = null; }
    }
    if (!inWork) return;
    /* the row nearest the viewport middle is in focus (one plate per row on phones);
       the first plate of that row is the dimension's source */
    const mid = innerHeight / 2, plates = $$(".plate", grid);
    let best = null, bd = Infinity;
    const dist = plates.map(el => { const b = el.getBoundingClientRect(); return Math.abs((b.top + b.bottom) / 2 - mid); });
    dist.forEach((d, i) => { if (d < bd) { bd = d; best = plates[i]; } });
    if (best && best !== focused) {
      focused = best;
      plates.forEach((el, i) => el.classList.toggle("is-focus", dist[i] - bd < 24));
      setKaleidoSource(best.dataset.slug);
      weather.set(best.dataset.slug);
      setThread(best.style.getPropertyValue("--accent"));
    }
    dimSchedule();
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
  /* a filter re-render replaces the plates: re-evaluate */
  new MutationObserver(() => { focused = null; update(); }).observe(grid, { childList: true });
}

