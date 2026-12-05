/* Header state of the customer module on PUBLIC pages (no inline scripts: strict CSP).
   The page HTML is cached at the edge and identical for everybody, so the logged-in state is derived here from two
   non-sensitive cookies: bl_li=1 (a customer session exists, set at login) and bl_cart_n (number of cart lines).
   They only change what is displayed; they grant nothing. */
(function () {
  "use strict";

  function cookie(name) {
    var parts = document.cookie ? document.cookie.split("; ") : [];
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq > 0 && parts[i].slice(0, eq) === name) return parts[i].slice(eq + 1);
    }
    return "";
  }

  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  // ---------- logged in? ----------
  if (cookie("bl_li") === "1") {
    each("[data-acct-link]", function (a) {
      var label = a.getAttribute("data-on-label") || "";
      a.setAttribute("href", "/account");
      a.classList.remove("icon-btn--login");
      a.classList.add("icon-btn--on");
      a.setAttribute("aria-label", label);
      a.setAttribute("title", label);
      var txt = a.querySelector(".icon-btn__label");
      if (txt) txt.remove();
      var dot = document.createElement("span");
      dot.className = "icon-btn__dot";
      dot.setAttribute("aria-hidden", "true");
      a.appendChild(dot);
    });
    each("[data-acct-in]", function (el) { el.hidden = false; });
    each("[data-acct-out]", function (el) { el.hidden = true; });
  }

  // ---------- cart count ----------
  var raw = cookie("bl_cart_n");
  var n = /^\d{1,3}$/.test(raw) ? parseInt(raw, 10) : 0;
  if (n > 0) {
    var shown = n > 99 ? "99+" : String(n);
    each("[data-cart-link]", function (a) {
      a.hidden = false;
      a.setAttribute("aria-label", (a.getAttribute("data-label") || "").replace("{n}", shown));
      var c = a.querySelector("[data-cart-count]");
      if (c) c.textContent = shown;
    });
    each("[data-cart-mobile]", function (a) {
      a.hidden = false;
      a.textContent = (a.getAttribute("data-label") || "").replace("{n}", shown);
    });
  }

  // ---------- add to cart (progressive enhancement: without JavaScript the form posts and returns to the page) ----------
  // The form carries only a package id; the server recomputes the price. Texts come from data- attributes of the form.
  function toast(text, href, linkText) {
    var old = document.getElementById("cartToast");
    if (old) old.remove();
    var t = document.createElement("div");
    t.id = "cartToast";
    t.className = "toast";
    t.setAttribute("role", "status");
    var span = document.createElement("span");
    span.textContent = text;
    t.appendChild(span);
    if (href) {
      var a = document.createElement("a");
      a.href = href;
      a.textContent = linkText || "";
      t.appendChild(a);
    }
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 6000);
  }
  function showCount(count) {
    if (!(count > 0)) return;
    var shown = count > 99 ? "99+" : String(count);
    each("[data-cart-link]", function (a) {
      a.hidden = false;
      a.setAttribute("aria-label", (a.getAttribute("data-label") || "").replace("{n}", shown));
      var c = a.querySelector("[data-cart-count]");
      if (c) c.textContent = shown;
    });
    each("[data-cart-mobile]", function (a) {
      a.hidden = false;
      a.textContent = (a.getAttribute("data-label") || "").replace("{n}", shown);
    });
  }
  if (window.fetch) {
    each("form[data-cart-add]", function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var btn = form.querySelector("button");
        if (btn) btn.disabled = true;
        var body = new URLSearchParams();
        each_in(form, "input[type=hidden]", function (i) { body.set(i.name, i.value); });
        fetch(form.action, {
          method: "POST",
          credentials: "same-origin",
          headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString()
        }).then(function (r) { return r.json().then(function (j) { return { status: r.status, json: j }; }); })
          .then(function (res) {
            var j = res.json || {};
            var d = function (k) { return form.getAttribute("data-" + k) || ""; };
            if (j.ok) {
              showCount(j.count);
              if (btn) { btn.textContent = d("done-label"); btn.classList.add("add--on"); btn.disabled = false; }
              toast(j.result === "already" ? d("already") : d("added"), d("cart-href"), d("view"));
            } else {
              if (btn) btn.disabled = false;
              toast(j.result === "full" ? d("full") : j.result === "busy" ? d("busy") : d("unavailable"));
            }
          })
          .catch(function () { form.submit(); });
      });
    });
  }
  function each_in(root, sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); }
})();
