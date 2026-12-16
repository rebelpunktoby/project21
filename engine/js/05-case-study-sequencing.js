/* ------------------------------------------------------------------ *
 * 7. CASE STUDY SEQUENCING
 * Built from real orientations: wide images take the full measure,
 * uprights of similar shape pair up, and one pause sits near the
 * middle. Nothing runs until a project is opened.
 * ------------------------------------------------------------------ */
const classify = r => (r >= 1.7 ? "full" : r >= 1.2 ? "wide" : r >= 0.95 ? "square" : "tall");

function buildSequence(p) {
  const all = sheet(p.slug);
  const opening = all.find(x => x.n === p.cover);
  const rest = all.filter(x => x.n !== p.cover);
  const blocks = [];

  for (let i = 0; i < rest.length; i++) {
    const a = rest[i], ka = classify(a.r);
    const b = rest[i + 1], kb = b && classify(b.r);
    const pairable = k => k === "tall" || k === "square";
    if (pairable(ka) && pairable(kb) && Math.abs(a.r - b.r) < 0.28) {
      blocks.push({ kind: "pair", items: [a, b] });
      i++;
    } else {
      blocks.push({ kind: ka, items: [a] });
    }
  }

  if (blocks.length > 5) blocks.splice(Math.round(blocks.length / 2), 0, { kind: "pause", items: [] });
  return { opening, blocks };
}

/* The project as a hung wall. Same grouping as before — runs of
   same-shaped images share a puzzle (one big, then 2×2, then 1+2), wide
   "full" shots stand alone — but the pieces are hung like a show rather
   than lined up: big in the middle, then two small stacked and staggered,
   then one hung low, one hung high. Each piece carries its image number.
   Every screen reads it downwards, pieces left, centre and right in turn. Puzzle cells crop to fill; tap to see the whole image. */
/* The colourful, information-dense pieces of each project (scored once for colour and detail across every
   image by tools/score-rich.py): these always stand alone at full slide size, never packed into a
   mosaic or a pair, so the work worth reading closely gets the room to be read. */
/* RICH: generated into the MANIFEST block at the top by tools/build.py */

/* arriving on a project page, a phone opens on the 900px title plate (a third of the weight), matching the
   page's preload; wider screens, and every project opened from the home page, take the full plate */
let quickOpening = false;
const OPENING_SIZES = "(max-width: 620px) 300px, 100vw";
function sequenceHTML(p) {
  const all = sheet(p.slug);
  const opening = all.find(x => x.n === p.cover);
  const rest = all.filter(x => x.n !== p.cover);
  const total = all.length, pad = k => String(k).padStart(2, "0");
  let n = 0;
  const alt = () => `${p.title} — case study image ${++n}`;
  const fam = x => { const k = classify(x.r); return k === "full" ? "full" : k === "wide" ? "land" : "port"; };
  const single = it => ({ kind: classify(it.r), nums: [it.n],
    html: `<figure class="seq seq--${classify(it.r)}" style="--ar:${it.r.toFixed(3)}">${imgTag(p.slug, it, alt(), n === 0)}</figure>` });
  const mosaic = (items, land) => {
    const r = items.reduce((s, x) => s + x.r, 0) / items.length;
    const stack = land && items.length === 2;                  /* landscape pair: one above the other */
    const ratio = items.length === 4 ? r : items.length === 3 ? r * 1.5 : stack ? r / 2 : r * 2;
    return { kind: "mosaic", nums: items.map(x => x.n),
      html: `<div class="seq seq--mosaic seq--m${items.length}${stack ? "v" : ""}" style="aspect-ratio:${ratio.toFixed(3)};--ar:${ratio.toFixed(3)}">${items.map(it =>
      `<button class="m-cell" type="button" data-zoom="${src(p.slug, it.n)}" aria-label="${esc("View larger 放大檢視")}">${imgTag(p.slug, it, alt(), false)}</button>`).join("")}</div>` };
  };
  const rich = new Set(RICH[p.slug] || []);
  const groupRun = (run, land) => {
    const sizes = land ? [1, 4, 2] : [1, 4, 3], out = [];
    for (let k = 0, g = 0; k < run.length; g++) {
      if (rich.has(run[k].n)) { const s = single(run[k]); s.rich = true; out.push(s); k++; continue; }
      /* a group stops short of the next rich piece, so that one still stands alone */
      let room = 0; while (k + room < run.length && !rich.has(run[k + room].n)) room++;
      const take = Math.min(sizes[g % 3], room);
      out.push(take === 1 ? single(run[k]) : mosaic(run.slice(k, k + take), land));
      k += take;
    }
    return out;
  };
  const pieces = [];
  for (let i = 0; i < rest.length;) {
    /* wide and full-width shots form one landscape family */
    const f = fam(rest[i]) === "port" ? "port" : "land";
    let j = i; while (j < rest.length && (fam(rest[j]) === "port" ? "port" : "land") === f) j++;
    pieces.push(...groupRun(rest.slice(i, j), f === "land"));
    i = j;
  }
  /* hang: big · pair (two singles, stacked and staggered) · low · high · repeat.
     Puzzles and panoramas never go into a pair; a panorama hangs mid-height. */
  const label = nums => {
    const a = Math.min(...nums), b = Math.max(...nums);
    return `<span class="hang-n" aria-hidden="true">${a === b ? pad(a) : pad(a) + "–" + pad(b)}<i> / ${pad(total)}</i></span>`;
  };
  /* no round windows any more: the 萬花筒 behind the wall is enough, the work stays the only thing in front */
  const win = () => "";
  const hang = (cls, inner, nums) => `<div class="hang hang--${cls}">${label(nums)}${inner}${win(cls)}</div>`;
  const out = [];
  const ROT = ["big", "pair", "low", "high"];
  let r = 0, last = "";
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i], b = pieces[i + 1];
    let slot = ROT[r % 4];
    const solo = x => x && x.kind !== "mosaic" && x.kind !== "full" && !x.rich;
    if (slot === "pair" && !(solo(a) && solo(b))) slot = last === "low" ? "high" : "low";
    if (slot === last && (slot === "low" || slot === "high")) slot = slot === "low" ? "high" : "low";   /* never two at the same height */
    if (a.rich && (slot === "pair" || slot === "low" || slot === "high")) slot = "big";   /* rich pieces get the biggest wall */
    if (a.kind === "full") slot = "mid";
    last = slot;
    if (slot === "pair") {
      out.push(`<div class="hang hang--pair">` +
        `<div class="hang-cell">${label(a.nums)}${a.html}</div><div class="hang-cell">${label(b.nums)}${b.html}</div></div>`);
      i++;
    } else {
      out.push(hang(slot, a.html, a.nums));
    }
    r++;
  }
  return `<div class="hang hang--open"><figure class="seq seq--opening" style="--ar:${opening.r.toFixed(3)}">${imgTag(p.slug, opening, `${p.title} — title plate`, true).replace(" width=", quickOpening && opening.n === p.cover ? ` srcset="${thumb(p.slug)} 900w, ${src(p.slug, opening.n)} ${opening.w}w" sizes="${OPENING_SIZES}" width=` : " width=")}</figure></div>`
       + out.join("");
}

