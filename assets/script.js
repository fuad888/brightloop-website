(function () {
  var FORM_ENDPOINT = "https://formsubmit.co/ajax/office@brightloop.live";

  var header = document.getElementById("siteHeader");
  var menuBtn = document.getElementById("menuBtn");
  var navLinks = document.getElementById("navLinks");

  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 10);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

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

  // Pricing buttons preselect the plan in the contact form.
  var serviceSelect = document.getElementById("serviceSelect");
  document.querySelectorAll("[data-plan]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      serviceSelect.value = btn.getAttribute("data-plan");
    });
  });

  var form = document.getElementById("contactForm");
  var note = document.getElementById("formNote");
  var submitBtn = document.getElementById("formSubmit");

  function setNote(text, kind) {
    note.textContent = text;
    note.classList.toggle("error", kind === "error");
    note.classList.toggle("success", kind === "success");
  }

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
      language: BL.lang(),
      _subject: "BrightLoop inquiry: " + data.get("service") + " (" + data.get("name").trim() + ")",
      _replyto: data.get("email").trim(),
      _template: "table"
    };

    submitBtn.disabled = true;
    setNote(BL.t("form.sending"));

    fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (body) { return { ok: res.ok, body: body }; }); })
      .then(function (r) {
        if (r.ok && String(r.body.success) === "true") {
          form.reset();
          setNote(BL.t("form.sent"), "success");
        } else {
          setNote(BL.t("form.failed"), "error");
        }
      })
      .catch(function () { setNote(BL.t("form.failed"), "error"); })
      .finally(function () { submitBtn.disabled = false; });
  });

  form.addEventListener("input", function (e) {
    e.target.classList.remove("invalid");
  });

  // i18n restores the default note text on a language switch; drop any status styling with it.
  document.addEventListener("bl:langchange", function () {
    note.classList.remove("error", "success");
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
