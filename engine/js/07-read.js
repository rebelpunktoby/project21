/* ------------------------------------------------------------------ *
 * 9. READ 閱讀 — compact text that expands to EN + ZH side by side
 * ------------------------------------------------------------------ */
/* Read opens the longer text as a sheet over the page: the section never changes size.
   It closes with its own button, the toggle, Esc, or once you scroll away from the section. */
function setRead(block, open) {
  const btn = $(".read-toggle", block), drawer = block._drawer;
  block.classList.toggle("is-open", open);
  btn.setAttribute("aria-expanded", String(open));
  if (!drawer) return;
  drawer.classList.toggle("is-open", open);
  drawer.inert = !open;
  document.body.classList.toggle("read-sheet-on", open);
}
$$(".read").forEach(block => {
  const drawer = $(".read-drawer", block);
  if (drawer) { block._drawer = drawer; document.body.appendChild(drawer); }   /* out of the section's own motion */
  const btn = $(".read-toggle", block);
  btn.addEventListener("click", () => setRead(block, !block.classList.contains("is-open")));
  drawer?.querySelector(".read-sheet-close")?.addEventListener("click", () => { setRead(block, false); btn.focus({ preventScroll: true }); });
  addEventListener("keydown", e => { if (e.key === "Escape" && block.classList.contains("is-open")) { setRead(block, false); btn.focus({ preventScroll: true }); } });
  if ("IntersectionObserver" in window) {
    const sec = block.closest("section") || block;
    new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting && block.classList.contains("is-open")) setRead(block, false); }), { threshold: 0 }).observe(sec);
  }
});

