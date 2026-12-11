/* Лёгкий счётчик заходов: без Firebase, без входа, без cookie. Одна короткая отправка на сессию на воркер.
   Нужен, чтобы видеть в панели и тех, кто только посмотрел главную. Считает в те же числа дня, что и обычный подсчёт (analytics.js),
   поэтому флаги сессии и дня общие (kh_vis, kh_vday): человек не посчитается дважды. */
(function () {
  'use strict';
  try {
    var q = new URLSearchParams(location.search), ls = localStorage, ss = sessionStorage;
    var m = q.get('me'); if (m === '1') ls.setItem('kh_me', '1'); else if (m === '0') ls.removeItem('kh_me');
    if (ls.getItem('kh_me') === '1' || ls.getItem('kh_owner') === '1') return;          /* свои заходы не считаем */
    if (navigator.webdriver || /bot|crawl|spider|slurp|headlesschrome|lighthouse|pagespeed|phantomjs/i.test(navigator.userAgent || '')) return;
    if (ss.getItem('kh_vis')) return;                                                   /* одно посещение на сессию */
    ss.setItem('kh_vis', '1');
    var day = new Date().toISOString().slice(0, 10), prev = ls.getItem('kh_vday'), p = prev !== day;
    if (p) ls.setItem('kh_vday', day);
    var MAP = [[/threads\./, 'th'], [/instagram\./, 'ig'], [/tiktok\./, 'tt'], [/google\.|googlequicksearch/, 'google'], [/facebook\.|fb\./, 'fb'], [/t\.me|telegram/, 'tg'], [/vk\.(com|ru)/, 'vk'], [/bing\.|yandex\.|duckduckgo/, 'search']];
    var s = 'other', f = q.get('from');
    if (/^(ig|th|tt|tg)$/.test(f || '')) s = f;
    else if (/^[a-z0-9][a-z0-9_-]{1,23}$/.test(f || '')) s = 'c_' + f;
    else if ((window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || /tgWebApp(Data|Platform|Version)=/.test(location.hash) || ss.getItem('kh_tg')) s = 'tg';
    else {
      var r = ''; try { r = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
      if (!r || r === location.hostname) s = 'direct';
      else for (var i = 0; i < MAP.length; i++) if (MAP[i][0].test(r)) { s = MAP[i][1]; break; }
    }
    /* если отправка не удалась, возвращаем флаги назад: тогда обычный подсчёт (analytics.js) посчитает заход сам */
    var undo = function () { try { ss.removeItem('kh_vis'); if (p) { if (prev == null) ls.removeItem('kh_vday'); else ls.setItem('kh_vday', prev); } } catch (e) {} };
    window.__khVisit = fetch('https://twosome-bot.sergiykudrych2001.workers.dev/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ s: s, p: p ? 1 : 0 }) })
      .then(function (r) { if (!r.ok) undo(); }, undo);
  } catch (e) {}
})();
