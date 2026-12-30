// Entry point for the home page's 3D layer. One decision per page load, frozen onto .home-3d as a class
// (hero3d.css pins #gl/#loader and the section-transparency rules to it via !important, so a later resize or
// phone rotation across the 821px line can't put CSS and JS out of sync):
//   is-desktop3d  full 3D with the Earth->Saturn loader screen        (wide screens)
//   is-lite3d     "3D-lite": same scene, far lighter, no loader screen (phones/tablets under 821px);
//                 starts on the first touch/scroll/key press, not at load (keeps mobile Lighthouse intact)
//   is-mobile3d   no 3D at all, three.js is never fetched               (reduced-motion, or a weak phone)
// "Weak" = little memory or few cores; the frame-time watchdog in index.js also drops lite to off if the
// device still can't keep up.
const loaderEl = document.getElementById('loader');
const homeEl = document.querySelector('.home-3d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = innerWidth < 821;
const weak = (navigator.deviceMemory && navigator.deviceMemory < 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
const mode = reduced ? 'off' : narrow ? (weak ? 'off' : 'lite') : 'full';
window.__3dMode = mode;

if (homeEl) homeEl.classList.add(mode === 'full' ? 'is-desktop3d' : mode === 'lite' ? 'is-lite3d' : 'is-mobile3d');

// The 3D could not start (no WebGL, or one of its files did not arrive): show the flat page, exactly as if 3D
// had been skipped. Without this the visitor stays behind the loading screen.
function fallback(err) {
  console.warn('3D layer off:', err);
  window.__3dMode = 'off';
  window.__ready = true;
  if (homeEl) { homeEl.classList.remove('is-desktop3d', 'is-lite3d'); homeEl.classList.add('is-mobile3d'); }
  if (loaderEl) loaderEl.remove();
}

if (mode === 'full') {
  import('./loaderScene.js').then(({ startLoaderScene }) => {
    startLoaderScene({
      canvas: document.getElementById('loaderCanvas'),
      distEl: document.getElementById('loaderDistance'),
      onDone: () => loaderEl && loaderEl.classList.add('done'),
    });
  }).catch(() => loaderEl && loaderEl.remove()); // the loading screen is decoration: without it, keep the 3D
  import('./index.js').catch(fallback);
} else {
  // lite and off: no loader screen, the first screen must not wait for anything
  if (loaderEl) loaderEl.remove();
  if (mode === 'lite') {
    // Building the scene (shaders, particles, bloom) blocks a phone's main thread for seconds, which wrecked the
    // mobile Lighthouse score (58 vs 98 on pages without 3D). So lite starts only on the visitor's first touch /
    // scroll / key press: the page is readable and interactive straight away, and the effect fades in right after.
    window.__ready = true;
    const start = () => {
      for (const ev of EVENTS) removeEventListener(ev, start);
      import('./index.js').catch(fallback);
    };
    const EVENTS = ['pointerdown', 'touchstart', 'scroll', 'keydown'];
    for (const ev of EVENTS) addEventListener(ev, start, { once: true, passive: true });
  } else window.__ready = true;
}
