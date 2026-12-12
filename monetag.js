/* Реклама Monetag. Пока SRC пустой, файл ничего не делает.
   Как включить: в кабинете Monetag создайте зону (In-Page Push или Banner), скопируйте из кода адрес скрипта
   и номер зоны, вставьте ниже. Скрипт грузится через 5 секунд после загрузки страницы и не показывается в Telegram. */
(function () {
  var SRC = '';
  var ZONE = '';
  if (!/^https:\/\//.test(SRC) || !ZONE) return;
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) return;
  var done = 0;
  function go() {
    if (done) return; done = 1;
    var s = document.createElement('script');
    s.async = true; s.src = SRC; s.setAttribute('data-zone', ZONE); s.setAttribute('data-cfasync', 'false');
    document.head.appendChild(s);
  }
  function arm() { setTimeout(go, 5000); }
  if (document.readyState === 'complete') arm(); else addEventListener('load', arm);
})();
