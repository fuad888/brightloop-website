// Asks for confirmation before destructive admin actions (forms with data-confirm).
document.addEventListener("submit", function (e) {
  var form = e.target;
  var msg = form && form.getAttribute && form.getAttribute("data-confirm");
  if (msg && !window.confirm(msg)) e.preventDefault();
});
