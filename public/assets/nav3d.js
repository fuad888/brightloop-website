(function () {
  var navToggle = document.getElementById("navToggle");
  var navPanel = document.getElementById("navPanel");
  if (!navToggle || !navPanel) return;

  // The header gets its background once an 8px marker at the top of the page scrolls out of view.
  var header = document.getElementById("siteHeader");
  if (header && "IntersectionObserver" in window) {
    var mark = document.createElement("div");
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = "position:absolute;top:0;left:0;width:1px;height:8px;pointer-events:none";
    document.body.appendChild(mark);
    new IntersectionObserver(function (e) { header.classList.toggle("is-scrolled", !e[0].isIntersecting); }).observe(mark);
  }

  function setOpen(open) {
    navPanel.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    var label = navToggle.getAttribute(open ? "data-label-close" : "data-label-open");
    if (label) navToggle.setAttribute("aria-label", label);
  }
  navToggle.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(!navPanel.classList.contains("open"));
  });
  navPanel.querySelectorAll("a").forEach(function (a) {
    a.addEventListener("click", function () { setOpen(false); });
  });
  document.addEventListener("click", function (e) {
    if (!navPanel.contains(e.target) && e.target !== navToggle && !navToggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setOpen(false);
  });

  // "More" menu of the open link row (1024-1199px).
  var more = document.getElementById("navMore");
  var moreBtn = document.getElementById("navMoreBtn");
  var moreList = document.getElementById("navMoreList");
  function setMore(open) {
    if (!moreBtn || !moreList) return;
    moreList.hidden = !open;
    moreBtn.setAttribute("aria-expanded", String(open));
  }
  if (more && moreBtn && moreList) {
    moreBtn.addEventListener("click", function () { setMore(moreList.hidden); });
    moreList.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMore(false);
    });
    document.addEventListener("click", function (e) {
      if (!more.contains(e.target)) setMore(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || moreList.hidden) return;
      setMore(false);
      moreBtn.focus();
    });
  }

  // Crossing a layout breakpoint must not leave a menu open (or aria-expanded stale) on a hidden control.
  ["(min-width: 1024px)", "(min-width: 1200px)"].forEach(function (q) {
    var mq = window.matchMedia(q);
    if (mq.addEventListener) mq.addEventListener("change", function () { setOpen(false); setMore(false); });
  });
})();
