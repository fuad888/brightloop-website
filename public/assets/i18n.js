document.documentElement.classList.add("js");

// Pages are rendered per language on the server (/en, /de, /az). This file only exposes the
// strings the scripts need, read from the JSON data block in <head> (no inline scripts, strict CSP).
(function () {
  var data = {};
  try {
    var el = document.getElementById("bl-data");
    data = JSON.parse((el && el.textContent) || "{}");
  } catch (e) { /* keep defaults */ }
  var strings = data.strings || {};
  var current = data.lang || document.documentElement.lang || "en";

  // Remember the language, so "/" sends the visitor back to it next time.
  try {
    document.cookie = "bl_lang=" + current + "; path=/; max-age=31536000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
  } catch (e) { /* cookies unavailable */ }

  // Cloudflare Turnstile. The script is loaded only when a token is actually needed (first contact
  // form submit or first chat message), and the widget stays invisible unless Cloudflare wants
  // the visitor to click. cb(token) gets null when Turnstile is off or the check fails.
  var siteKey = data.turnstile || null;
  var tsWaiting = [];
  var tsLoading = false;
  function withTurnstile(fn) {
    if (window.turnstile) return fn();
    tsWaiting.push(fn);
    if (tsLoading) return;
    tsLoading = true;
    window.blTurnstileReady = function () {
      var q = tsWaiting; tsWaiting = [];
      q.forEach(function (f) { f(); });
    };
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=blTurnstileReady";
    s.async = true;
    s.onerror = function () { tsLoading = false; var q = tsWaiting; tsWaiting = []; q.forEach(function (f) { f(true); }); };
    document.head.appendChild(s);
  }

  var widgets = {};
  function turnstileToken(el, action, cb) {
    if (!siteKey || !el) return cb(null);
    var done = false;
    var timer = setTimeout(function () { finish(null); }, 60000);
    function finish(token) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      cb(token);
    }
    withTurnstile(function (failed) {
      if (failed || !window.turnstile) return finish(null);
      var w = widgets[el.id];
      if (!w) {
        w = widgets[el.id] = { pending: null, used: false };
        w.id = window.turnstile.render(el, {
          sitekey: siteKey,
          action: action,
          theme: "dark",
          appearance: "interaction-only",
          execution: "execute",
          callback: function (token) { var p = w.pending; w.pending = null; if (p) p(token); },
          "error-callback": function () { var p = w.pending; w.pending = null; if (p) p(null); return true; },
          "expired-callback": function () { window.turnstile.reset(w.id); }
        });
      } else if (w.used) {
        window.turnstile.reset(w.id);
      }
      w.used = true;
      w.pending = finish;
      window.turnstile.execute(el);
    });
  }

  window.BL = {
    lang: function () { return current; },
    t: function (key) { return strings[key] || key; },
    data: data,
    turnstileToken: turnstileToken
  };
})();
