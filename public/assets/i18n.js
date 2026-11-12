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

  window.BL = {
    lang: function () { return current; },
    t: function (key) { return strings[key] || key; },
    data: data
  };
})();
