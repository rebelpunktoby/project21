/* ------------------------------------------------------------------ *
 * 6. PROJECT INDEX
 * ------------------------------------------------------------------ */
const grid  = $("#project-index");
const empty = $("#index-empty");

const visibleProjects = () => PROJECTS.filter(p => filter === "all" || p.category === filter);

/* PLATE_ZOOM (content block): how far a sparse cover can zoom in on its label, and where its artwork sits. */
const zoomVars = slug => { const z = PLATE_ZOOM[slug]; return z ? `;--z:${z[0]};--zo:${z[1]}` : ""; };
/* Work reads in chapters: each category opens with its richest piece large, carries its own ground
   (tint + grain, held still while you are inside it) and a sticky label; a short 萬花筒 band, turned by
   the scroll, hands over to the next chapter. A filter shows one chapter alone. */
/* CHAPTER comes from content/chapters.json (content block). */
/* The grid opens on each project's fullest piece at its own shape (upright or wide), with the title plate
   pinned to it like a specimen label, so a phone shows the work itself, not a name on an empty field. */
/* SHOW: generated into the MANIFEST block at the top by tools/build.py */
const isLand = slug => { const s = SHOW[slug]; return !s || s[1] > s[2]; };
function plateHTML(p, eager, lead, place) {
  const label = `${L.openProject}: ${p.title}`;
  const s = SHOW[p.slug], land = lead || isLand(p.slug);
  const load = `loading="${eager ? "eager" : "lazy"}" decoding="async"`;
  const img = lead
    ? `<img class="plate-img" src="${ROOT}lead/${p.slug}-1600.webp" srcset="${ROOT}lead/${p.slug}-800.webp 800w, ${ROOT}lead/${p.slug}-1600.webp 1600w" sizes="(min-width: 1000px) 64vw, 100vw" width="1600" height="1000" alt="${esc(p.title)} — the range in use, ${L.workAlt}" ${load}>`
    : `<img class="plate-img" src="${ROOT}show/${p.slug}-900.webp" srcset="${ROOT}show/${p.slug}-900.webp 900w, ${ROOT}show/${p.slug}-1200.webp 1200w" sizes="${land ? "(min-width: 1000px) 56vw" : "(min-width: 1000px) 40vw"}, (min-width: 621px) ${land ? "92vw" : "46vw"}, 100vw" width="${s[1]}" height="${s[2]}" alt="${esc(p.title)} — ${L.workAlt}" ${load}>`;
  const ar = lead ? "16 / 10" : `${s[1]} / ${s[2]}`;
  const pl = place ? `;--gc:${place.gc};--mt:${place.mt}` : "";
  return `<button class="plate rise ${land ? "plate--land" : "plate--port"}${lead ? " plate--lead" : ""}${place && place.right ? " is-right" : ""}" type="button" data-slug="${p.slug}" data-show="${lead ? 0 : s[0]}" style="--accent:${p.accent};--ar:${ar}${pl}" aria-label="${esc(label)}">
  <span class="plate-frame">
    ${img}
    <span class="plate-tag" style="${zoomVars(p.slug).slice(1)}"><img src="${ROOT}tags/${p.slug}.webp" width="400" height="300" alt="" loading="lazy" decoding="async"></span>
    <span class="plate-cue" aria-hidden="true">Open <span lang="zh-Hant">開啟</span></span>
  </span>
  <span class="plate-foot"><span class="plate-name">${esc(p.title)}</span><span class="plate-scope">${pair(p.scope)}</span></span>
</button>`;
}
/* desktop placement, two to a row by shape: wide 7 + upright 5, two uprights 5 + 5 with air between,
   two wides 6 + 6; the second of each pair drops and carries its caption on the right */
