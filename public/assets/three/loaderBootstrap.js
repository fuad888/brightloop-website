// Entry point for the home page's 3D layer. Below 821px (most phones) or with reduced-motion on,
// skip the 3D entirely — remove the loader instantly and never fetch three.js or the loader canvas
// script, so mobile visitors pay nothing for a desktop-only flourish. hero3d.css carries the same
// cutoff for the section-transparency rules, so the two stay in sync independently of load order.
const loaderEl = document.getElementById('loader');
const skip = innerWidth < 821 || matchMedia('(prefers-reduced-motion: reduce)').matches;

if (skip) {
  window.__ready = true;
  if (loaderEl) loaderEl.remove();
} else {
  import('./loaderScene.js').then(({ startLoaderScene }) => {
    startLoaderScene({
      canvas: document.getElementById('loaderCanvas'),
      distEl: document.getElementById('loaderDistance'),
      onDone: () => loaderEl && loaderEl.classList.add('done'),
    });
  });
  import('./index.js');
}
