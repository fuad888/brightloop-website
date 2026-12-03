/* Customer panel browser code (no inline scripts: strict CSP). Data comes from <script type="application/json" id="bl-data">.
   Loaded only on /account pages; it does NOT load any tracker, consent banner or chat widget. */
(function () {
  "use strict";

  var data = {};
  try {
    var dataEl = document.getElementById("bl-data");
    data = JSON.parse((dataEl && dataEl.textContent) || "{}");
  } catch (e) { /* defaults */ }
  var lang = data.lang || document.documentElement.lang || "en";
  var locale = lang === "en" ? "en-GB" : lang === "de" ? "de-DE" : "az-AZ";

  // ---------- header menu (same behaviour as the public site) ----------
  var header = document.getElementById("siteHeader");
  var menuBtn = document.getElementById("menuBtn");
  var navLinks = document.getElementById("navLinks");
  if (header && menuBtn && navLinks) {
    var setMenu = function (open) {
      header.classList.toggle("nav-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    menuBtn.addEventListener("click", function () { setMenu(!header.classList.contains("nav-open")); });
    navLinks.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }
  var langMenu = document.getElementById("langMenu");
  if (langMenu) {
    document.addEventListener("click", function (e) { if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && langMenu.open) langMenu.open = false; });
  }

  // ---------- live password checklist (same rules as the server: src/customer/common.ts) ----------
  var pw = document.getElementById("password");
  var rules = document.getElementById("pwRules");
  if (pw && rules) {
    // Unicode-aware like the server; an old browser without \p{..} support falls back to ASCII rules.
    var re;
    try {
      re = { lower: new RegExp("\\p{Ll}", "u"), upper: new RegExp("\\p{Lu}", "u"), special: new RegExp("[^\\p{L}\\p{N}]", "u") };
    } catch (e) {
      re = { lower: /[a-z]/, upper: /[A-Z]/, special: /[^A-Za-z0-9]/ };
    }
    var tests = {
      len: function (v) { return v.length >= 10; },
      lower: function (v) { return re.lower.test(v); },
      upper: function (v) { return re.upper.test(v); },
      special: function (v) { return re.special.test(v); }
    };
    var updateRules = function () {
      var v = pw.value;
      Array.prototype.forEach.call(rules.querySelectorAll("li[data-rule]"), function (li) {
        var ok = tests[li.getAttribute("data-rule")](v);
        li.classList.toggle("ok", ok);
        li.querySelector(".rule-mark").textContent = ok ? "✓" : "";
        li.querySelector(".sr-only").textContent = ok ? li.getAttribute("data-met") : li.getAttribute("data-unmet");
      });
    };
    pw.addEventListener("input", updateRules);
    updateRules();
  }

  // ---------- one-time code inputs: digits only ----------
  Array.prototype.forEach.call(document.querySelectorAll("input.code-input:not(.code-input--recovery)"), function (el) {
    el.addEventListener("input", function () { el.value = el.value.replace(/\D/g, "").slice(0, 6); });
  });

  // ---------- "Resend email" cooldown ----------
  var resend = document.getElementById("resendBtn");
  var cool = document.getElementById("cool");
  if (resend && cool) {
    var left = parseInt(resend.getAttribute("data-cooldown") || "0", 10) || 0;
    var template = cool.getAttribute("data-template") || "";
    var tick = function () {
      if (left <= 0) {
        resend.disabled = false;
        cool.textContent = "";
        return;
      }
      cool.textContent = template.replace("{n}", String(left));
      left -= 1;
      setTimeout(tick, 1000);
    };
    if (left > 0) tick();
  }

  // ---------- times in the browser's time zone ----------
  // The server prints UTC; here every <time data-local> is re-formatted with Intl.DateTimeFormat in the visitor's
  // locale (the page language) and their own time zone.
  var FORMATS = {
    time: { hour: "2-digit", minute: "2-digit" },
    date: { day: "numeric", month: "short", year: "numeric" },
    datetime: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
  };
  Array.prototype.forEach.call(document.querySelectorAll("time[data-local]"), function (el) {
    var d = new Date(el.getAttribute("datetime"));
    if (isNaN(d.getTime())) return;
    try {
      var fmt = new Intl.DateTimeFormat(locale, FORMATS[el.getAttribute("data-local")] || FORMATS.datetime);
      el.textContent = fmt.format(d) + (el.getAttribute("data-suffix") || "");
    } catch (e) { /* keep the UTC fallback */ }
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-tz]"), function (el) {
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      var off = -new Date().getTimezoneOffset();
      var sign = off < 0 ? "-" : "+";
      var abs = Math.abs(off);
      var h = Math.floor(abs / 60), m = abs % 60;
      el.textContent = zone + " (UTC" + sign + h + (m ? ":" + String(m).padStart(2, "0") : "") + ")";
    } catch (e) { /* keep the fallback text */ }
  });

  // ---------- 2FA reminder: the x hides the banner at once; the POST remembers it for this session ----------
  Array.prototype.forEach.call(document.querySelectorAll("form[data-tfa-dismiss]"), function (form) {
    form.addEventListener("submit", function (e) {
      if (!window.fetch || !window.URLSearchParams) return; // plain form submit
      e.preventDefault();
      var wrap = form.closest("[data-tfa-wrap]");
      if (wrap) wrap.classList.add("tfa-wrap--closing");
      var body = new URLSearchParams(new FormData(form));
      fetch(form.getAttribute("action"), { method: "POST", body: body, credentials: "same-origin", redirect: "manual" }).catch(function () { /* the banner simply returns on the next page */ });
    });
  });

  // ---------- recovery codes: download / print ----------
  Array.prototype.forEach.call(document.querySelectorAll("[data-print]"), function (b) {
    b.addEventListener("click", function () { window.print(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-download]"), function (b) {
    b.addEventListener("click", function () {
      var list = document.getElementById(b.getAttribute("data-download"));
      if (!list) return;
      var lines = Array.prototype.map.call(list.querySelectorAll("li"), function (li) { return li.textContent; });
      var blob = new Blob(["BrightLoop recovery codes\n\n" + lines.join("\n") + "\n"], { type: "text/plain" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = b.getAttribute("data-filename") || "recovery-codes.txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  });

  // ---------- Cloudflare Turnstile (only when a site key is configured) ----------
  var siteKey = data.turnstile || null;
  var forms = siteKey ? document.querySelectorAll("form[data-turnstile-form]") : [];
  if (forms.length) {
    window.blCustomerTurnstile = function () {
      Array.prototype.forEach.call(forms, function (form) {
        var box = form.querySelector("[data-turnstile-action]");
        if (!box || !window.turnstile) return;
        var waiting = false;
        window.turnstile.render(box, {
          sitekey: siteKey,
          action: box.getAttribute("data-turnstile-action"),
          theme: "dark",
          callback: function () {
            if (waiting) { waiting = false; if (form.requestSubmit) form.requestSubmit(); else form.submit(); }
          }
        });
        // If the visitor submits before the check finished, hold the submit until the token arrives.
        form.addEventListener("submit", function (e) {
          var tokenInput = form.querySelector('input[name="cf-turnstile-response"]');
          if (tokenInput && !tokenInput.value) { e.preventDefault(); waiting = true; }
        });
      });
    };
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=blCustomerTurnstile";
    s.async = true;
    document.head.appendChild(s);
  }

  // ---------- checkout / payment forms: quick amount buttons and the "both boxes ticked" gate ----------
  Array.prototype.forEach.call(document.querySelectorAll("[data-amount]"), function (b) {
    b.addEventListener("click", function () {
      var form = b.closest("form");
      var input = form && form.querySelector("input[name=amount]");
      if (!input) return;
      input.value = b.getAttribute("data-amount");
      Array.prototype.forEach.call(form.querySelectorAll("[data-amount]"), function (o) { o.classList.toggle("ghost-btn--on", o === b); });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("form[data-gate]"), function (form) {
    var btn = form.querySelector("[data-gate-btn]");
    var req = form.querySelectorAll("[data-gate-req]");
    if (!btn || !req.length) return;
    var update = function () {
      var ok = true;
      Array.prototype.forEach.call(req, function (c) { if (!c.checked) ok = false; });
      btn.disabled = !ok;
    };
    form.addEventListener("change", update);
    update();
  });

  // ---------- stage G: form autosave, chat unread polling, upload size hint ----------
  // Autosave: a form with data-autosave posts its non-file fields (debounced) to the same URL with action=autosave. Without
  // JavaScript the "Save draft" button does the same with a normal page load.
  Array.prototype.forEach.call(document.querySelectorAll("form[data-autosave]"), function (form) {
    var status = form.querySelector("[data-autosave-status]");
    var timer = null;
    var busy = false;
    var dirty = false;
    var say = function (key) { if (status) status.textContent = (data.autosave && data.autosave[key]) || ""; };
    var send = function () {
      if (busy) { dirty = true; return; }
      busy = true; dirty = false;
      say("saving");
      var fd = new FormData();
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.disabled || el.type === "file" || el.type === "submit" || el.type === "button") return;
        if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
        fd.append(el.name, el.value);
      });
      fd.set("action", "autosave");
      fetch(form.getAttribute("action"), { method: "POST", body: fd, credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (j) {
          if (j && j.ok) { say("saved"); if (status && j.at) status.textContent = (data.autosave.saved || "") + " " + new Date(j.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }); }
          else say("failed");
        })
        .catch(function () { say("failed"); })
        .then(function () { busy = false; if (dirty) send(); });
    };
    var schedule = function () { clearTimeout(timer); timer = setTimeout(send, 1200); };
    form.addEventListener("input", schedule);
    form.addEventListener("change", schedule);
  });

  // Unread badge of the Messages link: polls a tiny private JSON endpoint every 30 seconds while the tab is visible.
  var msgLink = document.querySelector(".acct-nav a[href='/account/messages']");
  if (msgLink && data.pollMessages) {
    var setBadge = function (n) {
      var b = msgLink.querySelector(".nav-badge");
      if (n > 0) {
        if (!b) { b = document.createElement("span"); b.className = "nav-badge"; b.setAttribute("role", "img"); msgLink.appendChild(b); }
        b.textContent = n > 99 ? "99+" : String(n);
        b.setAttribute("aria-label", (data.unreadLabel || "{n}").replace("{n}", String(n)));
      } else if (b) { b.remove(); }
    };
    var poll = function () {
      if (document.hidden) return;
      fetch("/account/messages/unread", { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && typeof j.unread === "number") setBadge(j.unread); })
        .catch(function () { /* next tick */ });
    };
    setInterval(poll, 30000);
  }

  // Files over 25 MB are refused by the server anyway; saying so before the upload saves the wait.
  Array.prototype.forEach.call(document.querySelectorAll("input[type=file][data-max]"), function (input) {
    input.addEventListener("change", function () {
      var max = Number(input.getAttribute("data-max")) || 0;
      var f = input.files && input.files[0];
      var hint = input.parentElement && input.parentElement.querySelector("[data-file-error]");
      if (f && max && f.size > max) {
        input.value = "";
        if (hint) { hint.textContent = (data.fileTooBig || "File too large"); hint.hidden = false; }
      } else if (hint) { hint.hidden = true; }
    });
  });
})();
