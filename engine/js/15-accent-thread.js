/* ------------------------------------------------------------------ *
 * 10b. ACCENT THREAD — the header rule borrows the accent of the
 * project nearest the middle of the viewport; nothing else does.
 * ------------------------------------------------------------------ */
const root = document.documentElement;
let threadIO = null;
function setThread(colour) {
  if (colour) root.style.setProperty("--thread", colour);
  else root.style.removeProperty("--thread");
}
function observeThread(scope) {
  /* also runs under reduced motion: the thread and tint then change without transition */
  if (!("IntersectionObserver" in window)) return;
  if (!threadIO) {
    threadIO = new IntersectionObserver(entries => {
      const hit = entries.filter(e => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (hit) { setThread(hit.target.style.getPropertyValue("--accent")); setKaleidoSource(hit.target.dataset.slug); weather.set(hit.target.dataset.slug); }
    }, { rootMargin: "-40% 0px -40% 0px", threshold: 0 });
  } else {
    threadIO.disconnect();
  }
  $$(".plate", scope).forEach(el => threadIO.observe(el));
}

