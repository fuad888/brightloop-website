// Cookie consent + Meta Pixel. The pixel is never loaded until the visitor accepts;
// BL.track() is a no-op without consent, so other scripts can call it unconditionally.
(function () {
  var COOKIE = "bl_consent";
  var PIXEL_ID = "2503648380128211";

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function setCookie(name, value) {
    document.cookie = name + "=" + value + "; path=/; max-age=31536000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
  }

  function loadPixel() {
    if (window.fbq) { window.fbq("track", "PageView"); return; }
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", PIXEL_ID);
    window.fbq("track", "PageView");
  }

  window.BL = window.BL || {};
  window.BL.track = function (eventName) {
    if (getCookie(COOKIE) === "granted" && window.fbq) window.fbq("track", eventName);
  };

  var consent = getCookie(COOKIE);
  if (consent === "granted") {
    loadPixel();
  } else if (consent !== "denied") {
    var banner = document.getElementById("consentBanner");
    if (banner) {
      banner.hidden = false;
      var accept = document.getElementById("consentAccept");
      var decline = document.getElementById("consentDecline");
      if (accept) accept.addEventListener("click", function () {
        setCookie(COOKIE, "granted");
        banner.hidden = true;
        loadPixel();
      });
      if (decline) decline.addEventListener("click", function () {
        setCookie(COOKIE, "denied");
        banner.hidden = true;
      });
    }
  }

  // Sitewide "Contact" signal: WhatsApp, iMessage/SMS, and email links, wherever they appear.
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="https://wa.me/"], a[href^="sms:"], a[href^="mailto:"]');
    if (a) window.BL.track("Contact");
  }, true);
})();
