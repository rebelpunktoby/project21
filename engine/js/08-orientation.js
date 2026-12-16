/* ------------------------------------------------------------------ *
 * 10. ORIENTATION — active nav link, progress rule
 * ------------------------------------------------------------------ */
/* HEADER TUCK — on phones and tablets the header is two rows tall, so it
   slides away while you scroll down (it was covering the words) and comes
   back as soon as you scroll up. Desktop keeps it fixed. */
/* PAGE UP — on the main page, a small button that takes you back to the top
   of the section you're in (Work, Studio …), named on the button so you know
   where it goes. Near a section's top already, it goes to the page top.
   Shows once you're a screen down; hidden while a project is open. */
/* Page geometry, measured once and again only when the page changes size (fonts, images, filters, resize):
   scroll handlers read these numbers instead of asking the browser for layout on every frame. */
const geo = (() => {
  const tops = new Map(); let heights = new Map(), dirty = true;
  const measure = () => {
    tops.clear(); heights = new Map();
    $$("main section.chapter[id], .hero, body > footer").forEach(el => {
      const r = el.getBoundingClientRect(); tops.set(el, r.top + scrollY); heights.set(el, r.height);
    });
    dirty = false;
  };
  const mark = () => { dirty = true; };
  if ("ResizeObserver" in window) new ResizeObserver(mark).observe(document.body);
  addEventListener("resize", mark); addEventListener("load", mark);
  return {
    top: el => { if (dirty || !tops.has(el)) measure(); return tops.get(el); },
    height: el => { if (dirty || !heights.has(el)) measure(); return heights.get(el); },
    mark
  };
})();

