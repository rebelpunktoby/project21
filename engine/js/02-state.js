/* ------------------------------------------------------------------ *
 * 4. STATE
 * ------------------------------------------------------------------ */
let filter = "all";
let active = null;        // project currently open
let lastTrigger = null;   // element to restore focus to on close
let openedSlug = null;    // project the dialog was opened on (Prev/Next may move away from it)

const $  = (s, r = document) => r.querySelector(s);
/* The scroll position, read once per scroll event before anything writes: per-frame handlers use SY instead of
   reading scrollY inside their own frame (which forces a layout when another handler has just written a style).
   Registered first, so it runs before every other scroll listener. */
let SY = window.scrollY;
addEventListener("scroll", () => { SY = window.scrollY; }, { passive: true });
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));


