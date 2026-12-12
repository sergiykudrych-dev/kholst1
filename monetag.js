/* Реклама Monetag (зона 12480721). Грузится через 5 секунд после загрузки страницы.
   Не показывается: в Telegram, внутри партии (в адресе есть room=), на панели и страницах политики (там файл не подключён). */
(function () {
  var SRC = 'https://nap5k.com/tag.min.js';
  var ZONE = '12480721';
  if (/room=/.test(location.hash) || /[?&]tgroom=/.test(location.search)) return;
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) return;
  var done = 0;
  function go() {
    if (done) return; done = 1;
    var s = document.createElement('script');
    s.dataset.zone = ZONE; s.src = SRC;
    (document.body || document.documentElement).appendChild(s);
  }
  function arm() { setTimeout(go, 5000); }
  if (document.readyState === 'complete') arm(); else addEventListener('load', arm);
})();