/* the hero headline's travel: 0 at the top of its column, 1 where it lands at the bottom */
function initHeroTravel() {
  const hero = $(".hero"), h = $("#hero-title"), reel = $("#reel"); if (!hero || !h) return;
  let raf = 0, hiddenIO = 0;
  /* inside an app's preview frame the page itself may never scroll (the frame is stretched and the app scrolls);
     how much of the hero has left the real screen is then the measure, so read that too */
  const ask = () => { if (!raf) raf = requestAnimationFrame(set); };
  if ("IntersectionObserver" in window) {
    const steps = Array.from({ length: 51 }, (_, k) => k / 50);
    new IntersectionObserver(es => es.forEach(e => {
      hiddenIO = e.isIntersecting ? Math.max(0, e.intersectionRect.top - e.boundingClientRect.top) : (e.boundingClientRect.top < 0 ? e.boundingClientRect.height : 0);
      ask();
    }), { threshold: steps }).observe(hero);
  }
  const tracks = () => $$(".reel-track", reel || document);
  let last = -1;
  function set() {
    raf = 0;
    if (prefersReduced()) { h.style.removeProperty("--p"); tracks().forEach(t => { t.style.translate = ""; }); last = -1; return; }
    const p = Math.min(1, Math.max(0, Math.max(SY, hiddenIO) / Math.max(1, geo.height(hero) * .6)));
    const q = Math.round(p * 1000) / 1000;
    if (q === last) return;                       /* past the hero, or no change: nothing to write */
    last = q;
    h.style.setProperty("--p", q);
    /* each row is pushed along its own direction; written on the three tracks only, not inherited by every tile */
    tracks().forEach(t => { t.style.translate = `${(t.parentElement.classList.contains("is-rtl") ? 1 : -1) * q * 14}vw 0`; });
  }
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", ask);
  set();
}
function initPageUp() {
  const btn = $("#page-up"); if (!btn) return;
  const to = $(".page-up-to", btn);
  const chapters = $$("main section.chapter[id]");
  const name = sec => { const h = sec.querySelector("h2"); if (!h) return null;
    const clone = h.cloneNode(true); const zh = clone.querySelector('[lang="zh-Hant"]');
    const zht = zh ? zh.textContent.trim() : ""; if (zh) zh.remove();
    return { en: clone.textContent.trim(), zh: zht }; };
  const NAMES = new Map(chapters.map(s => [s, name(s)]));
  NAMES.set("top", { en: "Top", zh: "頂端" });
  /* Contact's heading is the big call; its eyebrow carries the plain name */
  const ct = $("#contact"); if (ct) NAMES.set(ct, { en: "Contact", zh: "聯絡" });
  let target = "top", ticking = false;
  const update = () => {
    ticking = false;
    const y = SY, vh = innerHeight;
    const foot = $("body > footer"), ft = foot ? geo.top(foot) - y : Infinity;
    const show = y > vh * .9 && !document.body.classList.contains("dialog-open")
      && !(ft < vh - 10);                                   /* the footer has its own Top link */
    if (btn.hidden !== !show) btn.hidden = !show;
    if (!show) return;
    let cur = null;
    for (const s of chapters) if (geo.top(s) - y <= vh * .35) cur = s;
    /* already near its top → the page top instead */
    const t = cur && geo.top(cur) - y < -vh * .6 ? cur : "top";
    if (t !== target) {
      target = t;
      const n = NAMES.get(t);
      to.innerHTML = `${esc(n.en)} <span lang="zh-Hant">${esc(n.zh)}</span>`;
      btn.setAttribute("aria-label", `Back to ${n.en} 回到${n.zh}`);
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  btn.addEventListener("click", () => {
    const smooth = prefersReduced() ? "auto" : "smooth";
    if (target === "top") { scrollTo({ top: 0, behavior: smooth }); return; }
    target.scrollIntoView({ block: "start", behavior: smooth });
    const h = target.querySelector("h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  });
  /* first label */
  to.innerHTML = `Top <span lang="zh-Hant">頂端</span>`; btn.setAttribute("aria-label", "Back to Top 回到頂端");
  update();
}

function initHeaderTuck() {
  const head = $(".site-header"); if (!head) return;
  const mq = matchMedia("(max-width: 980px)");
  let lastY = scrollY, ticking = false;
  const update = () => {
    ticking = false;
    const y = SY, dy = y - lastY;
    if (!mq.matches || y < head.offsetHeight) head.classList.remove("is-tucked");
    else if (dy > 6) head.classList.add("is-tucked");
    else if (dy < -6) head.classList.remove("is-tucked");
    if (Math.abs(dy) > 6 || y < head.offsetHeight) lastY = y;
  };
  /* a jump from a link (nav, Top, All projects) keeps the bar still: no tucking while the page travels there */
  let hold = 0;
  document.addEventListener("click", e => {
    if (!e.target.closest('a[href^="#"]')) return;
    hold = Date.now() + 1600; head.classList.remove("is-tucked");
  });
  const held = () => { if (Date.now() < hold) { lastY = scrollY; head.classList.remove("is-tucked"); return true; } return false; };
  addEventListener("scroll", () => { if (held()) return; if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  head.addEventListener("focusin", () => head.classList.remove("is-tucked"));
}

/* each nav link keeps the width it has when open, so the current one can open without moving the others */
function initNavRoom() {
  const nav = $(".chapters"); if (!nav) return;
  const measure = () => {
    const links = $$("a", nav);
    links.forEach(a => { a.style.minWidth = ""; });
    nav.classList.add("is-measuring");
    const w = links.map(a => a.getBoundingClientRect().width);
    nav.classList.remove("is-measuring");
    links.forEach((a, k) => { a.style.minWidth = Math.ceil(w[k]) + "px"; });
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(measure);
  addEventListener("resize", measure);
}

function initChapters() {
  const sections = $$("main section[id]:not(.kaleido)");
  const links = $$("[data-chapter]");
  let current = "";

  const setActive = id => {
    if (id === current) return;
    current = id;
    if (id !== "work") setThread(null);
    links.forEach(a => {
      const on = a.dataset.chapter === id;
      a.classList.toggle("is-current", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  };

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      const hit = entries.filter(e => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (hit) setActive(hit.target.id);
    }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
    sections.forEach(s => io.observe(s));
  }

  const progress = $("#chapter-progress");
  let ticking = false;
  /* the page's height is measured when it changes, not on every frame */
  let max = 0;
  const measureMax = () => { max = document.documentElement.scrollHeight - innerHeight; };
  if (!("ResizeObserver" in window)) measureMax();
  if ("ResizeObserver" in window) new ResizeObserver(() => { measureMax(); update(); }).observe(document.body);
  addEventListener("resize", measureMax);
  const update = () => {
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, SY / max) : 0})`;
    ticking = false;
  };
  addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

