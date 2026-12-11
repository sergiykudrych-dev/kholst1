/* Загрузка Firebase и скриптов главной — по требованию.
   Новый посетитель, который просто смотрит: не грузим ничего.
   Первое нажатие на кнопку/ссылку: грузим основу (Firebase, профиль, логика главной) и, если нужно, модуль именно этой кнопки.
   Новости, друзья, меню «Ещё», очки, «Поделиться» тянут свои файлы только когда на них нажали; пока грузится — крутилка.
   Вернувшийся игрок (есть имя, свой флаг, ссылка-приглашение, Telegram) — грузим всё сразу, как раньше. */
(function () {
  'use strict';
  var G = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var BASE = [G + 'firebase-app-compat.js', G + 'firebase-auth-compat.js', G + 'firebase-database-compat.js', G + 'firebase-app-check-compat.js',
    'appcheck.js?v=1', 'profile.js?v=15', 'home.js?v=6'];
  /* модуль → файл. Порядок в ORDER — порядок выполнения, если грузится несколько сразу */
  var MODS = { stats: 'stats.js?v=2', news: 'news.js?v=3', friends: 'friends.js?v=14', push: 'push.js?v=6', fx: 'fx.js?v=6', points: 'points.js?v=14', inbox: 'inbox.js?v=6', ads: 'ads.js@home' };
  var ORDER = ['stats', 'news', 'friends', 'push', 'fx', 'points', 'inbox', 'ads'];
  /* какая кнопка какие модули требует */
  var RULES = [
    ['#fr,#gban button,#who .lg button,#openr', ['friends', 'stats']],
    ['#news', ['news', 'inbox']],
    ['#burger', ['stats', 'points', 'push', 'fx']],
    ['#sharesite', ['fx']],
    ['#ptsb', ['points']]
  ];
  var baseState = 0, baseP = null, have = {}, pend = {}, target = null, resolveBoot;   /* baseState: 0 — не начали, 1 — грузим, 2 — готово */
  window.__khBoot = new Promise(function (r) { resolveBoot = r; });   /* analytics.js ждёт его, если запись в журнал случилась раньше загрузки */
  window.__khHas = function (n) { return !!have[n]; };

  function script(u) {
    return new Promise(function (res) {
      var s = document.createElement('script'), mode = null;
      if (u.indexOf('@') > -1) { var p = u.split('@'); u = p[0]; mode = p[1]; }
      s.src = u; s.async = false; if (mode) s.setAttribute('data-mode', mode);
      s.onload = s.onerror = function () { res(); };
      document.head.appendChild(s);
    });
  }
  function loadBase() {
    if (baseP) return baseP;
    baseState = 1;
    baseP = BASE.reduce(function (p, u) { return p.then(function () { return script(u); }); }, Promise.resolve()).then(function () { baseState = 2; resolveBoot(); setTimeout(function () { need(['ads']); }, 3000); });   /* рекламу докачиваем сами, когда основа уже есть */
    return baseP;
  }
  /* грузит основу и перечисленные модули; возвращает Promise */
  function need(names) {
    return loadBase().then(function () {
      var seq = ORDER.filter(function (n) { return names.indexOf(n) > -1 && !have[n]; });
      return seq.reduce(function (p, n) {
        return p.then(function () {
          if (have[n]) return;
          return (pend[n] = pend[n] || script(MODS[n]).then(function () { have[n] = true; window.dispatchEvent(new Event('kh-mod-' + n)); }));
        });
      }, Promise.resolve());
    });
  }
  window.__khNeed = need;

  /* крутилка на время загрузки */
  var spin = null;
  function showSpin() {
    if (!spin) {
      var st = document.createElement('style');
      st.textContent = '@keyframes khs{to{transform:rotate(360deg)}}#khld{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(20,4,36,.28)}#khld i{width:46px;height:46px;border-radius:50%;border:5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:khs .8s linear infinite}';
      document.head.appendChild(st);
      spin = document.createElement('div'); spin.id = 'khld'; spin.setAttribute('role', 'status'); spin.setAttribute('aria-label', 'Загрузка'); spin.innerHTML = '<i></i>';
    }
    document.body.appendChild(spin);
  }
  function hideSpin() { if (spin && spin.parentNode) spin.parentNode.removeChild(spin); }

  function returning() {
    try {
      var ls = localStorage;
      if (ls.getItem('kh_name') || ls.getItem('kh_skip') || ls.getItem('kh_owner') === '1' || ls.getItem('kh_me') === '1') return true;
      if (sessionStorage.getItem('kh_tg')) return true;
    } catch (e) {}
    return !!location.hash || /[?&]tgroom=/.test(location.search);   /* ссылка-приглашение, код друга, Telegram */
  }
  function modsFor(t) {
    var out = [];
    RULES.forEach(function (r) { if (t.closest(r[0])) r[1].forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); }); });
    return out;
  }
  function onClick(e) {
    var t = e.target && e.target.closest && e.target.closest('a,button,label,summary,input,select,textarea,[role="button"],[onclick]');
    if (!t || t.closest('#wl,#back2')) return;   /* фон, текст, картинка, меню языка и полоса «Вернуться в игру» ничего не грузят */
    var mods = modsFor(t).filter(function (n) { return !have[n]; });
    if (baseState === 2 && !mods.length) return;   /* всё нужное уже есть */
    var h = t.tagName === 'A' ? (t.getAttribute('href') || '') : null;
    if (h !== null && /^[a-z0-9_-]+\.html$/i.test(h)) return;   /* обычная ссылка на другую страницу: пусть работает сразу */
    e.preventDefault(); e.stopImmediatePropagation();
    if (target) return;   /* уже ждём загрузку */
    target = e.target; showSpin();   /* повторяем нажатие ровно туда, куда нажали (например, на крестик внутри кнопки) */
    need(mods).then(function () {
      hideSpin();
      setTimeout(function () { var x = target; target = null; try { if (x && x.isConnected) x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } catch (er) {} }, 30);
    });
  }
  function everything() { need(ORDER); }
  if (returning()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', everything); else everything();
  } else {
    document.addEventListener('click', onClick, true);
  }
})();
