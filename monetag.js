/* Реклама Monetag. Грузится через 5 секунд после загрузки страницы.
   Зона 12480721; частоту и вид показа задают в кабинете Monetag.
   Не показывается: в Telegram, внутри партии (в адресе есть room=), на панели и страницах политики (там файл не подключён). */
(function () {
  var ZONES = [
    ['12480721', 'https://nap5k.com/tag.min.js']
    /* отключено: две плашки подряд закрывали заголовок; вернуть при необходимости: ['12480722', 'https://n6wxm.com/vignette.min.js'] */
  ];
  if (/room=/.test(location.hash) || /[?&]tgroom=/.test(location.search)) return;
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) return;
  var done = 0;
  function go() {
    if (done) return; done = 1;
    ZONES.forEach(function (z) {
      var s = document.createElement('script');
      s.dataset.zone = z[0]; s.src = z[1];
      (document.body || document.documentElement).appendChild(s);
    });
  }
  function arm() { setTimeout(go, 5000); }
  if (document.readyState === 'complete') arm(); else addEventListener('load', arm);
})();
