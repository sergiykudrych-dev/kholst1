/* Реклама Adsterra: два баннера, без Firebase.
   data-mode="home": после третьей игры баннер 728x90 (экран от 820 px), 300x250 (700-819) или 320x50 (телефон); на телефоне экране второй 320x50 после девятой, на широком второго нет.
   На главной на широком экране (от 1480x760) справа в пустом поле ещё фиксированный баннер 160x600.
   data-mode="game": баннер 300x250 в окне конца партии (не чаще раза в 90 секунд).
   Social Bar (юнит 32825355): подключается в играх, когда после окна конца партии начинается новая партия; один раз за открытие страницы и не чаще раза в 10 минут.
   Грузится лениво: только когда блок попал в зону видимости. В Telegram показывается только баннер в окне конца партии (на главной нет). */
(function () {
  var mode = document.currentScript && document.currentScript.dataset.mode;
  if (!mode) return;
  var inTg = !!(window.Telegram && Telegram.WebApp && Telegram.WebApp.initData);
  if (inTg && mode === 'home') return;
  var UNITS = {
    '320x50': { key: '914f4442b2303896c5439038d5d90218', w: 320, h: 50 },
    '300x250': { key: 'b2cb90e5800782ebcf3d13cc5c1edb2a', w: 300, h: 250 },
    '728x90': { key: '39c864f0e8e433f46a6449a6ec830ad7', w: 728, h: 90 },
    '160x600': { key: '892581635c47ef560b4962bebfa57ce6', w: 160, h: 600 }
  };
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  function box(size) {
    var u = UNITS[size];
    var wrap = document.createElement('div');
    wrap.className = 'ast ast-' + size;
    wrap.style.cssText = 'margin:12px auto 0;width:' + u.w + 'px;max-width:100%;text-align:center;font:700 9px Manrope,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:rgba(255,255,255,.55)';
    var lab = document.createElement('div'); lab.textContent = 'Реклама'; lab.style.cssText = 'margin:0 0 3px';
    var holder = document.createElement('div'); holder.style.cssText = 'width:' + u.w + 'px;height:' + u.h + 'px;max-width:100%;overflow:hidden;border-radius:10px;background:rgba(255,255,255,.08)';
    wrap.append(lab, holder);
    var done = false;
    function load() {
      if (done) return; done = true;
      var f = document.createElement('iframe');
      f.width = u.w; f.height = u.h; f.setAttribute('frameborder', '0'); f.setAttribute('scrolling', 'no'); f.setAttribute('title', 'Реклама');
      f.style.cssText = 'border:0;display:block;width:' + u.w + 'px;height:' + u.h + 'px';
      f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>' +
        '<scr' + 'ipt>atOptions={"key":"' + u.key + '","format":"iframe","height":' + u.h + ',"width":' + u.w + ',"params":{}};</scr' + 'ipt>' +
        '<scr' + 'ipt data-cfasync="false" src="https://bauval.org/22/' + u.key + '"></scr' + 'ipt></body></html>';
      holder.appendChild(f);
      /* если реклама не пришла (нет показа или блокировщик), пустой блок убираем; придёт позже, вернём */
      function check() {
        var ok = false;
        try { var d = f.contentDocument; ok = !!(d && d.body && d.body.querySelector('iframe,img,a,ins,video,canvas,object,embed')); } catch (e) { ok = true; }
        var g = wrap.closest ? wrap.closest('.ast-gap') : null;
        (g || wrap).style.display = ok ? '' : 'none';
      }
      setTimeout(check, 8000); setTimeout(check, 20000);
    }
    wrap._load = load;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '100px' });
      io.observe(wrap);
    } else load();
    return wrap;
  }

  function home() {
    var games = document.querySelectorAll('.game:not([hidden])');
    if (!games.length || document.querySelector('.ast-home')) return;
    function put(at, size) {
      if (!at) return;
      var el = box(size); el.classList.add('ast-home'); el.style.margin = '0 auto';
      var gap = document.createElement('div'); gap.className = 'ast-gap'; gap.style.cssText = 'padding:10px 0'; gap.appendChild(el);
      at.insertAdjacentElement('afterend', gap);
    }
    var wide = matchMedia('(min-width:820px)').matches, mid = !wide && matchMedia('(min-width:700px)').matches;
    var top0 = games[0].getBoundingClientRect().top, cols = 0;
    while (cols < games.length && Math.abs(games[cols].getBoundingClientRect().top - top0) < 4) cols++;
    var after = cols === 2 ? 4 : 3; /* в две колонки после четвёртой, чтобы ряд не оставался неполным */
    put(games.length >= after ? games[after - 1] : games[games.length - 1], wide ? '728x90' : mid ? '300x250' : '320x50');
    if (!document.querySelector('.ast-side')) {
      var st = document.createElement('style');
      st.textContent = '@media (max-width:1479px),(max-height:759px){.ast-side{display:none!important}}';
      document.head.appendChild(st);
      var sd = box('160x600'); sd.classList.add('ast-side');
      sd.style.cssText += ';position:fixed;top:96px;right:calc((100vw - 1420px)/4);margin:0;z-index:5';
      document.body.appendChild(sd);
    }
    if (games.length >= 6 && !wide && !mid) put(games[5], '320x50');
  }

  var SB_SRC = 'https://bauval.org/14/b96e1aeb0df98603d54629962baaa4b8', SB_GAP = 600000, sbDone = false;
  function socialBar() {
    if (sbDone) return; sbDone = true;
    if (Date.now() - (+LS.get('kh_asb') || 0) < SB_GAP) return;
    LS.set('kh_asb', String(Date.now()));
    var s = document.createElement('script');
    s.async = true; s.setAttribute('data-cfasync', 'false'); s.src = SB_SRC;
    document.body.appendChild(s);
  }

  function game() {
    var mounted = null, ended = false;
    function sync() {
      var card = document.querySelector('.over .card');
      if (!card) { mounted = null; if (ended) socialBar(); return; }
      ended = true;
      if (card.querySelector('.ast')) return;
      if (card.clientWidth && card.clientWidth < 310) return;
      if (!mounted) {
        if (Date.now() - (+LS.get('kh_ast') || 0) < 90000) return;
        LS.set('kh_ast', String(Date.now()));
        mounted = box('300x250');
      }
      card.appendChild(mounted);
    }
    new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
    sync();
  }

  function go() {
    if (mode === 'home') setTimeout(home, 1500); else if (mode === 'game') game();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
