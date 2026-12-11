/* Загрузка Firebase и остальных скриптов главной.
   Вернувшийся игрок (есть имя, свой флаг, ссылка-приглашение, Telegram) — грузим сразу, как раньше.
   Новый посетитель, который просто смотрит: ничего из этого не грузим, пока он не нажмёт на кнопку, ссылку или поле (фон, прокрутка и текст не считаются).
   Первое нажатие по кнопке/ссылке мы придерживаем и повторяем, когда всё загрузится. */
(function () {
  'use strict';
  var G = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var LIST = [G + 'firebase-app-compat.js', G + 'firebase-auth-compat.js', G + 'firebase-database-compat.js', G + 'firebase-app-check-compat.js',
    'appcheck.js?v=1', 'profile.js?v=14', 'ads.js@home', 'news.js?v=3', 'stats.js?v=2', 'push.js?v=6', 'friends.js?v=13', 'points.js?v=14', 'inbox.js?v=5', 'fx.js?v=5', 'home.js?v=3'];
  var started = false, done = false, target = null, resolveBoot;
  window.__khBoot = new Promise(function (r) { resolveBoot = r; });   /* analytics.js ждёт его, если запись в журнал случилась раньше загрузки */

  function load() {
    if (started) return; started = true;
    var left = LIST.length;
    LIST.forEach(function (u) {
      var s = document.createElement('script'), mode = null;
      if (u.indexOf('@') > -1) { var p = u.split('@'); u = p[0]; mode = p[1]; }
      s.src = u; s.async = false; if (mode) s.setAttribute('data-mode', mode);   /* async=false: выполняются строго по порядку */
      s.onload = s.onerror = function () { if (--left === 0) finish(); };
      document.head.appendChild(s);
    });
  }
  function finish() {
    done = true; resolveBoot();
    document.removeEventListener('click', onClick, true);
    if (target) { var t = target; target = null; setTimeout(function () { try { if (t.isConnected) t.click(); } catch (e) {} }, 30); }
  }
  function returning() {
    try {
      var ls = localStorage;
      if (ls.getItem('kh_name') || ls.getItem('kh_skip') || ls.getItem('kh_owner') === '1' || ls.getItem('kh_me') === '1') return true;
      if (sessionStorage.getItem('kh_tg')) return true;
    } catch (e) {}
    return !!location.hash || /[?&]tgroom=/.test(location.search);   /* ссылка-приглашение, код друга, Telegram */
  }
  function onClick(e) {
    if (done) return;
    var t = e.target && e.target.closest && e.target.closest('a,button,label,summary,input,select,textarea,[role="button"],[onclick]');
    if (!t || t.closest('#wl')) return;   /* язык переключается без загрузки остального */   /* нажатие по фону, тексту, картинке — ничего не грузим */
    var h = t.tagName === 'A' ? (t.getAttribute('href') || '') : null;
    if (h !== null && /^[a-z0-9_-]+\.html$/i.test(h)) { return; }   /* обычная ссылка на другую страницу: пусть работает сразу */
    e.preventDefault(); e.stopImmediatePropagation();
    target = t; load();
  }
  function go() { load(); }
  if (returning()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  } else {
    document.addEventListener('click', onClick, true);
  }
})();
