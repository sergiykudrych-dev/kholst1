/* Загрузка Firebase и скриптов главной — по требованию.
   Режим «lite» (новый посетитель без имени и входа): Firebase и капча не грузятся вообще. Нажатие на игру, «Комнаты» и счётчик комнат
   работают через воркер; журнал действий тоже уходит через воркер.
   Firebase («апгрейд») подключается, когда он действительно нужен: друзья, уведомления, меню «Ещё», очки, вход в чужую комнату, открытая комната.
   Вернувшийся игрок (есть имя, свой флаг, ссылка-приглашение, Telegram) — режим «full»: грузим всё сразу, как раньше. */
(function () {
  'use strict';
  var G = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var FBS = [G + 'firebase-app-compat.js', G + 'firebase-auth-compat.js', G + 'firebase-database-compat.js', G + 'firebase-app-check-compat.js', 'appcheck.js?v=1'];
  var BASE = ['profile.js?v=16', 'home.js?v=8'];
  /* модуль → файл. Порядок в ORDER — порядок выполнения, если грузится несколько сразу */
  var MODS = { stats: 'stats.js?v=2', news: 'news.js?v=3', friends: 'friends.js?v=14', push: 'push.js?v=7', fx: 'fx.js?v=6', points: 'points.js?v=15', inbox: 'inbox.js?v=6', ads: 'ads.js@home' };
  var ORDER = ['stats', 'news', 'friends', 'push', 'fx', 'points', 'inbox', 'ads'];
  /* какая кнопка какие модули требует. Игры и «Комнаты» здесь нет: им хватает режима lite */
  var RULES = [
    ['#fr,#gban button,#who .lg button', ['friends', 'stats']],
    ['#news', ['news']],
    ['#burger', ['push']],
    ['#st', ['stats']],
    ['#sharesite', ['fx']],
    ['#ptsb,#pts', ['points']]
  ];
  /* этим модулям Firebase не нужен: новости (список в файле, свежие — через воркер), уведомления/установка, звуки и «Поделиться» */
  var NOFB = ['news', 'push', 'fx'];
  var WORKER = 'https://twosome-bot.sergiykudrych2001.workers.dev';
  /* кнопка «Установить как приложение»: браузер присылает событие один раз при заходе, поэтому ловим его сразу, а push.js заберёт позже */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__khBIP = e; });
  var baseState = 0, baseP = null, fbP = null, have = {}, pend = {}, target = null, resolveBoot;   /* baseState: 0 — не начали, 1 — грузим, 2 — готово */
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
  function chain(list) { return list.reduce(function (p, u) { return p.then(function () { return script(u); }); }, Promise.resolve()); }
  /* апгрейд: подключаем Firebase и App Check (один раз) */
  function upgrade() {
    if (fbP) return fbP;
    fbP = chain(FBS).then(function () { window.__khMode = 'full'; window.dispatchEvent(new Event('kh-fb')); });
    return fbP;
  }
  window.__khUpgrade = upgrade;
  function loadBase() {
    if (baseP) return baseP;
    baseState = 1;
    baseP = chain(BASE).then(function () { baseState = 2; resolveBoot(); });
    return baseP;
  }
  /* грузит основу и перечисленные модули; Firebase — только если он нужен хоть одному из них. Возвращает Promise */
  function need(names) {
    var fb = names.some(function (n) { return NOFB.indexOf(n) < 0; });
    return (fb ? upgrade() : Promise.resolve()).then(loadBase).then(function () {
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
  /* счётчик «кто ждёт игру» на значке «Комнаты» — без Firebase, одним лёгким запросом к воркеру */
  function roomsBadge() {
    fetch(WORKER + '/rooms').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.rooms) return;
      window.__khRoomsLite = j.rooms;
      var b = document.getElementById('rbadge'); if (b && j.rooms.length) { b.textContent = j.rooms.length; b.hidden = false; }
    }).catch(function () {});
  }

  if (returning()) {
    window.__khMode = 'full';
    var all = function () { need(ORDER); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  } else {
    window.__khMode = 'lite';
    document.addEventListener('click', onClick, true);
    if (document.readyState === 'complete') setTimeout(roomsBadge, 300); else window.addEventListener('load', function () { setTimeout(roomsBadge, 300); });
  }
})();
