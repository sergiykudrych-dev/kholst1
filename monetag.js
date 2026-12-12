/* Реклама Monetag. Грузится через 5 секунд после загрузки страницы.
   По умолчанию включена зона 12480721. Для проверки можно открыть главную с ?mz=12480721, ?mz=12480722 или ?mz=none
   (грузится только указанная зона или никакая). Частоту и вид показа задают в кабинете Monetag.
   Не показывается: в Telegram, внутри партии (в адресе есть room=), на панели и страницах политики (там файл не подключён). */
(function () {
  var ALL = {
    '12480721': 'https://nap5k.com/tag.min.js',
    '12480722': 'https://n6wxm.com/vignette.min.js'
  };
  var pick = (location.search.match(/[?&]mz=(\w+)/) || [])[1] || '12480721';
  if (!ALL[pick]) return;
  if (/room=/.test(location.hash) || /[?&]tgroom=/.test(location.search)) return;
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) return;
  var done = 0;
  function go() {
    if (done) return; done = 1;
    var s = document.createElement('script');
    s.dataset.zone = pick; s.src = ALL[pick];
    (document.body || document.documentElement).appendChild(s);
  }
  function arm() { setTimeout(go, 5000); }
  if (document.readyState === 'complete') arm(); else addEventListener('load', arm);
})();
