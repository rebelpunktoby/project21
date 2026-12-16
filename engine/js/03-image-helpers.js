/* ------------------------------------------------------------------ *
 * 5. IMAGE HELPERS
 * ------------------------------------------------------------------ */
function sheet(slug) {
  return SHEETS[slug].split("").map((ch, i) => {
    const [w, h] = SIZES[KEY.indexOf(ch)];
    return { n: i + 1, w, h, r: w / h };
  });
}
const src = (slug, n) => `${ROOT}projects/${slug}/${String(n).padStart(2, "0")}.webp`;

/* Index thumbnails written by tools/build-assets.py. The 1600px original
   stays the src, so a missing thumbnail degrades instead of breaking; the
   browser picks the 900px file for the small slots the index actually uses. */
const thumb = slug => `${ROOT}thumbs/${slug}.webp`;
/* phones take the 900px cover: crisp at 3× on a 390px screen, about a third of the weight of the full plate */
const COVER_SIZES = "(max-width: 620px) 300px, (max-width: 999px) 92vw, 58vw";
function coverAttrs(p, cov) {
  return `src="${src(p.slug, p.cover)}" srcset="${thumb(p.slug)} 900w, ${src(p.slug, p.cover)} ${cov.w}w" ` +
         `sizes="${COVER_SIZES}" width="${cov.w}" height="${cov.h}"`;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function imgTag(slug, item, alt, eager) {
  return `<img src="${src(slug, item.n)}" width="${item.w}" height="${item.h}" alt="${esc(alt)}" ` +
         `loading="${eager ? "eager" : "lazy"}" decoding="async"${eager ? ' fetchpriority="high"' : ""}>`;
}

/* paired label: EN first, ZH under/after it, smaller */
const duo = (en, zh, block) =>
  `<span class="en">${esc(en)}</span>${block ? "" : " "}<span class="zh" lang="zh-Hant">${esc(zh)}</span>`;
const pair = o => duo(o.en, o.zh);

