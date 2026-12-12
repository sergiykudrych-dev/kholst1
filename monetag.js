/* Реклама Monetag. Частоту в кабинете не настроить, поэтому ограничиваем здесь:
   скрипт грузится не раньше чем через 20 секунд после входа и не чаще раза в 30 минут на устройство.
   По умолчанию зона 12480721 (In-Page Push). Для проверки: ?mz=12480721, ?mz=12480722 или ?mz=none (без ограничений по времени, 5 с).
   Не показывается: в Telegram, внутри партии (в адресе есть room=), на панели и страницах политики (там файл не подключён). */
(function () {
  var ALL = {
    '12480721': 'https://nap5k.com/tag.min.js',
    '12480722': 'https://n6wxm.com/vignette.min.js'
  };
  var forced = (location.search.match(/[?&]mz=(\w+)/) || [])[1];
  var pick = forced || '12480721';
  if (!ALL[pick]) return;
  if (/room=/.test(location.hash) || /[?&]tgroom=/.test(location.search)) return;
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) return;
  var GAP = 30 * 60 * 1000, KEY = 'kh_mt';
  function last() { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } }
  function mark() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  if (!forced && Date.now() - last() < GAP) return;
  var done = 0;
  function go() {
    if (done) return; done = 1;
    if (!forced && Date.now() - last() < GAP) return;
    mark();
    var s = document.createElement('script');
    s.dataset.zone = pick; s.src = ALL[pick];
    (document.body || document.documentElement).appendChild(s);
  }
  function arm() { setTimeout(go, forced ? 5000 : 20000); }
  if (document.readyState === 'complete') arm(); else addEventListener('load', arm);
})();
