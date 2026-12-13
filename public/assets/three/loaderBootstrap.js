// Entry point for the home page's 3D layer. Below 821px (most phones) or with reduced-motion on,
// skip the 3D entirely — remove the loader instantly and never fetch three.js or the loader canvas
// script, so mobile visitors pay nothing for a desktop-only flourish. This decision is made once,
// here, and frozen onto the .home-3d element as the is-desktop3d/is-mobile3d class (hero3d.css pins
// #gl/#loader and the section-transparency rules to whichever one is set, via !important, so a later
// resize or phone rotation across the 821px line can't re-trigger the plain @media query and put CSS
// and JS out of sync) — e.g. a phone that loads in portrait (3D skipped) then rotates to a >820px
// landscape would otherwise have CSS switch to the transparent-sections desktop look while no 3D
// scene was ever loaded behind it, leaving a blank canvas. Freezing the decision avoids that.
const loaderEl = document.getElementById('loader');
const homeEl = document.querySelector('.home-3d');
const skip = innerWidth < 821 || matchMedia('(prefers-reduced-motion: reduce)').matches;

if (homeEl) homeEl.classList.add(skip ? 'is-mobile3d' : 'is-desktop3d');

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
