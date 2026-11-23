(function () {
  var FORM_ENDPOINT = "/api/contact";

  var header = document.getElementById("siteHeader");
  var menuBtn = document.getElementById("menuBtn");
  var navLinks = document.getElementById("navLinks");

  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 10);
  }
  if (!header.hasAttribute("data-solid")) {
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function setMenu(open) {
    header.classList.toggle("nav-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  menuBtn.addEventListener("click", function () {
    setMenu(!header.classList.contains("nav-open"));
  });
  navLinks.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setMenu(false);
  });

  // Language menu: close on outside click or Escape.
  var langMenu = document.getElementById("langMenu");
  if (langMenu) {
    document.addEventListener("click", function (e) {
      if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && langMenu.open) langMenu.open = false;
    });
  }

  // Scroll reveal, staggered per batch of elements entering together.
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var i = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.style.transitionDelay = (i++ * 90) + "ms";
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  // 3D tilt on service cards (mouse only).
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (canHover && !reduceMotion) {
    document.querySelectorAll(".tilt").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform =
          "perspective(1000px) rotate(var(--r)) rotateX(" + (-y * 8) + "deg) rotateY(" + (x * 10) + "deg) translateY(-4px)";
      });
      card.addEventListener("pointerleave", function () {
        card.style.transform = "";
      });
    });
  }

  // A plan preselected via ?plan= is rendered server-side on /contact (hidden field + note),
  // so no client-side preselection is needed here any more.

  var form = document.getElementById("contactForm");
  if (form) {
    var note = document.getElementById("formNote");
    var submitBtn = document.getElementById("formSubmit");

    var setNote = function (text, kind) {
      note.textContent = text;
      note.classList.toggle("error", kind === "error");
      note.classList.toggle("success", kind === "success");
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstInvalid = null;
      form.querySelectorAll("[required]").forEach(function (field) {
        var ok = field.checkValidity() && field.value.trim() !== "";
        field.classList.toggle("invalid", !ok);
        if (!ok && !firstInvalid) firstInvalid = field;
      });
      if (firstInvalid) {
        setNote(BL.t("form.invalid"), "error");
        firstInvalid.focus();
        return;
      }

      var data = new FormData(form);
      if (data.get("_honey")) return;

      var payload = {
        name: data.get("name").trim(),
        email: data.get("email").trim(),
        service: data.get("service"),
        message: data.get("message").trim(),
        language: BL.lang()
      };

      submitBtn.disabled = true;
      setNote(BL.t("form.sending"));

      var send = function (token) {
        if (token) payload.turnstile = token;
        fetch(FORM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        })
          .then(function (res) { return res.json().catch(function () { return {}; }).then(function (body) { return { ok: res.ok, body: body }; }); })
          .then(function (r) {
            if (r.ok && r.body.ok === true) {
              form.reset();
              setNote(BL.t("form.sent"), "success");
              if (BL.track) BL.track("Lead");
            } else {
              var key = r.body.error === "invalid" ? "form.invalid" : r.body.error === "captcha" ? "form.captcha" : "form.failed";
              setNote(BL.t(key), "error");
            }
          })
          .catch(function () { setNote(BL.t("form.failed"), "error"); })
          .finally(function () { submitBtn.disabled = false; });
      };

      if (BL.data && BL.data.turnstile) {
        BL.turnstileToken(document.getElementById("contactTurnstile"), "contact", function (token) {
          if (!token) {
            setNote(BL.t("form.captcha"), "error");
            submitBtn.disabled = false;
            return;
          }
          send(token);
        });
      } else {
        send(null);
      }
    });

    form.addEventListener("input", function (e) {
      e.target.classList.remove("invalid");
    });
  }

  // "Show all questions" on a collapsed FAQ list (e.g. /pricing's general FAQ): every item is
  // already in the DOM (hidden), so this only removes the hidden attribute, nothing is fetched.
  document.querySelectorAll("[data-faq-show-all]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var list = btn.parentElement ? btn.parentElement.querySelector("[data-faq-list]") : null;
      if (list) list.querySelectorAll("[hidden]").forEach(function (el) { el.removeAttribute("hidden"); });
      btn.remove();
    });
  });

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
