/* Prototype demo helpers (no inline scripts, strict-CSP habit).
   1) live password checklist, 2) print button for the receipt. */
(function () {
  var pw = document.getElementById("password");
  var rules = document.getElementById("pwRules");
  if (pw && rules) {
    var tests = {
      len: function (v) { return v.length >= 10; },
      lower: function (v) { return /[a-z]/.test(v); },
      upper: function (v) { return /[A-Z]/.test(v); },
      special: function (v) { return /[^A-Za-z0-9]/.test(v); }
    };
    var update = function () {
      var v = pw.value;
      Array.prototype.forEach.call(rules.querySelectorAll("li[data-rule]"), function (li) {
        var ok = tests[li.getAttribute("data-rule")](v);
        li.classList.toggle("ok", ok);
        li.querySelector(".rule-mark").textContent = ok ? "✓" : "";
        li.querySelector(".sr-only").textContent = ok ? li.getAttribute("data-met") : li.getAttribute("data-unmet");
      });
    };
    pw.addEventListener("input", update);
    update();
  }
  // Checkout gate: "Place order" stays disabled until all required boxes are ticked.
  Array.prototype.forEach.call(document.querySelectorAll("form[data-gate]"), function (form) {
    var reqs = form.querySelectorAll("[data-gate-req]");
    var btn = form.querySelector("[data-gate-btn]");
    var sync = function () {
      btn.disabled = !Array.prototype.every.call(reqs, function (c) { return c.checked; });
    };
    Array.prototype.forEach.call(reqs, function (c) { c.addEventListener("change", sync); });
    sync();
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-print]"), function (b) {
    b.addEventListener("click", function () { window.print(); });
  });
})();
