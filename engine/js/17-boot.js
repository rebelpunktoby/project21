/* ------------------------------------------------------------------ *
 * 12. BOOT
 * ------------------------------------------------------------------ */
$("#year").textContent = new Date().getFullYear();
initReveals();          /* observers first, so the index can register with them */
renderFilters();
renderIndex();
initHeaderTuck();
initNavRoom();
initHeroTravel();
initPageUp();
weather = initWeather();   /* before the hero, which sets the first colour */
nameFrame = initNameFrame();
initHero();
watchImages(document);
/* everything below the first screen waits until the hero has painted and the browser is idle,
   so the opening frames go to the headline and the reel (at once if the address points further down) */
const later = () => { initChapters(); initDimensions(); initViews(); initKaleido(); };
if (location.hash && location.hash !== "#top") later();
else if ("requestIdleCallback" in window) requestIdleCallback(later, { timeout: 800 });
else setTimeout(later, 250);
/* a link to #<slug> opens that project, on arrival and when the hash changes later */
const fromHash = () => {
  const slug = decodeURIComponent(location.hash.slice(1));
  if (!PROJECTS.some(p => p.slug === slug)) return;
  if (active && active.slug === slug) return;
  openProject(slug, $(`#project-index [data-slug="${slug}"]`));
};
fromHash();
addEventListener("hashchange", fromHash);
