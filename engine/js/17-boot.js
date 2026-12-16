/* ------------------------------------------------------------------ *
 * 12. BOOT
 * ------------------------------------------------------------------ */
$("#year").textContent = new Date().getFullYear();
/* a project page (/work/<slug>/, marked on <html data-open>) or a link to #<slug> opens that project */
const openBySlug = slug => {
  if (!PROJECTS.some(p => p.slug === slug) || (active && active.slug === slug)) return;
  openProject(slug, $(`#project-index [data-slug="${slug}"]`));
};
const fromHash = () => openBySlug(decodeURIComponent(location.hash.slice(1)));
/* on a project page the project comes first: its view opens before the page underneath is built */
const bootSlug = document.documentElement.dataset.open;
if (bootSlug) { quickOpening = true; openBySlug(bootSlug); quickOpening = false; }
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
if (!bootSlug) fromHash();
addEventListener("hashchange", fromHash);
