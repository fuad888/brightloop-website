// New Year 2027: flying Santa, falling snow and a gift wheel. Texts and gifts arrive in #ny-data
// (src/content/new-year.ts); the spin and the claim go to /api/new-year (src/newyear.ts). No inline styles
// or handlers, so the strict CSP stays as it is.
(function () {
  "use strict";

  var dataEl = document.getElementById("ny-data");
  if (!dataEl) return;
  var data = JSON.parse(dataEl.textContent);
  if (Date.now() >= data.endsAt) return;
  var T = data.t;
  var gifts = data.gifts;
  var SEG = 360 / gifts.length;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var OFF_KEY = "bl_ny_off", DEVICE_KEY = "bl_ny_dev", CODE_KEY = "bl_ny_code";
  var memory = {};
  function load(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return memory[key] || null; }
  }
  function save(key, value) {
    memory[key] = value;
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode: kept for this page only */ }
  }

  var off = load(OFF_KEY) === "1";
  /** Calm = nothing moves on its own: reduced motion, or the visitor pressed the stop button. */
  var calm = function () { return reduced || off; };

  var R = Math.random;
  function el(tag, cls, parent) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (parent) parent.appendChild(node);
    return node;
  }
  function text(tag, cls, parent, content) {
    var node = el(tag, cls, parent);
    node.textContent = content;
    return node;
  }
  function svg(cls, viewBox, inner, parent) {
    var holder = el("div");
    holder.innerHTML = '<svg class="' + cls + '" viewBox="' + viewBox + '" aria-hidden="true" focusable="false">' + inner + "</svg>";
    var node = holder.firstChild;
    if (parent) parent.appendChild(node);
    return node;
  }

  /* ---------- Santa, sleigh and reindeer ---------- */

  var INK = "#35192a";
  function limb(d, colour, width) {
    var w = width || 9;
    var line = ' fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<path d="' + d + '" stroke="' + INK + '" stroke-width="' + (w + 5) + '"' + line + '<path d="' + d + '" stroke="' + colour + '" stroke-width="' + w + '"' + line;
  }
  function hoof(x, y, x2, y2) {
    return '<path d="M' + x + " " + y + " L" + x2 + " " + y2 + '" stroke="#241020" stroke-width="12" stroke-linecap="round"/>';
  }
  function swing(cx, cy, a, b, delay) {
    var at = " " + cx + " " + cy;
    return '<animateTransform attributeName="transform" type="rotate" values="' + a + at + ";" + b + at + ";" + a + at + '" dur="1s" begin="-' + delay + 's" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1" keyTimes="0;.5;1"/>';
  }
  function path(d, attrs) { return '<path d="' + d + '" ' + attrs + "/>"; }

  function deer(x, y, scale, delay) {
    var antler = "M56 -58 C52 -78 58 -96 76 -104 M57 -80 L72 -86 M63 -95 L60 -110 M76 -104 L90 -101 M76 -104 L82 -116";
    var front = "M50 -58 C42 -74 28 -82 8 -86 M38 -74 L46 -92 M26 -81 L26 -100 M8 -86 L-6 -80 M8 -86 L0 -101";
    var stroked = function (d, colour, w) { return path(d, 'fill="none" stroke="' + colour + '" stroke-width="' + w + '" stroke-linecap="round"'); };
    var edge = 'stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round"';
    return '<g transform="translate(' + x + " " + y + ") scale(" + scale + ')"><g><animateTransform attributeName="transform" type="translate" values="0 -5;0 5;0 -5" dur="2s" begin="-' + delay * 2 + 's" repeatCount="indefinite"/>' +
      "<g>" + swing(28, 6, -12, 14, delay + 0.1) + limb("M28 6 Q42 24 54 28 L74 17", "#7a4336", 8) + hoof(73, 17, 80, 14) + "</g>" +
      "<g>" + swing(-32, 6, 14, -12, delay + 0.1) + limb("M-32 6 Q-42 30 -52 34 L-70 48", "#7a4336", 8) + hoof(-69, 47, -76, 52) + "</g>" +
      stroked(antler, INK, 11) + stroked(antler, "#b7834f", 6) +
      path("M-50 -10 C-64 -20 -74 -8 -66 -2 C-60 3 -52 0 -48 -2Z", 'fill="#6b372f" stroke="' + INK + '" stroke-width="2.5"') +
      path("M-52 -6 C-46 -26 -18 -22 4 -19 C20 -18 22 -38 46 -54 L68 -36 C58 -22 58 2 40 13 C24 24 -24 22 -40 17 C-54 12 -57 3 -52 -6Z", 'fill="url(#ny-fur)" ' + edge) +
      path("M-38 12 C-14 20 18 18 40 8 C30 22 -12 26 -38 12Z", 'fill="#e3b08a" opacity=".65"') +
      path("M-42 -9 C-30 -18 -10 -16 6 -13", 'stroke="#f0c29a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"') +
      path("M46 -55 C56 -66 76 -60 84 -50 C96 -46 106 -40 105 -31 C104 -22 92 -21 83 -24 C72 -23 62 -28 54 -32 C44 -37 40 -48 46 -55Z", 'fill="url(#ny-fur)" ' + edge) +
      '<ellipse cx="91" cy="-31" rx="13" ry="8.5" fill="#e7b793"/><ellipse cx="102" cy="-35" rx="5" ry="5.5" fill="#3b1a22"/><circle cx="100.5" cy="-37" r="1.5" fill="#fff" opacity=".8"/>' +
      path("M84 -26 Q93 -22 100 -27", 'stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"') +
      '<circle cx="71" cy="-46" r="3.4" fill="#22101a"/><circle cx="72.3" cy="-47.4" r="1.1" fill="#fff"/>' +
      path("M63 -52 Q71 -57 79 -51", 'stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"') +
      path("M52 -54 C38 -68 26 -66 24 -60 C32 -50 42 -46 52 -47Z", 'fill="#b97752" stroke="' + INK + '" stroke-width="2.5"') +
      path("M46 -54 C38 -61 32 -61 30 -59 C36 -54 40 -52 46 -51Z", 'fill="#e8b0a0"') +
      stroked(front, INK, 12) + stroked(front, "#e8b67a", 7) +
      limb("M34 -34 C40 -20 46 -8 58 -5", "#c92f42", 7) +
      '<circle cx="52" cy="1" r="6.5" fill="url(#ny-gold)" stroke="' + INK + '" stroke-width="2"/><circle cx="52" cy="3" r="1.6" fill="' + INK + '"/>' +
      "<g>" + swing(34, 8, 14, -14, delay) + limb("M34 8 Q42 32 52 38 L78 36", "#b26c45") + hoof(77, 36, 85, 34) + "</g>" +
      "<g>" + swing(-38, 4, -14, 12, delay) + limb("M-38 4 Q-30 30 -44 42 L-60 60", "#b26c45") + hoof(-59, 59, -65, 65) + "</g>" +
      "</g></g>";
  }

  function gradient(id, x2, y2, stops) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + x2 + '" y2="' + y2 + '">' +
      stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] !== undefined ? ' stop-opacity="' + s[2] + '"' : "") + "/>"; }).join("") +
      "</linearGradient>";
  }
  function spark(x, y, r, delay) {
    return '<path d="M' + x + " " + (y - r) + " Q" + x + " " + y + " " + (x + r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y + r) + " Q" + x + " " + y + " " + (x - r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y - r) + 'Z" fill="#ffe9ad"><animate attributeName="opacity" values="1;.15;1" dur="1.6s" begin="-' + delay + 's" repeatCount="indefinite"/></path>';
  }
  function rein(d) {
    return path(d, 'fill="none" stroke="' + INK + '" stroke-width="5"') + path(d, 'fill="none" stroke="#f1c46b" stroke-width="2.4"');
  }

  function santaArt() {
    var fold = 'fill="none" stroke-linecap="round"';
    return "<defs>" +
      gradient("ny-fur", 0, 1, [["0", "#d99a6c"], [".55", "#b56f48"], ["1", "#884a37"]]) +
      gradient("ny-gold", 0, 1, [["0", "#fff0b0"], [".5", "#f0b143"], ["1", "#a86a18"]]) +
      gradient("ny-slg", ".2", 1, [["0", "#d8505c"], [".5", "#a82f47"], ["1", "#5f1a34"]]) +
      gradient("ny-coat", 1, 1, [["0", "#ee6660"], [".5", "#c9363f"], ["1", "#8b2035"]]) +
      gradient("ny-bag", 1, 1, [["0", "#5c9a85"], [".6", "#356b63"], ["1", "#1f4448"]]) +
      gradient("ny-trail", 1, 0, [["0", "#ffe29a", 0], ["1", "#ffe29a", 0.75]]) +
      "</defs>" +
      path("M-150 280 Q-60 262 46 250 M-120 250 Q-40 240 44 228 M-90 298 Q0 286 66 272", 'stroke="url(#ny-trail)" stroke-width="3" ' + fold) +
      rein("M200 158 C250 200 320 196 396 184") + rein("M398 182 C450 180 505 160 558 132") + rein("M560 130 C610 124 650 102 698 76") +
      '<g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
      path("M76 208 C46 196 48 156 76 148 C70 134 86 126 98 138 C104 124 124 130 116 147 C146 154 150 194 128 210Z", 'fill="url(#ny-bag)"') +
      path("M76 148 Q96 160 116 147 M70 176 Q78 162 92 166 M108 170 Q124 174 126 192", 'stroke="#8fc2a8" stroke-width="3" ' + fold) +
      '<rect x="64" y="128" width="26" height="24" rx="4" fill="url(#ny-gold)" transform="rotate(-18 77 140)"/>' +
      path("M71 130 L81 153 M65 144 L89 136", 'stroke="#a82f47" stroke-width="4"') +
      path("M112 214 C108 180 118 156 144 154 C168 154 176 178 174 214Z", 'fill="url(#ny-coat)"') +
      path("M130 160 C138 176 150 182 164 172", 'stroke="#fff2e2" stroke-width="9" ' + fold) +
      '<circle cx="130" cy="143" r="11" fill="#f7eadc"/><circle cx="148" cy="138" r="18" fill="#f2bd9a"/>' +
      path("M134 143 C126 162 138 178 152 176 C158 186 172 178 170 168 C182 164 178 148 167 146 C160 154 148 152 143 141Z", 'fill="#fff4e6"') +
      path("M154 147 C160 140 172 141 176 148 C168 154 160 153 154 147Z", 'fill="#fff9f0"') +
      '<circle cx="166" cy="140" r="6" fill="#ea8d7f" stroke-width="2"/><circle cx="156" cy="133" r="2.6" fill="' + INK + '" stroke="none"/>' +
      path("M149 127 Q157 122 165 128", 'stroke="#fff4e6" stroke-width="4" ' + fold) +
      path("M130 127 C124 104 146 92 162 100 C170 104 172 114 170 122 C156 116 142 118 130 127Z", 'fill="url(#ny-coat)"') +
      path("M134 108 C118 104 106 114 104 130 C114 124 122 126 130 130Z", 'fill="url(#ny-coat)"') +
      path("M128 129 Q148 112 172 123", 'stroke="' + INK + '" stroke-width="15" ' + fold) +
      path("M128 129 Q148 112 172 123", 'stroke="#fff4e6" stroke-width="10" ' + fold) +
      '<circle cx="103" cy="134" r="9" fill="#fff4e6"/></g>' +
      limb("M148 176 C160 182 174 174 190 163", "#c9363f", 17) + limb("M188 165 L192 162", "#fff4e6", 16) +
      '<circle cx="200" cy="157" r="8.5" fill="#4a2436" stroke="' + INK + '" stroke-width="3"/>' +
      path("M38 198 C46 186 64 194 74 206 C112 222 170 214 200 190 C216 176 226 158 240 164 C254 172 244 188 232 184 C230 222 208 244 182 246 L88 249 C60 246 46 226 38 198Z", 'fill="url(#ny-slg)" stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round"') +
      path("M44 201 C70 224 148 236 200 201 C214 190 224 172 238 172", 'stroke="url(#ny-gold)" stroke-width="5" ' + fold) +
      path("M66 231 C104 244 160 244 200 225", 'stroke="#f0b143" stroke-width="2" fill="none" opacity=".8"') +
      path("M54 206 C70 216 90 222 112 224", 'stroke="#ff9a96" stroke-width="3" opacity=".55" ' + fold) +
      spark(145, 233, 10, 0.3) +
      limb("M84 248 L76 270", "#c58a3c", 6) + limb("M172 246 L180 264", "#c58a3c", 6) +
      limb("M62 254 C44 258 46 278 68 278 L196 264 C222 260 236 248 228 237 C222 230 212 236 217 243", "#f0b143", 7) +
      deer(346, 192, 1, 0) + deer(516, 140, 0.86, 0.3) + deer(668, 88, 0.73, 0.6) +
      spark(300, 110, 11, 0.2) + spark(600, 230, 8, 0.9) + spark(250, 70, 6, 1.2) + spark(480, 40, 9, 0.5) +
      '<ellipse class="ny-hit" cx="130" cy="200" rx="115" ry="85"/>';
  }

  /* ---------- Canvas: snow, sleigh sparkle and the gift burst ---------- */

  var canvas = null, g = null, W = 0, H = 0, flakes = [], parts = [], sprites = null;

  function wrapSprite(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">' + inner + "</svg>";
  }
  function dataUri(source) { return "data:image/svg+xml," + encodeURIComponent(source); }
  function giftBox(a, b, c, r1, r2) {
    return wrapSprite("<defs>" + gradient("f", 1, 1, [["0", a], ["1", b]]) + gradient("r", 1, 0, [["0", r2], [".45", r1], ["1", r2]]) + "</defs>" +
      '<path d="M10 27 L32 34 V60 L10 51Z" fill="url(#f)"/><path d="M32 34 L54 27 V51 L32 60Z" fill="' + c + '"/><path d="M18 30 L24 32 V57 L18 54Z M40 32 L46 30 V54 L40 57Z" fill="url(#r)"/><path d="M7 20 L32 12 L57 20 L32 29Z" fill="' + a + '"/><path d="M7 20 L32 29 V37 L7 28Z" fill="' + b + '"/><path d="M32 29 L57 20 V28 L32 37Z" fill="' + c + '"/><path d="M17 23.5 L23 25.6 V33.6 L17 31.5Z M41 25.6 L47 23.5 V31.5 L41 33.6Z" fill="url(#r)"/><path d="M32 19 C20 4 8 11 16 17 C21 21 27 21 32 19 C44 4 56 11 48 17 C43 21 37 21 32 19Z" fill="url(#r)" stroke="' + r2 + '" stroke-width="1"/><ellipse cx="32" cy="18.5" rx="4" ry="3.5" fill="' + r1 + '"/>');
  }

  function makeSprites() {
    var wrap = wrapSprite, box = giftBox;
    var ball = function (a, b) {
      return wrap('<defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient></defs><rect x="26" y="7" width="12" height="9" rx="2" fill="#f0b143"/><circle cx="32" cy="8" r="4" fill="none" stroke="#ffe29a" stroke-width="2"/><circle cx="32" cy="37" r="23" fill="url(#g)"/><path d="M10 38 Q21 30 32 38 T54 38" fill="none" stroke="#ffe9ad" stroke-width="2.5" opacity=".85"/><ellipse cx="23" cy="27" rx="6" ry="4" transform="rotate(-35 23 27)" fill="#fff" opacity=".65"/>');
    };
    var star = wrap("<defs>" + gradient("g", 1, 1, [["0", "#fff6c4"], [".5", "#ffc53d"], ["1", "#b56f0c"]]) + '</defs><path d="M32 3 L40 23 L62 25 L45 39 L51 60 L32 48 L13 60 L19 39 L2 25 L24 23Z" fill="url(#g)" stroke="#8a5207" stroke-width="1.5" stroke-linejoin="round"/>');
    return [
      box("#ff6b76", "#c0172f", "#8c0a22", "#ffe9a6", "#d99424"), box("#46d69a", "#12875a", "#0a5c3e", "#fff0c0", "#e0a02a"),
      box("#7aa2ff", "#2f4fc4", "#1d3389", "#ffd4dd", "#e0506e"), box("#fff8ea", "#e6cfa4", "#c2a66f", "#ff6b76", "#a50f2a"),
      ball("#ff5f6d", "#7e0520"), ball("#59d9ff", "#0b4a86"), ball("#ffcf55", "#8a5200"), star,
    ].map(function (source) {
      var img = new Image();
      img.src = dataUri(source);
      return img;
    });
  }

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var widthChanged = window.innerWidth !== W;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * d;
    canvas.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    // Phones resize on every address-bar slide; keep the flakes unless the width really changed.
    if (widthChanged) {
      flakes = [];
      for (var i = 0, n = Math.round(Math.min(110, W / 9)); i < n; i++) flakes.push({ x: R() * W, y: R() * H, r: R() * R() * 2.2 + 0.7, p: R() * 6 });
    }
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = el("canvas", "ny-fx", document.body);
    canvas.setAttribute("aria-hidden", "true");
    g = canvas.getContext("2d");
    sprites = makeSprites();
    resize();
  }

  function burst(x, y, count, power) {
    var colours = ["#ffd66b", "#fff2c2", "#ff6b76", "#59d9ff"];
    for (var i = 0; i < count; i++) {
      var angle = R() * 6.283, v = R() * power + 2, foil = i % 3 === 0;
      parts.push({
        x: x, y: y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 4, a: R() * 6, va: R() * 0.2 - 0.1, f: R() * 6,
        s: foil ? 4 + R() * 4 : R() < 0.25 ? 44 + R() * 14 : 22 + R() * 16,
        img: foil ? null : sprites[(R() * sprites.length) | 0], c: colours[(R() * 4) | 0], l: 1.15 + R() * 0.4,
      });
    }
    wake();
  }

  function drawParts(k) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.x += p.vx * k; p.y += p.vy * k; p.a += p.va * k; p.f += 0.18 * k;
      if (!p.star) { p.vy += 0.2 * k; p.vx *= Math.pow(0.985, k); p.vy *= Math.pow(0.99, k); }
      p.l -= 0.014 * k;
      if (p.l <= 0 || p.y > H + 80) { parts.splice(i, 1); continue; }
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.a);
      g.globalAlpha = Math.min(1, p.l);
      if (p.img) {
        g.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
      } else if (p.star) {
        var r = p.s;
        g.fillStyle = p.c;
        g.beginPath();
        g.moveTo(0, -r);
        g.quadraticCurveTo(0, 0, r, 0); g.quadraticCurveTo(0, 0, 0, r); g.quadraticCurveTo(0, 0, -r, 0); g.quadraticCurveTo(0, 0, 0, -r);
        g.fill();
      } else {
        g.scale(Math.cos(p.f), 1);
        g.fillStyle = p.c;
        g.fillRect(-p.s, -p.s * 0.45, p.s * 2, p.s * 0.9);
      }
      g.restore();
    }
  }

  var raf = 0, last = 0, tick = 0, sinceSpark = 0;
  function frame(now) {
    var k = Math.max(0, Math.min(3, (now - last) / 16.7));
    last = now;
    tick += k;
    g.clearRect(0, 0, W, H);
    if (!calm()) {
      g.fillStyle = "rgba(255,255,255,.6)";
      g.beginPath();
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += (0.25 + f.r * 0.28) * k;
        f.x += Math.sin(tick / 60 + f.p) * 0.35 * k;
        if (f.y > H + 4) { f.y = -4; f.x = R() * W; }
        g.moveTo(f.x + f.r, f.y);
        g.arc(f.x, f.y, f.r, 0, 7);
      }
      g.fill();
      fly(k);
    }
    drawParts(k);
    raf = !calm() || parts.length ? window.requestAnimationFrame(frame) : 0;
    if (!raf) g.clearRect(0, 0, W, H);
  }
  function wake() {
    if (raf) return;
    last = window.performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  /* ---------- The flying sleigh ---------- */

  var sled = null, art = null, x = 0, y = 0, hover = false, focused = false, state = "idle";
  var banner = document.getElementById("consentBanner");
  // window.innerHeight, not H: H stays 0 until the canvas exists, and it never does while nothing moves.
  var bannerTop = function () { return banner && !banner.hidden ? banner.getBoundingClientRect().top : window.innerHeight; };

  function place() { sled.style.transform = "translate(" + x + "px," + y + "px)"; }
  // Below the header, above the chat button and the cookie banner (both also sit on a higher layer).
  function altitude(h) {
    return Math.max(72, Math.min(bannerTop() - h - 8, H - h - 96, H * 0.46 + Math.sin(x / 230) * H * 0.14));
  }

  function fly(k) {
    if (!sled || state !== "idle" || hover || focused) return;
    var w = sled.offsetWidth, h = sled.offsetHeight;
    x += Math.max(0.7, W / 850) * k;
    if (x > W + 40) x = -w - 40;
    y = altitude(h);
    place();
    sinceSpark += k;
    if (sinceSpark >= 5) {
      sinceSpark = 0;
      parts.push({ x: x + w * 0.06, y: y + h * (0.8 + R() * 0.18), vx: -1 - R(), vy: R() * 0.5, a: 0, va: 0.05, f: 0, s: 3 + R() * 4, img: null, star: true, c: "#ffe9ad", l: 0.9 });
    }
  }

  function addSled() {
    if (sled) return;
    sled = el("div", "ny-sled", document.body);
    art = svg("ny-art", "0 0 760 290", santaArt(), sled);
    var bubble = text("button", "ny-bubble", sled, T.bubble);
    bubble.type = "button";
    bubble.setAttribute("aria-label", T.openLabel);
    bubble.addEventListener("click", open);
    var hit = art.querySelector(".ny-hit");
    hit.addEventListener("click", open);
    // Stops while pointed at or focused, so it is easy to catch.
    [hit, bubble].forEach(function (node) {
      node.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hover = true; });
      node.addEventListener("pointerleave", function () { hover = false; });
    });
    bubble.addEventListener("focus", function () {
      focused = true;
      if (x < 8 || x > W - sled.offsetWidth * 0.4) { x = 8; place(); }
    });
    bubble.addEventListener("blur", function () { focused = false; });
    x = Math.max(4, (W - sled.offsetWidth) * 0.15);
    y = altitude(sled.offsetHeight);
    place();
  }

  function start() {
    ensureCanvas();
    addSled();
    wake();
  }
  function stop() {
    if (sled) { sled.remove(); sled = null; art = null; hover = false; focused = false; }
    parts = [];
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (g) g.clearRect(0, 0, W, H);
  }

  /* ---------- Corner controls: stop/show, and a still way to the wheel ---------- */

  var dock = el("div", "ny-dock", document.body);
  var gift = text("button", "ny-gift", dock, T.bubble);
  gift.type = "button";
  gift.setAttribute("aria-label", T.openLabel);
  gift.addEventListener("click", open);
  var toggle = reduced ? null : el("button", "ny-toggle", dock);

  function paintDock() {
    // While Santa flies he is the way in; the gift button replaces him when nothing moves.
    gift.hidden = !calm();
    if (!toggle) return;
    toggle.type = "button";
    var label = off ? T.show : T.hide;
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (off ? '<path d="M8 5l11 7-11 7z"/>' : '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>') + "</svg>";
  }
  function placeDock() {
    var top = bannerTop();
    dock.style.bottom = top < window.innerHeight ? window.innerHeight - top + 8 + "px" : "";
  }
  if (toggle) {
    toggle.addEventListener("click", function () {
      off = !off;
      save(OFF_KEY, off ? "1" : "0");
      if (off) stop(); else start();
      paintDock();
    });
  }

  /* ---------- Gift box and wheel ---------- */

  var ui = null, timers = [], opener = null, inerted = [];
  /** What the server holds for this visitor: the won gift (index, -1 = none yet) and whether it is claimed. */
  var mine = { i: -1, claimed: false };
  /** Grows on every close, so late answers from an earlier opening are ignored. */
  var visit = 0;

  function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
  function lang() { return document.documentElement.lang || "en"; }

  function api(path, post, body) {
    return window.fetch("/api/new-year" + path, {
      method: post ? "POST" : "GET",
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (res) {
      return res.json().then(function (json) { return { status: res.status, data: json }; });
    }).catch(function () { return { status: 0, data: {} }; });
  }
  function giftIndex(id) {
    for (var i = 0; i < gifts.length; i++) if (gifts[i].id === id) return i;
    return -1;
  }

  function boxArt() {
    var sat = 'fill="url(#ny-sat)"';
    var bow = sat + ' stroke="#8f4300" stroke-width="1.5"';
    return "<defs>" +
      gradient("ny-bl", 1, 1, [["0", "#3b63d6"], [".6", "#213f9c"], ["1", "#14276b"]]) +
      gradient("ny-br", 1, 1, [["0", "#1c2f70"], ["1", "#0a1234"]]) +
      gradient("ny-bt", 1, 1, [["0", "#6f91f2"], ["1", "#2b4fbf"]]) +
      gradient("ny-sat", 1, 0, [["0", "#b85a08"], [".3", "#ff9d2e"], [".5", "#ffe4b8"], [".7", "#f58a14"], ["1", "#8f4300"]]) +
      '<radialGradient id="ny-glow"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ff9d2e" stop-opacity=".8"/><stop offset="1" stop-color="#ff9d2e" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="120" cy="236" rx="100" ry="13" fill="#000" opacity=".45"/>' +
      path("M36 112 L120 140 V236 L36 202Z", 'fill="url(#ny-bl)"') + path("M120 140 L204 112 V202 L120 236Z", 'fill="url(#ny-br)"') +
      path("M66 122 L90 130 V224 L66 214Z", sat) + path("M150 130 L174 122 V214 L150 224Z", sat + ' opacity=".85"') +
      path("M36 112 L120 140 L204 112 L120 86Z", 'fill="#070d26"') +
      '<ellipse class="ny-glow" cx="120" cy="108" rx="96" ry="50" fill="url(#ny-glow)"/><g class="ny-lid">' +
      path("M24 90 L120 58 L216 90 L120 122Z", 'fill="url(#ny-bt)"') + path("M24 90 L120 122 V150 L24 118Z", 'fill="url(#ny-bl)"') + path("M120 122 L216 90 V118 L120 150Z", 'fill="url(#ny-br)"') +
      path("M24 90 L120 122 L216 90", 'fill="none" stroke="#a9c0ff" stroke-width="2" opacity=".7"') +
      path("M60 102 L84 110 V138 L60 130Z M156 110 L180 102 V130 L156 138Z", sat) + path("M60 102 L156 70 L180 78 L84 110Z M156 102 L60 70 L84 62 L180 94Z", sat + ' opacity=".92"') +
      path("M118 84 C106 100 92 108 74 110 L82 96 C96 96 106 90 114 80Z M122 84 C134 100 148 108 166 110 L158 96 C144 96 134 90 126 80Z", bow) +
      path("M120 82 C92 30 40 34 48 62 C54 88 96 92 120 82Z M120 82 C148 30 200 34 192 62 C186 88 144 92 120 82Z", bow) +
      path("M114 77 C94 48 64 46 64 62 C66 76 94 80 114 77Z M126 77 C146 48 176 46 176 62 C174 76 146 80 126 77Z", 'fill="#8f4300" opacity=".75"') +
      '<ellipse cx="120" cy="80" rx="17" ry="13" ' + bow + "/></g>";
  }

  function garlandArt() {
    var out = "", i, k, x0, y0;
    var height = function (px) { return 40 + Math.sin(((px - 8) / 464) * Math.PI * 3) * 9; };
    for (i = 0; i <= 46; i++) {
      x0 = 8 + i * 10.1;
      y0 = height(x0);
      for (k = 0; k < 5; k++) {
        var a = ((k * 72 + i * 37) * Math.PI) / 180;
        out += path("M" + x0 + " " + y0 + " q" + (Math.cos(a) * 8 - 3) + " " + Math.sin(a) * 8 + " " + Math.cos(a) * 17 + " " + Math.sin(a) * 13, 'stroke="' + ["#1f6b4a", "#2f8a5c", "#16503a"][(i + k) % 3] + '" stroke-width="3.5" fill="none" stroke-linecap="round"');
      }
    }
    [[30, "#ff9d2e", "#8f4300"], [84, "#ffe08a", "#8a5200"], [350, "#6f91f2", "#14276b"], [392, "#ff9d2e", "#8f4300"]].forEach(function (b, n) {
      var by = height(b[0]);
      out += '<radialGradient id="ny-gb' + n + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="' + b[1] + '"/><stop offset="1" stop-color="' + b[2] + '"/></radialGradient>' +
        path("M" + b[0] + " " + by + " v14", 'stroke="#e8b84d" stroke-width="1.5"') +
        '<rect x="' + (b[0] - 4) + '" y="' + (by + 12) + '" width="8" height="6" fill="#f0b143"/><circle cx="' + b[0] + '" cy="' + (by + 29) + '" r="13" fill="url(#ny-gb' + n + ')"/>';
    });
    return out;
  }

  // Snow lying along the bottom of the card.
  function driftArt() {
    return path("M0 40 V22 C40 6 82 34 132 22 C176 10 204 28 250 24 C300 20 322 6 368 18 C406 28 430 14 450 12 V40Z", 'fill="#dbe7ff" opacity=".16"') +
      path("M0 40 V32 C50 22 96 40 150 33 C210 24 260 40 318 32 C372 24 416 36 450 28 V40Z", 'fill="#eef4ff" opacity=".3"');
  }

  var ICONS = {
    "chatbot-setup": "M-9-7h18v12h-10l-5 5v-5h-3zM-4-1h.1M0-1h.1M4-1h.1",
    "starter-100": "M-9-1v-8h8l10 10-8 8zM-5-5h.1",
    homepage: "M-9-8h18v16h-18zM-9-3h18M-5 2h10",
    "site-check": "M-9-2a7 7 0 1 0 14 0a7 7 0 1 0-14 0M3 3l6 6M-5-2l2 2 4-4",
    "care-2m": "M0 8C-14-2-7-12 0-5c7-7 14 3 0 13z",
    gift: "M-8-3h16v11h-16zM-10-7h20v4h-20zM0-7v15M0-7c-7 0-6-6 0 0c6-6 7 0 0 0",
  };
  // Segment colours (inner, outer, ink): orange, blue and cream, never the same side by side.
  var ORANGE = ["#ffb04d", "#e06a05", "#3a1500"], BLUE = ["#4a72e8", "#172a6b", "#fff"], CREAM = ["#fff6e2", "#e8cd98", "#5a2c06"];
  var COLOURS = [ORANGE, BLUE, CREAM, ORANGE, BLUE];

  function wheelArt() {
    var segments = "";
    var point = function (rad) { return [(200 + 166 * Math.cos(rad)).toFixed(1), (200 + 166 * Math.sin(rad)).toFixed(1)]; };
    gifts.forEach(function (gift, i) {
      var from = ((i * SEG - 90) * Math.PI) / 180;
      var start = point(from), end = point(from + (SEG * Math.PI) / 180);
      var colour = COLOURS[i % COLOURS.length];
      var ink = colour[2];
      segments += '<radialGradient id="ny-s' + i + '" gradientUnits="userSpaceOnUse" cx="200" cy="200" r="166"><stop offset=".15" stop-color="' + colour[0] + '"/><stop offset="1" stop-color="' + colour[1] + '"/></radialGradient>' +
        path("M200 200 L" + start.join(" ") + " A166 166 0 " + (SEG > 180 ? 1 : 0) + " 1 " + end.join(" ") + "Z", 'fill="url(#ny-s' + i + ')" stroke="#ffe29a" stroke-width="2.5"') +
        '<g transform="rotate(' + (i * SEG + SEG / 2 - 90) + ' 200 200)"><g transform="translate(254 200) rotate(90)" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        path(ICONS[gift.id] || ICONS.gift, "") + '</g><g class="ny-label" fill="' + ink + '" text-anchor="middle"><text x="315" y="197"></text><text x="315" y="213"></text></g></g>' +
        '<circle cx="' + start[0] + '" cy="' + start[1] + '" r="4" fill="#fff3bd"/>';
    });
    var bulbs = "";
    for (var b = 0; b < 20; b++) {
      var a = (b * 18 * Math.PI) / 180 + 0.16;
      bulbs += '<circle class="ny-bulb" cx="' + (200 + 182 * Math.cos(a)).toFixed(1) + '" cy="' + (200 + 182 * Math.sin(a)).toFixed(1) + '" r="5.5"/>';
    }
    return "<defs>" + gradient("ny-wg", 1, 1, [["0", "#fff5c2"], [".35", "#eaac3a"], [".6", "#ffe493"], ["1", "#8d5a0f"]]) +
      '<radialGradient id="ny-hub" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffc27a"/><stop offset="1" stop-color="#b44f00"/></radialGradient></defs>' +
      '<circle cx="200" cy="207" r="190" fill="#0006"/><circle cx="200" cy="200" r="192" fill="url(#ny-wg)"/><circle cx="200" cy="200" r="172" fill="#0b1438"/>' +
      '<g class="ny-rot">' + segments + "</g>" +
      '<circle cx="200" cy="200" r="164" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="8"/>' +
      path("M50 145 A160 160 0 0 1 350 145 Q200 200 50 145Z", 'fill="#fff" opacity=".1"') + "<g>" + bulbs + "</g>" +
      '<circle cx="200" cy="204" r="36" fill="#0006"/><circle cx="200" cy="200" r="36" fill="url(#ny-wg)"/><circle cx="200" cy="200" r="26" fill="url(#ny-hub)"/>' +
      path("M200 184 L204.5 195 L216 196 L207 203.5 L210 215 L200 208.5 L190 215 L193 203.5 L184 196 L195.5 195Z", 'fill="url(#ny-wg)"') +
      '<g class="ny-ptr">' + path("M176 8 Q200 -8 224 8 L200 48Z", 'fill="url(#ny-wg)" stroke="#6d430a" stroke-width="3" stroke-linejoin="round"') + '<circle cx="200" cy="16" r="9" fill="url(#ny-hub)"/></g>';
  }

  function field(form, name, type, label, autocomplete, max) {
    var wrap = el("label", "ny-field", form);
    text("span", "", wrap, label);
    var input = el("input", "", wrap);
    input.name = name;
    input.type = type;
    input.autocomplete = autocomplete;
    input.maxLength = max;
    input.required = true;
    return input;
  }

  function build() {
    if (ui) return;
    var overlay = el("div", "ny-overlay", document.body);
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", T.dialog);
    overlay.tabIndex = -1;
    var rays = el("div", "ny-rays", overlay);
    var box = el("div", "ny-box", overlay);
    svg("ny-box-art", "0 0 240 250", boxArt(), box);
    var card = el("div", "ny-card", overlay);
    svg("ny-drift", "0 0 450 40", driftArt(), card).setAttribute("preserveAspectRatio", "none");
    svg("ny-garland", "0 0 480 90", garlandArt(), card);
    var close = text("button", "ny-close", card, "×");
    close.type = "button";
    close.setAttribute("aria-label", T.close);
    var body = el("div", "ny-body", card);
    text("span", "ny-ribbon", body, T.ribbon);

    // Before the spin.
    var spinView = el("div", "ny-view", body);
    text("h2", "ny-title", spinView, T.title);
    text("p", "ny-intro", spinView, T.intro);
    var wheel = svg("ny-wheel", "0 0 400 400", wheelArt(), spinView);
    wheel.removeAttribute("aria-hidden");
    wheel.setAttribute("role", "img");
    wheel.setAttribute("aria-label", T.wheel + ": " + gifts.map(function (g) { return g.name; }).join(", "));
    var spin = text("button", "ny-btn", spinView, T.spin);
    spin.type = "button";

    // After the spin: the gift, then the claim form.
    var winView = el("div", "ny-view", body);
    var picture = el("img", "ny-win-gift", winView);
    picture.alt = "";
    picture.src = dataUri(giftBox("#5b82ee", "#1d3a8f", "#101f55", "#ffc27a", "#e06a05"));
    text("h2", "ny-title", winView, T.won);
    var name = text("p", "ny-name", winView, "");
    var cond = text("p", "ny-cond", winView, "");
    var claim = text("button", "ny-btn", winView, T.claim);
    claim.type = "button";
    var form = el("form", "ny-form", winView);
    var business = field(form, "business", "text", T.business, "organization", 100);
    var email = field(form, "email", "email", T.email, "email", 150);
    var honey = el("input", "ny-honey", form);
    honey.name = "_honey";
    honey.tabIndex = -1;
    honey.autocomplete = "off";
    honey.setAttribute("aria-hidden", "true");
    var send = text("button", "ny-btn", form, T.claim);
    send.type = "submit";
    var fine = text("p", "ny-fine", form, T.privacyNote + " ");
    var privacy = text("a", "", fine, T.privacy);
    privacy.href = data.privacy;
    privacy.target = "_blank";
    privacy.rel = "noopener";
    var codeBox = el("div", "ny-code", winView);
    text("span", "", codeBox, T.yourCode);
    var code = text("strong", "", codeBox, "");
    var done = text("p", "ny-done", winView, T.done);
    var how = text("p", "ny-cond", winView, T.howToUse);
    var gifts_ = text("a", "ny-btn", winView, T.openGifts);
    gifts_.href = data.account;
    var wa = text("a", "ny-btn ny-btn--wa", winView, T.whatsapp);
    wa.target = "_blank";
    wa.rel = "noopener";

    var status = el("p", "ny-status", body);
    status.setAttribute("role", "alert");
    var say = el("p", "ny-sr", body);
    say.setAttribute("aria-live", "polite");
    text("p", "ny-rules", body, T.rules);

    ui = {
      overlay: overlay, rays: rays, box: box, card: card, wheel: wheel, rot: wheel.querySelector(".ny-rot"), ptr: wheel.querySelector(".ny-ptr"),
      spinView: spinView, spin: spin, winView: winView, name: name, cond: cond, claim: claim, form: form, business: business, email: email,
      honey: honey, send: send, codeBox: codeBox, code: code, done: done, how: how, mine: gifts_, wa: wa, status: status, say: say, formOpen: false,
    };

    var labels = wheel.querySelectorAll(".ny-label");
    gifts.forEach(function (gift, i) {
      var lines = labels[i].querySelectorAll("text");
      lines[0].textContent = gift.lines[0];
      lines[1].textContent = gift.lines[1];
    });

    close.addEventListener("click", shut);
    spin.addEventListener("click", play);
    claim.addEventListener("click", function () {
      ui.formOpen = true;
      render();
      ui.business.focus({ preventScroll: false });
    });
    form.addEventListener("submit", submit);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) shut(); });
  }

  // Long German or Azerbaijani words are squeezed to the width of their wheel segment.
  function fitLabels() {
    ui.wheel.querySelectorAll(".ny-label text").forEach(function (line) {
      if (line.getComputedTextLength() > 90) {
        line.setAttribute("textLength", "90");
        line.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    });
  }

  // Where the wheel stops so that segment i sits under the pointer.
  function restAngle(i) { return -(i * SEG + SEG / 2); }

  /** Shows the wheel or the won gift, from `mine`. */
  function render() {
    var won = mine.i >= 0;
    ui.spinView.hidden = won;
    ui.winView.hidden = !won;
    ui.status.textContent = "";
    if (!won) {
      ui.spin.disabled = false;
      return;
    }
    var gift = gifts[mine.i];
    ui.name.textContent = gift.name;
    ui.cond.textContent = gift.terms;
    ui.claim.hidden = mine.claimed || ui.formOpen;
    ui.form.hidden = mine.claimed || !ui.formOpen;
    // The code is kept in this browser so it is still on the card after a reload.
    var code = mine.claimed ? load(CODE_KEY) : null;
    ui.codeBox.hidden = !code;
    ui.code.textContent = code || "";
    ui.done.hidden = !mine.claimed;
    ui.how.hidden = !mine.claimed;
    ui.mine.hidden = !mine.claimed;
    ui.wa.hidden = !mine.claimed;
    ui.wa.href = data.wa + "?text=" + encodeURIComponent(T.message.replace("{prize}", gift.name));
  }

  function primary() {
    if (mine.i < 0) return ui.spin;
    if (mine.claimed) return ui.mine;
    return ui.formOpen ? ui.business : ui.claim;
  }

  /** An error line, with WhatsApp as the other way in. */
  function fail(message) {
    ui.status.textContent = message + " ";
    var link = text("a", "", ui.status, T.whatsapp);
    link.href = data.wa;
    link.target = "_blank";
    link.rel = "noopener";
  }

  function showCard() {
    ui.card.classList.add("on");
    fitLabels();
    primary().focus({ preventScroll: true });
  }

  function reset() {
    ui.card.classList.remove("on");
    ui.rays.classList.remove("on");
    ui.box.className = "ny-box";
    ui.ptr.classList.remove("tick");
    ui.rot.classList.add("still");
    ui.rot.style.transform = "";
    ui.say.textContent = "";
    ui.formOpen = false;
    ui.send.disabled = false;
    render();
  }

  function open(event) {
    if (state !== "idle") return;
    state = "open";
    opener = event && event.currentTarget;
    build();
    reset();
    // Already spun (this visit or an earlier one)? The server says.
    var current = visit;
    api("", false).then(function (r) {
      if (current !== visit || state !== "open" || r.status !== 200 || ui.formOpen) return;
      mine = { i: giftIndex(r.data.gift), claimed: !!r.data.claimed };
      render();
      if (ui.card.classList.contains("on")) primary().focus({ preventScroll: true });
    });
    if (art) art.pauseAnimations();
    // Everything behind the dialog is unreachable while it is open.
    Array.prototype.forEach.call(document.body.children, function (node) {
      if (node !== ui.overlay && node !== canvas && !node.inert) { node.inert = true; inerted.push(node); }
    });
    document.documentElement.classList.add("ny-locked");
    ui.overlay.classList.add("on");
    if (canvas) canvas.classList.add("ny-fx--top");

    if (calm() || !sled) {
      showCard();
      return;
    }
    ui.overlay.focus({ preventScroll: true });
    var ox = x + sled.offsetWidth * 0.18, oy = y + sled.offsetHeight * 0.6;
    var box = ui.box;
    burst(ox, oy, 34, 7);
    box.className = "ny-box on";
    box.style.transform = "translate(" + (ox - 120) + "px," + (oy - 125) + "px) scale(.2)";
    var centre = function (dy, scale) { return "translate(" + (window.innerWidth / 2 - 120) + "px," + (window.innerHeight / 2 - dy) + "px) scale(" + scale + ")"; };
    later(function () { box.classList.add("fly"); box.style.transform = centre(120, 1.15); }, 500);
    later(function () { box.classList.add("wob"); }, 1250);
    later(function () {
      box.classList.add("open");
      ui.rays.classList.add("on");
      burst(window.innerWidth / 2, window.innerHeight / 2 - 30, window.innerWidth < 600 ? 45 : 80, 12);
    }, 2250);
    later(function () {
      box.classList.add("gone");
      box.style.transform = centre(70, 0.6);
      showCard();
    }, 2850);
  }

  function reveal() {
    state = "open";
    ui.ptr.classList.remove("tick");
    render();
    ui.say.textContent = T.won + ": " + gifts[mine.i].name;
    primary().focus({ preventScroll: true });
    if (!calm() && canvas) {
      burst(window.innerWidth * 0.2, window.innerHeight * 0.55, 30, 10);
      burst(window.innerWidth * 0.8, window.innerHeight * 0.55, 30, 10);
    }
  }

  function play() {
    if (state !== "open" || mine.i >= 0) return;
    state = "spin";
    var current = visit;
    ui.spin.disabled = true;
    ui.status.textContent = "";
    // The server draws the gift and records it before the wheel turns.
    api("/spin?lang=" + encodeURIComponent(lang()), true, { device: load(DEVICE_KEY) || "" }).then(function (r) {
      if (current !== visit) return;
      var i = r.status === 200 ? giftIndex(r.data.gift) : -1;
      if (i < 0) {
        state = "open";
        ui.spin.disabled = false;
        fail(r.data.error === "device_used" ? T.deviceUsed : r.status === 429 ? T.limit : T.failed);
        return;
      }
      mine = { i: i, claimed: !!r.data.claimed };
      if (reduced) {
        reveal();
        return;
      }
      var jitter = (R() - 0.5) * SEG * 0.6;
      ui.rot.classList.remove("still");
      ui.ptr.classList.add("tick");
      ui.rot.getBoundingClientRect();
      ui.rot.style.transform = "rotate(" + (2160 + restAngle(i) + jitter) + "deg)";
      later(function () { ui.ptr.classList.remove("tick"); }, 3900);
      // A moment on the winning segment before the gift card replaces the wheel.
      later(reveal, 5900);
    });
  }

  function submit(event) {
    event.preventDefault();
    if (state !== "open" || ui.send.disabled) return;
    var current = visit;
    ui.send.disabled = true;
    ui.status.textContent = "";
    api("/claim", true, { business: ui.business.value, email: ui.email.value, language: lang(), device: load(DEVICE_KEY) || "", _honey: ui.honey.value }).then(function (r) {
      if (r.status === 200) {
        mine.claimed = true;
        if (r.data.code) {
          save(CODE_KEY, r.data.code);
          save(DEVICE_KEY, r.data.device);
        }
      }
      if (current !== visit) return;
      ui.send.disabled = false;
      if (r.status === 200) {
        render();
        ui.say.textContent = ui.done.textContent + (r.data.code ? " " + T.yourCode + ": " + r.data.code : "");
        primary().focus({ preventScroll: true });
        return;
      }
      var code = r.data.error;
      if (code === "no_spin") {
        mine = { i: -1, claimed: false };
        ui.formOpen = false;
        render();
      }
      fail(code === "email_used" ? T.used : code === "device_used" ? T.deviceUsed : code === "invalid" ? T.invalid : code === "busy" ? T.busy : r.status === 429 ? T.limit : T.failed);
    });
  }

  function shut() {
    if (state === "idle") return;
    visit++;
    timers.forEach(window.clearTimeout);
    timers = [];
    state = "idle";
    ui.overlay.classList.remove("on");
    reset();
    document.documentElement.classList.remove("ny-locked");
    inerted.forEach(function (node) { node.inert = false; });
    inerted = [];
    parts = [];
    if (canvas) canvas.classList.remove("ny-fx--top");
    if (art) art.unpauseAnimations();
    hover = false;
    focused = false;
    // Not back onto the flying bubble: focusing it would stop Santa.
    var back = opener && opener === gift ? gift : toggle;
    if (back) back.focus({ preventScroll: true });
    opener = null;
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state !== "idle") shut();
  });
  window.addEventListener("resize", function () {
    if (canvas) resize();
    placeDock();
  });
  if (banner && window.MutationObserver) {
    new MutationObserver(placeDock).observe(banner, { attributes: true, attributeFilter: ["hidden"] });
  }

  paintDock();
  placeDock();
  if (!calm()) start();
})();
