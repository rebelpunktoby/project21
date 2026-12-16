/* ------------------------------------------------------------------ *
 * 10d. LIVING BACKGROUND
 * setWeather(slug) tints the paper with that project's accent and
 * lights the glows in it and the next project's accent. The two .wx
 * layers alternate: the incoming one gets the colours and fades in
 * over the other (opacity only). The glows drift with scroll —
 * transform only, one write per frame. Reduced motion: no drift, no
 * crossfade (CSS turns the transition off).
 * ------------------------------------------------------------------ */
let weather = { set() {} };
let nameFrame = { mark() {} };
function initWeather() {
  const layers = $$("#weather .wx");
  if (layers.length < 2) return weather;
  let on = 0, slug = null;
  function set(s) {
    if (!s || s === slug) return;
    const i = PROJECTS.findIndex(x => x.slug === s); if (i < 0) return;
    slug = s;
    const next = PROJECTS[(i + 1) % PROJECTS.length];
    /* tint: the accent's hue at paper's lightness (lightened 60%, then 10% into paper). It lives on the incoming
       light layer, so the change crossfades on the compositor with the layer's opacity, not as a full-page repaint */
    const incoming = layers[1 - on];
    incoming.style.backgroundColor = `color-mix(in srgb, color-mix(in srgb, ${PROJECTS[i].accent} 40%, #fff) 10%, var(--paper))`;
    incoming.style.setProperty("--wx", PROJECTS[i].accent);
    incoming.style.setProperty("--wx2", next.accent);
    layers[on].classList.remove("is-on");
    incoming.classList.add("is-on");
    on = 1 - on;
  }
  if (!prefersReduced()) {
    /* bounded drift of the whole layer (one composited surface), so the
       light moves with the scroll without ever running off the page */
    let ticking = false;
    const drift = () => {
      ticking = false;
      const y = SY;
      const t = `translate3d(${(Math.sin(y * 0.0006) * 2.5).toFixed(2)}vw, ${(Math.sin(y * 0.0004 + 1) * 5 - 3).toFixed(2)}vh, 0)`;
      layers.forEach(l => { l.style.transform = t; });
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
    drift();
  }
  set(PROJECTS[0].slug);
  return { set };
}

