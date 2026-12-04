(function () {
  var API = "/api/chat";
  var MAX_HISTORY = 10;

  var widget = document.getElementById("chatWidget");
  var launcher = document.getElementById("chatLauncher");
  var panel = document.getElementById("chatPanel");
  var closeBtn = document.getElementById("chatClose");
  var log = document.getElementById("chatLog");
  var form = document.getElementById("chatForm");
  var input = document.getElementById("chatInput");
  var quick = document.getElementById("chatQuick");
  var openers = document.querySelectorAll("[data-open-chat]");
  // Common questions answered from ready-made text (managed in the admin), without calling the API.
  var QUICK = (BL.data && BL.data.quick) || [];

  var history = [];
  var busy = false;
  // Signed pass from the server after the first Turnstile check (valid for this conversation).
  var chatPass = null;
  var tsBox = document.getElementById("chatTurnstile");

  openers.forEach(function (el) { el.hidden = true; });

  function addBubble(role, text) {
    var div = document.createElement("div");
    div.className = "chat-msg chat-msg--" + role;
    div.textContent = text;
    log.appendChild(div);
    requestAnimationFrame(function () { log.scrollTop = log.scrollHeight; });
    return div;
  }

  function renderGreeting() {
    if (history.length) return;
    log.innerHTML = "";
    addBubble("bot", BL.t("chat.greeting"));
  }

  function renderQuick() {
    quick.innerHTML = "";
    QUICK.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chat-chip";
      btn.textContent = item.q;
      btn.addEventListener("click", function () { askQuick(item); });
      quick.appendChild(btn);
    });
  }

  function askQuick(item) {
    if (busy) return;
    var question = item.q;
    var answer = item.a;
    addBubble("user", question);
    addBubble("bot", answer);
    history.push({ role: "user", content: question }, { role: "assistant", content: answer });
    input.focus();
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    widget.classList.toggle("open", open);
    if (open) {
      renderGreeting();
      input.focus();
    }
  }

  function enable() {
    widget.hidden = false;
    openers.forEach(function (el) { el.hidden = false; });
  }

  launcher.addEventListener("click", function () { setOpen(panel.hidden); });
  closeBtn.addEventListener("click", function () { setOpen(false); launcher.focus(); });
  openers.forEach(function (el) { el.addEventListener("click", function () { setOpen(true); }); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) setOpen(false);
  });
  renderQuick();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || busy) return;

    busy = true;
    input.value = "";
    addBubble("user", text);
    history.push({ role: "user", content: text });
    var typing = addBubble("bot", "…");
    typing.classList.add("chat-msg--typing");

    var needsCheck = BL.data && BL.data.turnstile && !chatPass;
    var getToken = function (cb) {
      if (!needsCheck) return cb(null);
      BL.turnstileToken(tsBox, "chat", cb);
    };

    getToken(function (token) {
      var body = { messages: history.slice(-MAX_HISTORY), lang: BL.lang() };
      if (chatPass) body.pass = chatPass;
      if (token) body.turnstile = token;
      fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (body) { return { status: res.status, body: body }; });
        })
        .then(function (r) {
          typing.remove();
          if (r.body.pass) chatPass = r.body.pass;
          if (r.status === 403 && r.body.error === "captcha") chatPass = null;
          if (r.status === 200 && r.body.reply) {
            history.push({ role: "assistant", content: r.body.reply });
            addBubble("bot", r.body.reply);
          } else {
            history.pop();
            addBubble("bot", BL.t(r.status === 429 ? "chat.busy" : "chat.error"));
          }
        })
        .catch(function () {
          typing.remove();
          history.pop();
          addBubble("bot", BL.t("chat.error"));
        })
        .finally(function () {
          busy = false;
          input.focus();
        });
    });
  });

  // The server says in the data block whether the assistant is configured, so no extra request is needed.
  var preview = /[?&]chat=preview\b/.test(location.search);
  if ((BL.data && BL.data.chat) || preview) enable();
})();
