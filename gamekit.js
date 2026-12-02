/* Общие помощники для игр: имена и аватарки игроков, чип партнёра в шапке, конфетти.
   Подключается после profile.js. После Profile.start(...) вызовите Kit.attach(). */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = () => window.Profile || { me: 0, names: {}, has: () => false, name: () => '', avatar: () => '' };
  const rec = p => (P().names || {})[p];
  const K = window.Kit = {
    /* число из базы: всё, что не конечное число, считаем нулём (защита от подмены значений в базе) */
    num: v => (typeof v === 'number' && isFinite(v)) ? Math.round(v * 100) / 100 : 0,
    esc,
    nm(p) { const r = rec(p); if (p === P().me && P().has()) return P().name(); return (r && r.name) || 'Игрок ' + p; },
    av(p) { const r = rec(p), a = p === P().me ? P().avatar() : (r && r.avatar); return a || (p === 1 ? '🙂' : '😊'); },
    here(p) { const r = rec(p); return !!(r && (r.uid || r.name) && !r.left); },
    header() {
      const inv = document.getElementById('inv'); if (!inv) return;
      const o = 3 - P().me;
      if (P().me && K.here(o)) { inv.className = 'chip pc has'; inv.innerHTML = '<i>' + esc(K.av(o)) + '</i>' + esc(K.nm(o)) + '<b></b>'; }
      else { inv.className = 'chip'; inv.textContent = 'Пригласить'; }
      K.lobby();
    },
    /* Пока партнёра нет в комнате — карточка посередине экрана «Позовите партнёра». Исчезает сама, когда он зашёл. */
    lobby() {
      const p = P(), o = 3 - p.me;
      let card = document.getElementById('kl');
      const alone = p.me && p.room && !K.here(o);
      const skipKey = 'kh_lobby_' + p.room;
      let skipped = false; try { skipped = sessionStorage.getItem(skipKey) === '1'; } catch (e) {}
      const inv = document.getElementById('inv');
      if (inv) inv.classList.toggle('kl-pulse', !!alone);
      if (!alone) { if (card) card.remove(); clearTimeout(K._lt); K._lt = 0; return; }
      if (card || K._lt) return;
      /* ждём, пока подгрузится список игроков, чтобы карточка не мигала у пары, которая уже вместе */
      K._lt = setTimeout(() => {
        K._lt = 0;
        if (P().pubReady && P().pub === undefined) { K._lt = 1; P().pubReady.then(() => { K._lt = 0; K.lobby(); }); return; }
        if (document.getElementById('kl') || !P().me || K.here(3 - P().me)) return;
        try { if (sessionStorage.getItem(skipKey) === '1') return; } catch (e) {}
        K.css();
        const rec0 = rec(3 - P().me), wasHere = !!(rec0 && rec0.left);
        const pub = !wasHere && P().me === 1 && P().pub && Date.now() - (P().pub.t || 0) < (P().openTTL || 9e5);
        const c = document.createElement('div'); c.id = 'kl'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite');
        c.innerHTML = '<span class="kl-dot" aria-hidden="true"></span>' +
          (pub ? '<span>Комната открыта — ждём игрока</span>' : wasHere
            ? '<span data-noi18n>' + esc((rec0.avatar ? rec0.avatar + ' ' : '') + (rec0.name || '')) + '</span> <span>вышел(а) из игры</span>'
            : '<span>Ждём второго партнёра</span>');
        document.body.appendChild(c);
      }, 1500);
    },
    /* Приглашение: в Telegram — выбор чата, иначе — как кнопка «Пригласить» в шапке (меню «Поделиться» или копия ссылки) */
    share() {
      const p = P(), url = location.origin + location.pathname + '#room=' + p.room;
      const tg = window.Telegram && Telegram.WebApp;
      if (tg && tg.initData && tg.openTelegramLink) {
        const txt = (window.T || (s => s))('Сыграем вдвоём? 💗');
        tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(txt));
        return;
      }
      const inv = document.getElementById('inv'); if (inv) inv.click();
    },
    css() {
      if (document.getElementById('kl-css')) return;
      const s = document.createElement('style'); s.id = 'kl-css';
      s.textContent = '#kl{position:fixed;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 55px);z-index:45;display:flex;align-items:center;gap:7px;max-width:calc(100% - 32px);padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.92);box-shadow:0 6px 18px -8px rgba(74,18,54,.45);font:700 12.5px Manrope,system-ui,sans-serif;color:#7A4260;pointer-events:none;animation:klf .25s ease;white-space:nowrap}' +
        '.kl-dot{flex:none;width:8px;height:8px;border-radius:50%;background:#C2185B;animation:kld 1.2s ease-in-out infinite}' +
        '.kl-pulse{animation:klp 1.6s ease-in-out infinite;background:#C2185B!important;color:#fff!important}' +
        '@keyframes klf{from{opacity:0}}@keyframes kld{50%{opacity:.25;transform:scale(.7)}}@keyframes klp{50%{box-shadow:0 0 0 8px rgba(194,24,91,.18)}}' +
        '@media (prefers-reduced-motion:reduce){#kl,.kl-dot,.kl-pulse{animation:none}}';
      document.head.appendChild(s);
    },
    attach() {
      const p = window.Profile; if (!p) return;
      const n = p.notify;
      p.notify = function () { if (n) n.apply(this, arguments); K.header(); };
      K.header();
    },
    burst(x, y, n) {
      try {
        if (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) return;
        const cols = ['#E8548C', '#C2185B', '#F5B400', '#7B4DFF', '#1DA597', '#FF7A3D'];
        for (let i = 0; i < (n || 30); i++) {
          const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 230;
          d.style.cssText = 'position:fixed;z-index:90;pointer-events:none;left:' + x + 'px;top:' + y + 'px;width:' + (10 + Math.random() * 7) + 'px;height:' + (15 + Math.random() * 9) + 'px;border-radius:3px;background:' + cols[i % cols.length];
          document.body.appendChild(d);
          const an = d.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * v + 'px,' + (Math.sin(a) * v + 170) + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg)', opacity: 0 }], { duration: 1000 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' });
          an.onfinish = () => d.remove();
        }
      } catch (e) {}
    }
  };
})();
