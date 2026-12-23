(function () {
  try {
    var m = document.cookie.match(/(?:^|; )remot1va_theme=(light|dark)(?:;|$)/);
    var t = (m && m[1]) || localStorage.getItem('remot1va_theme');
    if (t === 'light' || t === 'dark') {
      document.documentElement.setAttribute('data-theme', t);
    }
  } catch (e) {}
})();
