(function () {
  var navToggle = document.getElementById("navToggle");
  var navPanel = document.getElementById("navPanel");
  if (!navToggle || !navPanel) return;

  function setOpen(open) {
    navPanel.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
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
})();
