// Project details modal on the About page: Esc / X / overlay close, focus trap,
// focus return to the "Details" button, and body scroll lock. No inline JS (strict CSP).
(function () {
  var open = null;
  var opener = null;
  var FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

  function focusables(modal) {
    return Array.prototype.filter.call(modal.querySelectorAll(FOCUSABLE), function (el) {
      return el.offsetParent !== null;
    });
  }

  function show(id, btn) {
    var modal = document.getElementById(id);
    if (!modal) return;
    if (open) hide();
    opener = btn;
    open = modal;
    modal.hidden = false;
    document.documentElement.classList.add("modal-open");
    var box = modal.querySelector(".pmodal-box");
    var close = modal.querySelector(".pmodal-x");
    (close || box).focus();
  }

  function hide() {
    if (!open) return;
    open.hidden = true;
    open = null;
    document.documentElement.classList.remove("modal-open");
    if (opener) opener.focus();
    opener = null;
  }

  document.querySelectorAll("[data-modal]").forEach(function (btn) {
    btn.addEventListener("click", function () { show(btn.getAttribute("data-modal"), btn); });
  });

  document.addEventListener("click", function (e) {
    if (open && e.target.closest && e.target.closest("[data-close]") && open.contains(e.target)) hide();
  });

  document.addEventListener("keydown", function (e) {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      hide();
      return;
    }
    if (e.key !== "Tab") return;
    var items = focusables(open);
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !open.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !open.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  });
})();