function placeRow(list) {
  const out = []; let flip = false;
  for (let i = 0; i < list.length; i += 2) {
    const a = list[i], b = list[i + 1];
    const la = isLand(a.slug), lb = b && isLand(b.slug);
    const drop = "clamp(3rem, 7vw, 6.5rem)";
    if (!b) { out.push({ gc: la ? "3 / span 8" : (flip ? "2 / span 5" : "7 / span 5"), mt: "0", right: !la && !flip }); break; }
    let ga, gb;
    if (la && lb) { ga = "1 / span 6"; gb = "7 / span 6"; }
    else if (la) { ga = "1 / span 7"; gb = "8 / span 5"; }
    else if (lb) { ga = "1 / span 5"; gb = "6 / span 7"; }
    else { ga = flip ? "2 / span 5" : "1 / span 5"; gb = flip ? "8 / span 5" : "7 / span 5"; }
    out.push({ gc: ga, mt: "0", right: false }, { gc: gb, mt: drop, right: true });
    flip = !flip;
  }
  return out;
}

function renderIndex() {
  const list = visibleProjects();
  const cats = CATEGORIES.filter(c => list.some(p => p.category === c));
  let first = true;
  grid.innerHTML = cats.map((c, ci) => {
    const ch = CHAPTER[c], items = list.filter(p => p.category === c);
    const lead = ch.lead && items.find(p => p.slug === ch.lead);
    const rest = items.filter(p => p !== lead);
    const eagerLead = first; first = false;
    const next = cats[ci + 1], nch = next && CHAPTER[next];
    const brk = nch && nch.kal ? `<div class="wk-break" aria-hidden="true" data-kal="${nch.kal}" style="--wk-c:${nch.tint}${nch.kpos ? `;--kpos:${nch.kpos}` : ""}">
  <div class="kx">${Array.from({ length: 12 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div>
  <span class="wk-next"><span class="wk-next-k">Next</span> ${pair(L.categories[next])}</span>
</div>` : "";
    return `<section class="wk-ch wk-ch--${c}${ch.tone === "dark" ? " wk-ch--dark" : ""}${ch.ground ? " wk-ch--" + ch.ground : ""}" data-cat="${c}" aria-labelledby="wk-${c}" style="--wk-c:${ch.tint}">
  <div class="wk-ground" aria-hidden="true"></div>
  <div class="wk-tag"><h3 id="wk-${c}">${pair(L.categories[c])}</h3><span class="wk-bar" aria-hidden="true"></span></div>
  <div class="wk-open wk-open--${lead ? ch.side : "none"}">
    ${lead ? plateHTML(lead, eagerLead, true) : ""}
    <p class="wk-line">${esc(ch.line.en)} <span class="zh" lang="zh-Hant">${esc(ch.line.zh)}</span></p>
  </div>
  <div class="index-grid">${(pl => rest.map((p, i) => plateHTML(p, eagerLead && !lead && i < 2, false, pl[i])).join(""))(placeRow(rest))}</div>
</section>${brk}`;
  }).join("");

  empty.hidden = list.length > 0;
  empty.innerHTML = pair(L.noResults);

  $$("[data-slug]", grid).forEach(el =>
    el.addEventListener("click", () => openProject(el.dataset.slug, el)));

  watchImages(grid);
  observeRises(grid);
  observeThread(grid);
  initPeek(grid);
  initCursorCue(grid);
  initBreaks(grid);
  if (typeof fxRender === "function") fxRender();
}
/* the 萬花筒 bands load their picture only when they come near */
function initBreaks(scope) {
  const bands = $$(".wk-break", scope);
  if (!bands.length) return;
  const load = b => b.style.setProperty("--kimg", `url("${ROOT}reel/${b.dataset.kal}.webp")`);
  if (!("IntersectionObserver" in window)) return bands.forEach(load);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(e.target); io.unobserve(e.target); } }), { rootMargin: "120% 0px" });
  bands.forEach(b => io.observe(b));
}

function renderFilters() {
  const bar = $("#filters");
  bar.innerHTML = ["all", ...CATEGORIES].map(k => {
    const label = k === "all" ? L.all : L.categories[k];
    return `<button class="chip${k === filter ? " is-active" : ""}" type="button" data-filter="${k}" aria-pressed="${k === filter}">${pair(label)}</button>`;
  }).join("");
  $$(".chip", bar).forEach(b => b.addEventListener("click", () => {
    filter = b.dataset.filter;
    renderFilters();
    renderIndex();
  }));
}

