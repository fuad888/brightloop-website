(function () {
  var home = document.querySelector(".home-3d");
  if (!home) return;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches && matchMedia("(min-width: 821px)").matches;
  if (!fine) return;

  // ---------- custom magnetic cursor: a small ring that stands in for the loop itself ----------
  var cursorDot = document.createElement("div");
  var cursorRing = document.createElement("div");
  cursorDot.id = "cursorDot";
  cursorRing.id = "cursorRing";
  cursorDot.setAttribute("aria-hidden", "true");
  cursorRing.setAttribute("aria-hidden", "true");
  document.body.appendChild(cursorRing);
  document.body.appendChild(cursorDot);

  var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; });
  (function tick() {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    cursorRing.style.transform = "translate(" + rx + "px, " + ry + "px) translate(-50%,-50%)";
    cursorDot.style.transform = "translate(" + mx + "px, " + my + "px) translate(-50%,-50%)";
    requestAnimationFrame(tick);
  })();
  document.querySelectorAll(".home-3d a, .home-3d button, .home-3d .glass-card, .home-3d .pricing-pill").forEach(function (el) {
    el.addEventListener("pointerenter", function () { cursorRing.classList.add("hover"); });
    el.addEventListener("pointerleave", function () { cursorRing.classList.remove("hover"); });
  });
  addEventListener("pointerleave", function () { cursorRing.classList.add("hidden"); cursorDot.classList.add("hidden"); });
  addEventListener("pointerenter", function () { cursorRing.classList.remove("hidden"); cursorDot.classList.remove("hidden"); });

  // ---------- magnetic pull: buttons lean toward the cursor ----------
  document.querySelectorAll(".home-3d .btn").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      var px = e.clientX - (r.left + r.width / 2), py = e.clientY - (r.top + r.height / 2);
      el.style.transform = "translate(" + px * 0.25 + "px, " + py * 0.25 + "px)";
    });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  });

  // ---------- cards and pricing pills: cursor-following tilt + spotlight ----------
  document.querySelectorAll(".home-3d .glass-card, .home-3d .pricing-pill").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", px * 100 + "%");
      el.style.setProperty("--my", py * 100 + "%");
      el.style.setProperty("--rx", (0.5 - py) * 6 + "deg");
      el.style.setProperty("--ry", (px - 0.5) * 8 + "deg");
      el.style.setProperty("--ty", "-4px");
    });
    el.addEventListener("pointerleave", function () {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.style.setProperty("--ty", "0px");
    });
  });

  // ---------- magnetic letters: the hero headline leans away from the cursor as it passes ----------
  document.querySelectorAll(".home-3d .hero-title .line").forEach(function (line) {
    var text = line.textContent;
    line.innerHTML = text.split(" ").map(function (word) {
      return word && '<span class="magWord">' + word.replace(/(.)/g, '<span class="magLetter">$1</span>') + "</span>";
    }).join(" ");
  });
  var letters = [].slice.call(document.querySelectorAll(".home-3d .hero-title .magLetter"));
  if (letters.length) {
    document.querySelector(".home-3d .hero-title").addEventListener("pointermove", function (e) {
      letters.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        var dist = Math.hypot(dx, dy);
        var pull = Math.max(0, 1 - dist / 80);
        el.style.transform = pull > 0 ? "translate(" + -dx * pull * 0.35 + "px, " + -dy * pull * 0.35 + "px)" : "";
      });
    });
    document.querySelector(".home-3d .hero-title").addEventListener("pointerleave", function () {
      letters.forEach(function (el) { el.style.transform = ""; });
    });
  }
})();
